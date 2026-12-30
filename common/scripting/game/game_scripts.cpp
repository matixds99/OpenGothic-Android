#include "scripting/gameapi.h"

#include <algorithm>
#include <atomic>
#include <bit>
#include <cmath>
#include <exception>
#include <thread>
#include <variant>
#include <vector>

#include <zenkit/DaedalusVm.hh>

#include "game/compatibility/directmemory.h"
#include "game/gamescript.h"
#include "gothic.h"
#include "scripting/engineplace.h"
#include "scripting/modjs.h"
#include "scripting/modutil.h"
#include "scripting/scriptwatch.h"
#include "utils/frameclock.h"
#include "world/objects/item.h"
#include "world/objects/npc.h"
#include "world/world.h"

using namespace Scripting;
using zenkit::DaedalusDataType;

namespace {

/// The machine of the scripts that has called a mod: the scripts of a new world run before there is a world
zenkit::DaedalusVm* calling = nullptr;

zenkit::DaedalusVm* machine() {
  if(calling!=nullptr)
    return calling;
  auto* world = game::world();
  return world==nullptr ? nullptr : &world->script().getVm();
  }

zenkit::DaedalusSymbol* symbolOf(JSContext* ctx, int argc, JSValueConst* argv) {
  auto* vm = machine();
  if(vm==nullptr || argc<1)
    return nullptr;
  if(JS_IsString(argv[0])) {
    const auto name = js::str(ctx,argv[0]);
    return name.empty() ? nullptr : vm->find_symbol_by_name(name);
    }
  uint32_t i = 0;
  if(!JS_IsNumber(argv[0]) || JS_ToUint32(ctx,&i,argv[0])!=0)
    return nullptr;
  return vm->find_symbol_by_index(i);
  }

/// scripts.define(name, fn): the mod answers for a function that the scripts of the game call and the game does not have. The arguments
/// are numbers, texts, a character or null, an item is {instance, instanceId, name, count}. null instead of a function takes the answer away.
JSValue define(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  if(argc<2 || !JS_IsString(argv[0]) || !(JS_IsFunction(ctx,argv[1]) || JS_IsNull(argv[1])))
    return JS_ThrowTypeError(ctx,"scripts.define(name, function)");
  auto&      all  = js::mod(ctx).externals;
  const auto name = lowerCase(js::str(ctx,argv[0]));
  if(auto it=all.find(name); it!=all.end()) {
    JS_FreeValue(ctx,it->second);
    all.erase(it);
    }
  if(!JS_IsNull(argv[1]))
    all[name] = JS_DupValue(ctx,argv[1]);
  return JS_UNDEFINED;
  }

/// scripts.watch(name, fn): the mod sees a function of the scripts that the game answers, after it has run: fn(args, result) → another
/// result, undefined keeps it. null instead of a function takes it away
JSValue watch(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  if(argc<2 || !JS_IsString(argv[0]) || !(JS_IsFunction(ctx,argv[1]) || JS_IsNull(argv[1])))
    return JS_ThrowTypeError(ctx,"scripts.watch(name, function)");
  auto&      all  = js::mod(ctx).watches;
  const auto name = lowerCase(js::str(ctx,argv[0]));
  if(auto it=all.find(name); it!=all.end()) {
    JS_FreeValue(ctx,it->second);
    all.erase(it);
    watchFlag(name).fetch_sub(1);
    }
  if(!JS_IsNull(argv[1])) {
    all[name] = JS_DupValue(ctx,argv[1]);
    watchFlag(name).fetch_add(1);
    }
  return JS_UNDEFINED;
  }

int32_t whole(double d) {
  return std::isfinite(d) ? int32_t(uint32_t(int64_t(std::max(-4294967296.0,std::min(4294967296.0,d))))) : 0;
  }

JSValue wrapInstance(JSContext* ctx, zenkit::DaedalusInstance* i) {
  if(auto* n = dynamic_cast<zenkit::INpc*>(i); n!=nullptr && n->user_ptr!=nullptr)
    return game::wrapNpc(ctx,*reinterpret_cast<Npc*>(n->user_ptr));
  if(auto* t = dynamic_cast<zenkit::IItem*>(i); t!=nullptr && t->user_ptr!=nullptr) {
    auto&   it    = *reinterpret_cast<Item*>(t->user_ptr);
    auto*   vm = machine();
    auto*   s  = vm==nullptr ? nullptr : vm->find_symbol_by_index(uint32_t(it.clsId()));
    JSValue o  = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx,o,"instance",  JS_NewString(ctx,s==nullptr ? "" : gameToUtf8(s->name()).c_str()));
    JS_SetPropertyStr(ctx,o,"instanceId",JS_NewInt64(ctx,int64_t(it.clsId())));
    JS_SetPropertyStr(ctx,o,"name",      JS_NewString(ctx,gameToUtf8(it.displayName()).c_str()));
    JS_SetPropertyStr(ctx,o,"count",     JS_NewInt64(ctx,int64_t(it.count())));
    return o;
    }
  return JS_NULL;
  }

