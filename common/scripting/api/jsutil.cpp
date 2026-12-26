#include "scripting/modjs.h"

#include <cstdlib>
#include <map>
#include <mutex>
#include <tuple>

using namespace Scripting;

Mod& js::mod(JSContext* ctx) {
  return *static_cast<Mod*>(JS_GetContextOpaque(ctx));
  }

std::string js::str(JSContext* ctx, JSValueConst v) {
  const char* s = JS_ToCString(ctx,v);
  if(s==nullptr) {
    JS_FreeValue(ctx,JS_GetException(ctx));
    return "<error>";
    }
  std::string ret = s;
  JS_FreeCString(ctx,s);
  return ret;
  }

std::string js::text(JSContext* ctx, JSValueConst v) {
  if(JS_IsString(v) || !JS_IsObject(v))
    return str(ctx,v);

  JSValue j = JS_JSONStringify(ctx,v,JS_UNDEFINED,JS_UNDEFINED);
  if(JS_IsException(j)) {
    JS_FreeValue(ctx,JS_GetException(ctx));
    return str(ctx,v);
    }
  std::string ret = JS_IsUndefined(j) ? str(ctx,v) : str(ctx,j);
  JS_FreeValue(ctx,j);
  return ret;
  }

std::string js::join(JSContext* ctx, int argc, JSValueConst* argv) {
  std::string ret;
  for(int i=0; i<argc; ++i) {
    if(i>0)
      ret += ' ';
    ret += text(ctx,argv[i]);
    }
  return ret;
  }

namespace {

/// a text of a value that is a text already, or a number, a bool, null or undefined: no code of the script runs for it
std::string primitive(JSContext* ctx, JSValueConst v) {
  if(JS_IsSymbol(v))
    return "a symbol";
  if(JS_IsObject(v))
    return "";
  const char* s = JS_ToCString(ctx,v);
  if(s==nullptr) {
    JS_FreeValue(ctx,JS_GetException(ctx));
    return "";
    }
  std::string ret = s;
  JS_FreeCString(ctx,s);
  return ret;
  }

/// a field of the object or of its prototypes that is a value, not a getter: no code of the script runs for it
std::string field(JSContext* ctx, JSValueConst obj, const char* name) {
  JSAtom      atom = JS_NewAtom(ctx,name);
  std::string ret;
  JSValue     at   = JS_DupValue(ctx,obj);
  for(int depth=0; depth<8 && JS_IsObject(at) && !JS_IsProxy(at); ++depth) {   // a proxy would run code of the mod
    JSPropertyDescriptor d;
    const int has = JS_GetOwnProperty(ctx,&d,at,atom);
    if(has<0) {
      JS_FreeValue(ctx,JS_GetException(ctx));
      break;
      }
    if(has>0) {
      if(JS_IsString(d.value))
        ret = primitive(ctx,d.value);
      JS_FreeValue(ctx,d.value);
      JS_FreeValue(ctx,d.getter);
      JS_FreeValue(ctx,d.setter);
      break;
      }
    JSValue next = JS_GetPrototype(ctx,at);
    JS_FreeValue(ctx,at);
    if(JS_IsException(next)) {
      JS_FreeValue(ctx,JS_GetException(ctx));
      at = JS_UNDEFINED;
      break;
      }
    at = next;
    }
  JS_FreeValue(ctx,at);
  JS_FreeAtom(ctx,atom);
  return ret;
  }

}

/// The error of a script as a text. It is read without running any code of the scripts (no toString, no getters of the mod): the
/// error may come from a script that was interrupted, that has run out of memory or out of the stack, and it must not fail again here.
std::string js::exception(JSContext* ctx) {
  if(ctx==nullptr)
    return "the mod has stopped";
  JSValue     ex = JS_GetException(ctx);
  std::string ret;
  if(!JS_IsObject(ex)) {
    ret = primitive(ctx,ex);
    } else {
    const std::string name = field(ctx,ex,"name"), message = field(ctx,ex,"message");
    ret = name.empty() ? message : message.empty() ? name : name+": "+message;
    if(ret.empty())
      ret = "an object that is not an Error";
    if(JS_IsUncatchableError(ex))
      ret += " (the script took too long)";
    // the stack of an Error is kept by the engine of the scripts (a getter of it, not of the mod)
    std::string stack = field(ctx,ex,"stack");
    if(stack.empty() && JS_IsError(ex)) {
      JSValue s = JS_GetPropertyStr(ctx,ex,"stack");
      if(JS_IsException(s))
        JS_FreeValue(ctx,JS_GetException(ctx));
      else
        stack = JS_IsString(s) ? primitive(ctx,s) : "";
      JS_FreeValue(ctx,s);
      }
    if(!stack.empty())
      ret += "\n"+stack;
    }
  JS_FreeValue(ctx,ex);
  return ret;
  }

