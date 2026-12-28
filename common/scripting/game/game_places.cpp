#include "scripting/gameapi.h"

#include <cmath>
#include <exception>
#include <mutex>
#include <set>
#include <utility>

#include "scripting/engineplace.h"
#include "scripting/modjs.h"
#include "scripting/modutil.h"
#include "utils/frameclock.h"
#include "world/objects/item.h"
#include "world/objects/npc.h"
#include "world/world.h"
#include "gothic.h"

using namespace Scripting;

/// The places of the original engine in the game (engineplace.h) and the object `places` of the mods.

namespace {

std::mutex& listSync() {
  static std::mutex m;
  return m;
  }

std::vector<const Place*>& listOf() {
  static auto* l = new std::vector<const Place*>();       // never destroyed: the places are variables of their files
  return *l;
  }

/// The call of one mod: `original` of it goes on to the next mod, after the last one to the game
struct Frame {
  std::function<int32_t()> next;
  std::vector<Place::Arg>* args = nullptr;   // the arguments that go on: a mod may give other numbers to `original`
  bool                     called = false;
  int32_t                  result = 0;
  std::exception_ptr       error;
  };

/// the frames of the calls that run now: a mod that keeps `original` and calls it later gets nothing
/// the innermost one: whose arguments scripts.hook gives to the scripts ({arg: 0})
Frame* innermost = nullptr;

std::set<const Frame*>& running() {
  static std::set<const Frame*> s;
  return s;
  }

int32_t whole(double d) {
  return std::isfinite(d) ? int32_t(int64_t(std::max(-2147483648.0,std::min(2147483647.0,d)))) : 0;
  }

int32_t runNext(Frame& f) {
  if(!f.called) {
    f.called = true;
    f.result = f.next();
    }
  return f.result;
  }

JSValue callOriginal(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv, int, JSValueConst* data) {
  int64_t at = 0;
  JS_ToInt64(ctx,&at,data[0]);
  auto* f = reinterpret_cast<Frame*>(static_cast<uintptr_t>(at));
  if(running().find(f)==running().end())
    return JS_UNDEFINED;
  // original([values]): the numbers and the texts among the arguments change for the next mods and the game, the characters and
  // the items stay
  if(argc>0 && JS_IsArray(argv[0]) && f->args!=nullptr && !f->called) {
    for(uint32_t i=0; i<f->args->size(); ++i) {
      auto& arg = (*f->args)[i];
      if(std::holds_alternative<Npc*>(arg) || std::holds_alternative<Item*>(arg))
        continue;
      JSValue v = JS_GetPropertyUint32(ctx,argv[0],i);
      double  d = 0;
      if(std::holds_alternative<std::string>(arg)) {
        if(JS_IsString(v))
          arg = utf8ToGame(js::str(ctx,v));
        }
      else if(JS_IsNumber(v) && JS_ToFloat64(ctx,&d,v)==0) {
        if(std::holds_alternative<float>(arg))
          arg = std::isfinite(d) ? float(d) : 0.f; else
          arg = whole(d);
        }
      JS_FreeValue(ctx,v);
      }
    }
  try {
    return JS_NewInt32(ctx,runNext(*f));
    }
  catch(...) {
    // an error of the game does not go through the frames of QuickJS: it comes again when the mod has returned
    f->error = std::current_exception();
    return JS_ThrowInternalError(ctx,"the game has failed in the original");
    }
  }

/// an item for the mods: what the hooks of the plugins read of an oCItem
JSValue itemOf(JSContext* ctx, Npc* owner, Item* it) {
  if(it==nullptr)
    return JS_NULL;
  World* world = owner!=nullptr ? &owner->world() : Gothic::inst().world();
  auto&   h   = it->handle();
  JSValue atr = JS_NewArray(ctx), val = JS_NewArray(ctx);
  for(uint32_t i=0; i<3; ++i) {
    JS_SetPropertyUint32(ctx,atr,i,JS_NewInt32(ctx,h.cond_atr[i]));
    JS_SetPropertyUint32(ctx,val,i,JS_NewInt32(ctx,h.cond_value[i]));
    }
  JSValue o = JS_NewObject(ctx);
  JS_SetPropertyStr(ctx,o,"instance",   world!=nullptr ? JS_NewString(ctx,game::instanceName(*world,it->clsId()).c_str()) : JS_NewString(ctx,""));
  JS_SetPropertyStr(ctx,o,"instanceId", JS_NewInt64(ctx,int64_t(it->clsId())));
  JS_SetPropertyStr(ctx,o,"name",       JS_NewString(ctx,gameToUtf8(it->displayName()).c_str()));
  JS_SetPropertyStr(ctx,o,"description",JS_NewString(ctx,gameToUtf8(h.description).c_str()));
  JS_SetPropertyStr(ctx,o,"count",      JS_NewInt64(ctx,int64_t(it->count())));
  JS_SetPropertyStr(ctx,o,"category",   JS_NewInt32(ctx,int32_t(h.main_flag)));
  JS_SetPropertyStr(ctx,o,"flags",      JS_NewInt32(ctx,int32_t(h.flags)));
  JS_SetPropertyStr(ctx,o,"wear",       JS_NewInt32(ctx,int32_t(h.wear)));
  JS_SetPropertyStr(ctx,o,"value",      JS_NewInt32(ctx,h.value));
  JS_SetPropertyStr(ctx,o,"equipped",   JS_NewBool(ctx,it->isEquipped()));
  JS_SetPropertyStr(ctx,o,"condAtr",    atr);
  JS_SetPropertyStr(ctx,o,"condValue",  val);
  JS_SetPropertyStr(ctx,o,"magCircle",  JS_NewInt32(ctx,h.mag_circle));
  return o;
  }

JSValue argOf(JSContext* ctx, Npc* self, const Place::Arg& a) {
  if(auto* i = std::get_if<int32_t>(&a))
    return JS_NewInt32(ctx,*i);
  if(auto* v = std::get_if<float>(&a))
    return JS_NewFloat64(ctx,double(*v));
  if(auto* t = std::get_if<std::string>(&a))
    return JS_NewString(ctx,gameToUtf8(*t).c_str());
  if(auto* n = std::get_if<Npc*>(&a))
    return *n==nullptr ? JS_NULL : game::wrapNpc(ctx,**n);
  return itemOf(ctx,self,std::get<Item*>(a));
  }

/// places.wrap(name, fn): the mod is asked around a place of the original engine in the game: fn(self, args, original) gives the result,
/// `original()` does the work of the game (once) and gives its result. undefined: as the game does it. null instead of a function takes it away
JSValue wrap(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  if(argc<2 || !JS_IsString(argv[0]) || !(JS_IsFunction(ctx,argv[1]) || JS_IsNull(argv[1])))
    return JS_ThrowTypeError(ctx,"places.wrap(name, function)");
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

/// places.list(): [{name, args}], the places that the game has
JSValue list(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  JSValue arr = JS_NewArray(ctx);
  uint32_t i  = 0;
  std::lock_guard<std::mutex> guard(listSync());
  for(auto* p:listOf()) {
    JSValue o = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx,o,"name",JS_NewString(ctx,p->name().c_str()));
    JS_SetPropertyStr(ctx,o,"args",JS_NewString(ctx,p->arguments().c_str()));
    JS_SetPropertyUint32(ctx,arr,i++,o);
    }
  return arr;
  }

}