/// scripts.symbol(name or index): {index, name, type, count, flags, address, offset, result}, null without one. The types and the flags have
/// the numbers of the original engine; `result` is the type of the value of a function
JSValue symbol(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto* s = symbolOf(ctx,argc,argv);
  if(s==nullptr)
    return JS_NULL;
  JSValue o = JS_NewObject(ctx);
  uint32_t flags = 0;
  if(s->is_const())    flags |= 1;
  if(s->has_return())  flags |= 2;
  if(s->is_member())   flags |= 4;
  if(s->is_external()) flags |= 8;
  JS_SetPropertyStr(ctx,o,"index",  JS_NewUint32(ctx,s->index()));
  JS_SetPropertyStr(ctx,o,"name",   JS_NewString(ctx,gameToUtf8(s->name()).c_str()));
  JS_SetPropertyStr(ctx,o,"type",   JS_NewInt32 (ctx,int(s->type())));
  JS_SetPropertyStr(ctx,o,"count",  JS_NewUint32(ctx,s->count()));
  JS_SetPropertyStr(ctx,o,"flags",  JS_NewUint32(ctx,flags));
  JS_SetPropertyStr(ctx,o,"address",JS_NewUint32(ctx,s->address()));
  JS_SetPropertyStr(ctx,o,"offset", JS_NewUint32(ctx,s->is_member() ? s->offset_as_member() : 0));
  JS_SetPropertyStr(ctx,o,"result", JS_NewInt32 (ctx,s->has_return() ? int(s->rtype()) : 0));
  return o;
  }

/// scripts.text(name or index, at[, text]): a text of the scripts, null without one
JSValue text(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto*    s  = symbolOf(ctx,argc,argv);
  uint32_t at = 0;
  if(argc>1)
    JS_ToUint32(ctx,&at,argv[1]);
  if(s==nullptr || s->type()!=DaedalusDataType::STRING || s->is_member() || at>=s->count())
    return JS_NULL;
  try {
    if(argc<3)
      return JS_NewString(ctx,gameToUtf8(s->get_string(uint16_t(at))).c_str());
    s->set_string(utf8ToGame(js::str(ctx,argv[2])),uint16_t(at));
    return JS_TRUE;
    }
  catch(const std::exception&) {
    return JS_NULL;
    }
  }

/// scripts.instance(name or index[, character]): who is `self` or `other` now, null: nobody
JSValue instance(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto* s = symbolOf(ctx,argc,argv);
  if(s==nullptr || s->type()!=DaedalusDataType::INSTANCE)
    return JS_NULL;
  if(argc<2)
    return wrapInstance(ctx,s->get_instance().get());
  Npc* npc = JS_IsObject(argv[1]) ? game::resolveNpc(ctx,argv[1]) : nullptr;
  if(npc==nullptr && !JS_IsNull(argv[1]))
    return JS_FALSE;
  s->set_instance(npc==nullptr ? nullptr : npc->handlePtr());
  return JS_TRUE;
  }