bool js::getBool(JSContext* ctx, JSValueConst obj, const char* key, bool& out) {
  JSValue v = JS_GetPropertyStr(ctx,obj,key);
  const bool has = !JS_IsUndefined(v);
  if(has)
    out = JS_ToBool(ctx,v)!=0;
  JS_FreeValue(ctx,v);
  return has;
  }

bool js::getInt(JSContext* ctx, JSValueConst obj, const char* key, int& out) {
  JSValue v = JS_GetPropertyStr(ctx,obj,key);
  bool has = false;
  if(JS_IsNumber(v)) {
    double d = 0;
    JS_ToFloat64(ctx,&d,v);
    out = int(d);
    has = true;
    }
  JS_FreeValue(ctx,v);
  return has;
  }

bool js::getColor(JSContext* ctx, JSValueConst obj, const char* key, uint32_t& out) {
  JSValue v = JS_GetPropertyStr(ctx,obj,key);
  bool has = false;
  if(JS_IsString(v)) {
    const std::string s = str(ctx,v);
    const char* b = s.c_str();
    if(*b=='#')
      ++b;
    char* end = nullptr;
    const unsigned long c = std::strtoul(b,&end,16);
    if(end!=b) {
      out = uint32_t(c&0xFFFFFF);
      has = true;
      }
    } else
  if(JS_IsNumber(v)) {
    double d = 0;
    JS_ToFloat64(ctx,&d,v);
    out = uint32_t(int64_t(d))&0xFFFFFF;
    has = true;
    }
  JS_FreeValue(ctx,v);
  return has;
  }

namespace {

/// A function of the game for the scripts. An exception of C++ (of the game, of ZenKit, std::bad_alloc) is an error of the script here:
/// it must not go through the frames of the engine of the scripts, which would keep its stack of calls of a dead frame and fail later,
/// at the next error of any mod.
struct Native {
  JSCFunction* plain = nullptr;
  js::Magic    withMagic = nullptr;
  int          magic = 0;
  };

JSValue callNative(JSContext* ctx, JSValueConst self, int argc, JSValueConst* argv, int, void* opaque) {
  const auto& n = *static_cast<const Native*>(opaque);
  try {
    return n.plain!=nullptr ? n.plain(ctx,self,argc,argv) : n.withMagic(ctx,self,argc,argv,n.magic);
    }
  catch(const std::exception& e) {
    return JS_ThrowInternalError(ctx,"an error of the game: %s",e.what());
    }
  catch(...) {
    return JS_ThrowInternalError(ctx,"an error of the game");
    }
  }

/// one for each function and number, they live as long as the program (the mods start again with the same functions)
const Native* native(JSCFunction* plain, js::Magic withMagic, int magic) {
  static std::mutex                                         lock;
  static std::map<std::tuple<void*,void*,int>,const Native*> all;
  std::lock_guard<std::mutex> g(lock);
  auto key = std::make_tuple(reinterpret_cast<void*>(plain),reinterpret_cast<void*>(withMagic),magic);
  auto it  = all.find(key);
  if(it!=all.end())
    return it->second;
  auto* n = new Native{plain,withMagic,magic};
  all.emplace(key,n);
  return n;
  }

}

void js::fn(JSContext* ctx, JSValueConst obj, const char* name, JSCFunction* f, int argc) {
  auto* n = native(f,nullptr,0);
  JS_SetPropertyStr(ctx,obj,name,JS_NewCClosure(ctx,callNative,name,nullptr,argc,0,const_cast<Native*>(n)));
  }

void js::fnMagic(JSContext* ctx, JSValueConst obj, const char* name, Magic f, int argc, int magic) {
  auto* n = native(nullptr,f,magic);
  JS_SetPropertyStr(ctx,obj,name,JS_NewCClosure(ctx,callNative,name,nullptr,argc,magic,const_cast<Native*>(n)));
  }
