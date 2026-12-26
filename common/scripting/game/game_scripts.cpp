#include "scripting/gameapi.h"

#include <algorithm>
#include <bit>
#include <cmath>
#include <exception>
#include <variant>
#include <vector>

#include <zenkit/DaedalusVm.hh>

#include "game/gamescript.h"
#include "gothic.h"
#include "scripting/modjs.h"
#include "scripting/modutil.h"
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
  auto* world = Gothic::inst().world();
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

/// scripts: the functions of the scripts of the game (Daedalus) that a mod answers for
void game::installScripts(JSContext* ctx) {
  JSValue global  = JS_GetGlobalObject(ctx);
  JSValue scripts = JS_NewObject(ctx);
  js::fn(ctx,scripts,"define",  define,  2);
  js::fn(ctx,scripts,"symbol",  symbol,  1);
  js::fn(ctx,scripts,"text",    text,    2);
  js::fn(ctx,scripts,"instance",instance,1);
  js::fn(ctx,scripts,"call",    call,    1);
  JS_SetPropertyStr(ctx,global,"scripts",scripts);
  JS_FreeValue(ctx,global);
  }