/// scripts.info(name or index[, {npc, clear, choice}]): an information of the dialogs (C_INFO), null when it is none. npc: the character that has it from
/// now on, clear: true takes the answers of the hero away, choice: [text, function] is one more (Info_ClearChoices, Info_AddChoice)
JSValue info(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto* s = symbolOf(ctx,argc,argv);
  if(s==nullptr || !s->is_instance_of<zenkit::IInfo>())
    return JS_NULL;
  auto* i = reinterpret_cast<zenkit::IInfo*>(s->get_instance().get());
  if(i==nullptr)
    return JS_NULL;
  if(argc>1 && JS_IsObject(argv[1])) {
    JSValue who = JS_GetPropertyStr(ctx,argv[1],"npc"), choice = JS_GetPropertyStr(ctx,argv[1],"choice");
    if(auto* npc = JS_IsObject(who) ? game::resolveNpc(ctx,who) : nullptr)
      i->npc = int32_t(npc->handle().symbol_index());
    bool clear = false;
    if(js::getBool(ctx,argv[1],"clear",clear) && clear)
      i->choices.clear();
    if(JS_IsArray(choice)) {
      JSValue             line = JS_GetPropertyUint32(ctx,choice,0), fn = JS_GetPropertyUint32(ctx,choice,1);
      zenkit::IInfoChoice c {};
      c.text = utf8ToGame(js::str(ctx,line));
      JS_ToInt32(ctx,&c.function,fn);
      i->add_choice(c);
      JS_FreeValue(ctx,line);
      JS_FreeValue(ctx,fn);
      }
    JS_FreeValue(ctx,choice);
    JS_FreeValue(ctx,who);
    }
  JSValue o = JS_NewObject(ctx);
  JS_SetPropertyStr(ctx,o,"npc",    JS_NewInt32(ctx,i->npc));
  JS_SetPropertyStr(ctx,o,"choices",JS_NewInt32(ctx,int32_t(i->choices.size())));
  return o;
  }

/// scripts.call(name or index, ...arguments): calls a function of the scripts, the value of it or undefined
JSValue call(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  static int depth = 0;
  auto*      vm    = machine();
  auto*      s     = symbolOf(ctx,argc,argv);
  if(s==nullptr || s->type()!=DaedalusDataType::FUNCTION)
    return JS_ThrowTypeError(ctx,"scripts.call: there is no such function");
  if(s->is_external())
    return JS_ThrowTypeError(ctx,"scripts.call: %s is a function of the engine",s->name().c_str());
  const auto params = vm->find_parameters_for_function(s);
  if(int(params.size())!=argc-1)
    return JS_ThrowTypeError(ctx,"scripts.call: %s takes %d arguments",s->name().c_str(),int(params.size()));
  if(depth>=8)
    return JS_ThrowInternalError(ctx,"scripts.call: too many calls inside of calls");
  ++depth;
  JSValue ret = JS_UNDEFINED;
  try {
    for(size_t i=0; i<params.size(); ++i) {
      JSValueConst v = argv[i+1];
      double       d = 0;
      if(JS_IsNumber(v) || JS_IsBool(v))
        JS_ToFloat64(ctx,&d,v);
      switch(params[i].type()) {
        case DaedalusDataType::FLOAT:    vm->push_float(float(d)); break;
        case DaedalusDataType::STRING:   vm->push_string(utf8ToGame(js::str(ctx,v))); break;
        case DaedalusDataType::INSTANCE: {
          Npc* npc = JS_IsObject(v) ? game::resolveNpc(ctx,v) : nullptr;
          vm->push_instance(npc==nullptr ? nullptr : npc->handlePtr());
          break;
          }
        default:                         vm->push_int(whole(d)); break;
        }
      }
    vm->unsafe_call(s);
    if(s->has_return()) {
      switch(s->rtype()) {
        case DaedalusDataType::FLOAT:    ret = JS_NewFloat64(ctx,double(vm->pop_float())); break;
        case DaedalusDataType::STRING:   ret = JS_NewString(ctx,gameToUtf8(vm->pop_string()).c_str()); break;
        case DaedalusDataType::INSTANCE: ret = wrapInstance(ctx,vm->pop_instance().get()); break;
        default:                         ret = JS_NewInt32(ctx,vm->pop_int()); break;
        }
      }
    }
  catch(const std::exception& e) {
    --depth;
    return JS_ThrowInternalError(ctx,"scripts.call: %s",e.what());
    }
  --depth;
  return ret;
  }