const Place::Arg* Place::current(uint32_t i) {
  return innermost!=nullptr && innermost->args!=nullptr && i<innermost->args->size() ? &(*innermost->args)[i] : nullptr;
  }

Place::Place(std::string_view name, std::string_view args)
  :title(name), args(args), flag(watchFlag(lowerCase(std::string(name)))) {
  std::lock_guard<std::mutex> guard(listSync());
  listOf().push_back(this);
  }

const std::vector<const Place*>& Place::all() {
  return listOf();
  }

int32_t Place::ask(Npc* self, std::vector<Arg> args, std::function<int32_t(const std::vector<Arg>&)> original) {
  auto&         host = ModHost::inst();
  ModHost::Lock lock(host);           // a world is loaded in a thread of its own
  const auto    mods = host.watchersOf(title);
  if(mods.empty())
    return original(args);
  const auto     key = lowerCase(title);
  game::NpcScope scope;               // the characters given to the mods (wrapNpc) are found again in the calls

  // the mods one after the other, each one around the next, the last one around the game
  std::function<int32_t(size_t)> from = [&](size_t i) -> int32_t {
    if(i>=mods.size())
      return original(args);
    Mod* mod   = mods[i];
    auto found = mod->watches.find(key);
    if(!mod->isRunning() || found==mod->watches.end())
      return from(i+1);

    Frame f;
    f.next = [&from,i] { return from(i+1); };
    f.args = &args;
    JSContext* ctx = mod->ctx;
    JSValue    arr = JS_NewArray(ctx);
    for(size_t k=0; k<args.size(); ++k)
      JS_SetPropertyUint32(ctx,arr,uint32_t(k),argOf(ctx,self,args[k]));
    JSValue at   = JS_NewInt64(ctx,int64_t(reinterpret_cast<uintptr_t>(&f)));
    JSValue a[3] = {self!=nullptr ? game::wrapNpc(ctx,*self) : JS_NULL, arr, JS_NewCFunctionData(ctx,callOriginal,0,0,1,&at)};
    JSValue fn   = JS_DupValue(ctx,found->second);
    running().insert(&f);
    JSValue r    = JS_UNDEFINED;
    {
      FrameClock::Scope part(FrameClock::Scripts);
      Frame* outer = std::exchange(innermost,&f);
      r = host.invoke(*mod,fn,JS_UNDEFINED,3,a,title);
      innermost = outer;
    }
    running().erase(&f);
    if(mod->ctx!=ctx) {
      // the mod has stopped in its call: its values are gone with it
      host.log(ModHost::LogLine::Warn,mod->manifest.id,"the mod has stopped in the place "+title);
      if(f.error)
        std::rethrow_exception(f.error);
      return runNext(f);
      }
    auto release = [&] {
      JS_FreeValue(ctx,r);
      JS_FreeValue(ctx,fn);
      JS_FreeValue(ctx,at);
      for(auto& v:a)
        JS_FreeValue(ctx,v);
      };
    if(f.error) {
      // the game has failed in its own work: as if no mod were there
      release();
      std::rethrow_exception(f.error);
      }
    int32_t ret    = 0;
    bool    answer = false;
    double  d      = 0;
    if(JS_IsException(r)) {
      if(++mod->externalErrors[key]>=3) {
        if(auto it=mod->watches.find(key); it!=mod->watches.end()) {
          JS_FreeValue(ctx,it->second);
          mod->watches.erase(it);
          flag.fetch_sub(1);
          }
        host.log(ModHost::LogLine::Warn,mod->manifest.id,"the place "+title+" is not wrapped any more, the mod has failed three times");
        }
      }
    else if((JS_IsNumber(r) || JS_IsBool(r)) && JS_ToFloat64(ctx,&d,r)==0) {
      ret    = whole(d);
      answer = true;
      }
    release();
    // undefined (or a failure): as the game does it
    return answer ? ret : runNext(f);
    };
  return from(0);
  }

void game::installPlaces(JSContext* ctx) {
  JSValue global = JS_GetGlobalObject(ctx);
  JSValue places = JS_NewObject(ctx);
  js::fn(ctx,places,"wrap",wrap,2);
  js::fn(ctx,places,"list",list,0);
  JS_SetPropertyStr(ctx,global,"places",places);
  JS_FreeValue(ctx,global);
  }