/// What a register or a place on the stack gets from a mod: a number, a character, {arg: i} (the argument i of the place that is asked now: a character
/// or an item), {size, at: {offset: value}} (an object of the engine that is there for this call)
int32_t hookValue(JSContext* ctx, DirectMemory& dma, JSValueConst v, std::vector<uint32_t>& blocks, int depth = 0) {
  double d = 0;
  if((JS_IsNumber(v) || JS_IsBool(v)) && JS_ToFloat64(ctx,&d,v)==0)
    return whole(d);
  if(!JS_IsObject(v))
    return 0;
  if(Npc* npc = game::resolveNpc(ctx,v))
    return int32_t(dma.pointerOf(*npc));
  int i = 0, size = 0;
  if(js::getInt(ctx,v,"arg",i)) {
    const auto* a = i>=0 ? Place::current(uint32_t(i)) : nullptr;
    if(a==nullptr)
      return 0;
    if(auto* n = std::get_if<Npc*>(a))
      return *n!=nullptr ? int32_t(dma.pointerOf(**n)) : 0;
    if(auto* t = std::get_if<Item*>(a))
      return *t!=nullptr ? int32_t(dma.pointerOf(**t)) : 0;
    if(auto* n = std::get_if<int32_t>(a))
      return *n;
    return 0;
    }
  if(!js::getInt(ctx,v,"size",size) || size<4 || size>4096 || depth>0)
    return 0;
  std::vector<std::pair<uint32_t,int32_t>> values;
  JSValue         at   = JS_GetPropertyStr(ctx,v,"at");
  JSPropertyEnum* keys = nullptr;
  uint32_t        cnt  = 0;
  if(JS_IsObject(at) && JS_GetOwnPropertyNames(ctx,&keys,&cnt,at,JS_GPN_STRING_MASK)==0) {
    for(uint32_t k=0; k<cnt; ++k) {
      JSValue  key = JS_AtomToValue(ctx,keys[k].atom), e = JS_GetProperty(ctx,at,keys[k].atom);
      uint32_t off = 0;
      if(JS_ToUint32(ctx,&off,key)==0)
        values.emplace_back(off,hookValue(ctx,dma,e,blocks,depth+1));
      JS_FreeValue(ctx,e);
      JS_FreeValue(ctx,key);
      JS_FreeAtom(ctx,keys[k].atom);
      }
    js_free(ctx,keys);
    }
  JS_FreeValue(ctx,at);
  const auto p = dma.hookBlock(uint32_t(size),values);
  if(p!=0)
    blocks.push_back(p);
  return int32_t(p);
  }

/// scripts.hook(address[, {eax, ecx, edx, ebx, ebp, esi, edi, args}]): the functions of the scripts that hook this address of the original program
/// (Ikarus and LeGo, HookEngine). Without registers: is there one. With them they run: null when there is none, or the registers and args as they
/// have left them, `given` (the registers as they were) and `hands` (they have taken the weapons out of the hands of a character)
JSValue hook(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  static int depth   = 0;
  uint32_t   address = 0;
  if(argc<1 || !JS_IsNumber(argv[0]) || JS_ToUint32(ctx,&address,argv[0])!=0)
    return JS_ThrowTypeError(ctx,"scripts.hook(address, registers)");
  auto*      world = Gothic::inst().world();
  auto*      dma   = world==nullptr ? nullptr : world->script().directMemory();
  const bool there = dma!=nullptr && dma->hasHook(address);
  if(argc<2 || !JS_IsObject(argv[1]))
    return JS_NewBool(ctx,there);
  if(!there)
    return JS_NULL;
  if(depth>=8)
    return JS_ThrowInternalError(ctx,"scripts.hook: too many calls inside of calls");

  DirectMemory::HookRegs r;
  std::vector<uint32_t>  blocks;
  const std::pair<const char*,uint32_t*> list[] = {
    {"eax",&r.eax},{"ecx",&r.ecx},{"edx",&r.edx},{"ebx",&r.ebx},{"ebp",&r.ebp},{"esi",&r.esi},{"edi",&r.edi}};
  JSValue given = JS_NewObject(ctx);
  for(auto& [name,value]:list) {
    JSValue v = JS_GetPropertyStr(ctx,argv[1],name);
    *value    = uint32_t(hookValue(ctx,*dma,v,blocks));
    JS_FreeValue(ctx,v);
    JS_SetPropertyStr(ctx,given,name,JS_NewInt32(ctx,int32_t(*value)));
    }
  JSValue args = JS_GetPropertyStr(ctx,argv[1],"args");
  if(JS_IsArray(args)) {
    int cnt = 0;
    js::getInt(ctx,args,"length",cnt);
    for(int i=0; i<std::min(cnt,32); ++i) {
      JSValue v = JS_GetPropertyUint32(ctx,args,uint32_t(i));
      r.args.push_back(hookValue(ctx,*dma,v,blocks));
      JS_FreeValue(ctx,v);
      }
    }
  JS_FreeValue(ctx,args);

  bool hands = false;
  ++depth;
  dma->callHook(address,r,hands);
  --depth;
  for(auto p:blocks)
    dma->freeHookBlock(p);

  JSValue o = JS_NewObject(ctx), left = JS_NewArray(ctx);
  for(auto& [name,value]:list)
    JS_SetPropertyStr(ctx,o,name,JS_NewInt32(ctx,int32_t(*value)));
  for(uint32_t i=0; i<r.args.size(); ++i)
    JS_SetPropertyUint32(ctx,left,i,JS_NewInt32(ctx,r.args[i]));
  JS_SetPropertyStr(ctx,o,"args", left);
  JS_SetPropertyStr(ctx,o,"given",given);
  JS_SetPropertyStr(ctx,o,"hands",JS_NewBool(ctx,hands));
  return o;
  }

}

static std::atomic<World*>    setUpWorld{nullptr};
static std::atomic<std::thread::id> setUpThread;

void game::settingUp(World* world, bool on) {
  if(!on) {
    setUpWorld.compare_exchange_strong(world,nullptr);
    return;
    }
  setUpThread = std::this_thread::get_id();
  setUpWorld  = world;
  }

World* game::world() {
  if(auto* w = Gothic::inst().world())
    return w;
  return setUpThread.load()==std::this_thread::get_id() ? setUpWorld.load() : nullptr;
  }

/// a number (its 32 bits) of a variable of the scripts, false: there is no such
bool game::scriptValue(uint32_t index, uint32_t at, uint32_t& bits, bool write) {
  auto* vm = machine();
  auto* s  = vm==nullptr ? nullptr : vm->find_symbol_by_index(index);
  if(s==nullptr || s->is_member() || at>=s->count())
    return false;
  try {
    if(s->type()==DaedalusDataType::INT) {
      if(write) s->set_int(int32_t(bits),uint16_t(at)); else bits = uint32_t(s->get_int(uint16_t(at)));
      return true;
      }
    if(s->type()==DaedalusDataType::FLOAT) {
      if(write) s->set_float(std::bit_cast<float>(bits),uint16_t(at)); else bits = std::bit_cast<uint32_t>(s->get_float(uint16_t(at)));
      return true;
      }
    }
  catch(const std::exception&) {}
  return false;
  }

bool game::scriptCall(zenkit::DaedalusVm& vm, zenkit::DaedalusSymbol& sym) {
  using Value = std::variant<int32_t,float,std::string,std::shared_ptr<zenkit::DaedalusInstance>>;
  // the arguments are taken from the stack in any case, the last one first
  auto               params = vm.find_parameters_for_function(&sym);
  std::vector<Value> args(params.size());
  for(size_t i=params.size(); i>0; --i) {
    try {
      switch(params[i-1].type()) {
        case DaedalusDataType::FLOAT:    args[i-1] = vm.pop_float();               break;
        case DaedalusDataType::STRING:   args[i-1] = std::string(vm.pop_string()); break;
        case DaedalusDataType::INSTANCE: args[i-1] = vm.pop_instance();            break;
        default:                         args[i-1] = vm.pop_int();                 break;
        }
      }
    catch(const std::exception&) {}                        // a field of nobody: the value is 0, it is not on the stack any more
    }

  bool        answered = false;
  double      number   = 0;
  std::string text;
  Npc*        who      = nullptr;
  // a world is loaded in a thread of its own
  auto&         host = ModHost::inst();
  ModHost::Lock lock(host);
  if(Mod* mod = host.externalOf(sym.name())) {
    FrameClock::Scope    part(FrameClock::Scripts);
    NpcScope             scope;
    auto*                last = calling;
    if(vm.find_symbol_by_name("C_NPC")!=nullptr)             // not the scripts of the menu
      calling = &vm;
    JSContext*           ctx = mod->ctx;
    std::vector<JSValue> a;
    for(auto& v:args) {
      if(auto* i = std::get_if<int32_t>(&v))          a.push_back(JS_NewInt32(ctx,*i));
      else if(auto* f = std::get_if<float>(&v))       a.push_back(JS_NewFloat64(ctx,double(*f)));
      else if(auto* s = std::get_if<std::string>(&v)) a.push_back(JS_NewString(ctx,gameToUtf8(*s).c_str()));
      else                                            a.push_back(wrapInstance(ctx,std::get<3>(v).get()));
      }
    auto    found = mod->externals.find(lowerCase(sym.name()));
    JSValue fn    = found==mod->externals.end() ? JS_UNDEFINED : JS_DupValue(ctx,found->second);
    JSValue r     = host.invoke(*mod,fn,JS_UNDEFINED,int(a.size()),a.data(),sym.name());
    calling = last;
    if(mod->ctx!=ctx) {
      // the mod has stopped in its call: its values are gone with it, the scripts get 0
      host.log(ModHost::LogLine::Warn,mod->manifest.id,"the mod has stopped while the scripts called "+sym.name());
      }
    else {
      if(JS_IsNumber(r) || JS_IsBool(r))
        JS_ToFloat64(ctx,&number,r);
      else if(JS_IsString(r))
        text = utf8ToGame(js::str(ctx,r));
      else if(JS_IsObject(r))
        who = resolveNpc(ctx,r);
      answered = !JS_IsUndefined(r) && !JS_IsException(r);       // undefined: the mod cannot answer it now
      // an error of the script comes again at every call, some are called thousands of times: a few are enough to know it
      if(JS_IsException(r) && ++mod->externalErrors[sym.name()]>=3) {
        if(auto it=mod->externals.find(lowerCase(sym.name())); it!=mod->externals.end()) {
          JS_FreeValue(ctx,it->second);
          mod->externals.erase(it);
          }
        host.log(ModHost::LogLine::Warn,mod->manifest.id,"the function "+sym.name()+" is not asked any more, it has failed three times");
        }
      JS_FreeValue(ctx,r);
      JS_FreeValue(ctx,fn);
      for(auto& v:a)
        JS_FreeValue(ctx,v);
      }
    }

  if(!std::isfinite(number))
    number = 0;
  if(sym.has_return()) {
    switch(sym.rtype()) {
      case DaedalusDataType::FLOAT:    vm.push_float(float(number)); break;
      case DaedalusDataType::STRING:   vm.push_string(text); break;
      case DaedalusDataType::INSTANCE: vm.push_instance(who==nullptr ? nullptr : who->handlePtr()); break;
      case DaedalusDataType::INT:      vm.push_int(whole(number)); break;
      default: break;
      }
    }
  return answered;
  }

namespace {

JSValue toJs(JSContext* ctx, const ScriptValue& v) {
  if(auto* i = std::get_if<int32_t>(&v))     return JS_NewInt32(ctx,*i);
  if(auto* f = std::get_if<float>(&v))       return JS_NewFloat64(ctx,double(*f));
  if(auto* s = std::get_if<std::string>(&v)) return JS_NewString(ctx,gameToUtf8(*s).c_str());
  if(auto* p = std::get_if<std::shared_ptr<zenkit::DaedalusInstance>>(&v))
    return wrapInstance(ctx,p->get());
  return JS_NULL;
  }

/// the answer of a mod as a value of the same kind as `like`: nullopt when it is not one (an item of the mod: the item stays)
std::optional<ScriptValue> fromJs(JSContext* ctx, JSValueConst r, const ScriptValue& like) {
  double d = 0;
  if(std::holds_alternative<int32_t>(like) && (JS_IsNumber(r) || JS_IsBool(r)) && JS_ToFloat64(ctx,&d,r)==0)
    return ScriptValue(whole(d));
  if(std::holds_alternative<float>(like) && JS_IsNumber(r) && JS_ToFloat64(ctx,&d,r)==0 && std::isfinite(d))
    return ScriptValue(float(d));
  if(std::holds_alternative<std::string>(like) && JS_IsString(r))
    return ScriptValue(utf8ToGame(js::str(ctx,r)));
  const bool object = std::holds_alternative<std::monostate>(like) || std::holds_alternative<std::shared_ptr<zenkit::DaedalusInstance>>(like);
  if(object && JS_IsNull(r))
    return ScriptValue(std::monostate());
  if(object && JS_IsObject(r)) {
    if(Npc* npc = game::resolveNpc(ctx,r))
      return ScriptValue(std::static_pointer_cast<zenkit::DaedalusInstance>(npc->handlePtr()));
    }
  return std::nullopt;
  }

}

std::optional<ScriptValue> Scripting::watchResult(std::string_view name, const std::vector<ScriptValue>& args, const ScriptValue& result) {
  auto&         host = ModHost::inst();
  ModHost::Lock lock(host);           // a world is loaded in a thread of its own
  const auto    mods = host.watchersOf(name);
  if(mods.empty())
    return std::nullopt;
  const auto key = lowerCase(std::string(name));
  FrameClock::Scope          part(FrameClock::Scripts);
  game::NpcScope             scope;
  std::optional<ScriptValue> ret;
  ScriptValue                now = result;
  for(Mod* mod:mods) {
    auto found = mod->watches.find(key);
    if(!mod->isRunning() || found==mod->watches.end())
      continue;
    JSContext* ctx = mod->ctx;
    JSValue    arr = JS_NewArray(ctx);
    for(size_t i=0; i<args.size(); ++i)
      JS_SetPropertyUint32(ctx,arr,uint32_t(i),toJs(ctx,args[i]));
    JSValue a[2] = {arr, toJs(ctx,now)};
    JSValue fn   = JS_DupValue(ctx,found->second);
    JSValue r    = host.invoke(*mod,fn,JS_UNDEFINED,2,a,name);
    if(mod->ctx!=ctx) {
      // the mod has stopped in its call: its values are gone with it
      host.log(ModHost::LogLine::Warn,mod->manifest.id,"the mod has stopped while it watched "+std::string(name));
      continue;
      }
    if(JS_IsException(r)) {
      // as for scripts.define: an error comes again at every call, a few are enough to know it
      if(++mod->externalErrors[key]>=3) {
        if(auto it=mod->watches.find(key); it!=mod->watches.end()) {
          JS_FreeValue(ctx,it->second);
          mod->watches.erase(it);
          watchFlag(key).fetch_sub(1);
          }
        host.log(ModHost::LogLine::Warn,mod->manifest.id,"the function "+std::string(name)+" is not watched any more, the mod has failed three times");
        }
      }
    else if(!JS_IsUndefined(r)) {
      if(auto v = fromJs(ctx,r,now)) {
        now = *v;
        ret = now;
        }
      }
    JS_FreeValue(ctx,r);
    JS_FreeValue(ctx,fn);
    JS_FreeValue(ctx,a[0]);
    JS_FreeValue(ctx,a[1]);
    }
  return ret;
  }

/// scripts: the functions of the scripts of the game (Daedalus) that a mod answers for
void game::installScripts(JSContext* ctx) {
  JSValue global  = JS_GetGlobalObject(ctx);
  JSValue scripts = JS_NewObject(ctx);
  js::fn(ctx,scripts,"define",  define,  2);
  js::fn(ctx,scripts,"symbol",  symbol,  1);
  js::fn(ctx,scripts,"text",    text,    2);
  js::fn(ctx,scripts,"instance",instance,1);
  js::fn(ctx,scripts,"info",    info,    1);
  js::fn(ctx,scripts,"call",    call,    1);
  js::fn(ctx,scripts,"watch",   watch,   2);
  js::fn(ctx,scripts,"hook",    hook,    2);
  JS_SetPropertyStr(ctx,global,"scripts",scripts);
  JS_FreeValue(ctx,global);
  }
