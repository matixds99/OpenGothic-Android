#include "scripting/gameapi.h"

#include <cmath>
#include <cstring>
#include <stdexcept>
#include <string>
#include <vector>

#include <zenkit/DaedalusScript.hh>
#include <zenkit/addon/daedalus.hh>

#include "scripting/modjs.h"
#include "scripting/modutil.h"

// The object `parser`: the scripts of a DAT (GOTHIC.DAT, SFX.DAT, ...) while it is loaded, before its machine starts. It is
// what Union gives zParserExtender and Ninja on the PC, the parser in the memory: the module Union (mods/union) compiles the
// scripts of the plugins in JavaScript and puts the new symbols and the bytecode here. The files of the game stay as they are.
// Only a running mod with a handler of the event "parser" gets it; without one the scripts are loaded as before.
using namespace Scripting;
using zenkit::DaedalusDataType;

namespace {

zenkit::DaedalusScript* editing = nullptr;

zenkit::DaedalusScript& script(JSContext* ctx) {
  if(editing==nullptr)
    throw std::runtime_error("parser: only in the handler of the event \"parser\"");
  (void)ctx;
  return *editing;
  }

template<class F>
JSValue guarded(JSContext* ctx, F&& f) {
  try {
    return f();
    }
  catch(const std::exception& e) {
    return JS_ThrowInternalError(ctx,"%s",e.what());
    }
  }

int64_t number(JSContext* ctx, JSValueConst v) {
  double d = 0;
  if(JS_ToFloat64(ctx,&d,v)!=0 || !std::isfinite(d))
    throw std::runtime_error("parser: a number was expected");
  return int64_t(d);
  }

int64_t prop(JSContext* ctx, JSValueConst o, const char* name, int64_t def) {
  JSValue v = JS_GetPropertyStr(ctx,o,name);
  int64_t r = def;
  if(!JS_IsUndefined(v) && !JS_IsNull(v))
    r = number(ctx,v);
  JS_FreeValue(ctx,v);
  return r;
  }

uint32_t length(JSContext* ctx, JSValueConst a) {
  JSValue  v = JS_GetPropertyStr(ctx,a,"length");
  uint32_t n = 0;
  JS_ToUint32(ctx,&n,v);
  JS_FreeValue(ctx,v);
  return n;
  }

/// calls f(element) for each element of the array changes[name]
template<class F>
void each(JSContext* ctx, JSValueConst changes, const char* name, F&& f) {
  JSValue a = JS_GetPropertyStr(ctx,changes,name);
  try {
    if(JS_IsArray(a)) {
      const uint32_t n = length(ctx,a);
      for(uint32_t i=0; i<n; ++i) {
        JSValue e = JS_GetPropertyUint32(ctx,a,i);
        try {
          f(JSValueConst(e));
          }
        catch(...) {
          JS_FreeValue(ctx,e);
          throw;
          }
        JS_FreeValue(ctx,e);
        }
      }
    }
  catch(...) {
    JS_FreeValue(ctx,a);
    throw;
    }
  JS_FreeValue(ctx,a);
  }

JSValue at(JSContext* ctx, JSValueConst a, uint32_t i) {
  return JS_GetPropertyUint32(ctx,a,i);
  }

int64_t numberAt(JSContext* ctx, JSValueConst a, uint32_t i) {
  JSValue v = at(ctx,a,i);
  int64_t r = 0;
  try {
    r = number(ctx,v);
    }
  catch(...) {
    JS_FreeValue(ctx,v);
    throw;
    }
  JS_FreeValue(ctx,v);
  return r;
  }

/// one value of a symbol, read and checked before anything is changed
struct Value {
  uint32_t         symbol = 0;
  uint32_t         at     = 0;
  DaedalusDataType type   = DaedalusDataType::VOID;
  int32_t          i      = 0;
  float            f      = 0;
  std::string      s;
  };

Value readValue(JSContext* ctx, const std::string& name, DaedalusDataType type, bool member, uint32_t count, uint32_t at, JSValueConst v) {
  if(member || at>=count)
    throw std::runtime_error("parser: " + name + " has no value " + std::to_string(at));
  Value r;
  r.at   = at;
  r.type = type;
  switch(type) {
    case DaedalusDataType::INT:
      r.i = int32_t(uint32_t(number(ctx,v)));
      break;
    case DaedalusDataType::FLOAT: {
      double d = 0;
      if(JS_ToFloat64(ctx,&d,v)!=0 || !std::isfinite(d))
        throw std::runtime_error("parser: " + name + " is a float");
      r.f = float(d);
      break;
      }
    case DaedalusDataType::STRING:
      if(!JS_IsString(v))
        throw std::runtime_error("parser: " + name + " is a string");
      r.s = utf8ToGame(js::str(ctx,v));
      break;
    default:
      throw std::runtime_error("parser: " + name + " has no values of its own");
    }
  return r;
  }

void writeValue(zenkit::DaedalusSymbol& s, const Value& v) {
  switch(v.type) {
    case DaedalusDataType::INT:    s.set_int(v.i,uint16_t(v.at));    break;
    case DaedalusDataType::FLOAT:  s.set_float(v.f,uint16_t(v.at));  break;
    case DaedalusDataType::STRING: s.set_string(v.s,uint16_t(v.at)); break;
    default: break;
    }
  }

/// parser.symbols(): every symbol as [name, type, flags, count, parent, address, return type], the index is the place
JSValue symbols(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  return guarded(ctx,[&] {
    auto&   sc = script(ctx);
    JSValue a  = JS_NewArray(ctx);
    uint32_t i = 0;
    for(auto& s:sc.symbols()) {
      uint32_t flags = 0;
      if(s.is_const())    flags |= zenkit::DaedalusSymbolFlag::CONST;
      if(s.has_return())  flags |= zenkit::DaedalusSymbolFlag::RETURN;
      if(s.is_member())   flags |= zenkit::DaedalusSymbolFlag::MEMBER;
      if(s.is_external()) flags |= zenkit::DaedalusSymbolFlag::EXTERNAL;
      JSValue e = JS_NewArray(ctx);
      JS_SetPropertyUint32(ctx,e,0,JS_NewString(ctx,gameToUtf8(s.name()).c_str()));
      JS_SetPropertyUint32(ctx,e,1,JS_NewInt32(ctx,int32_t(s.type())));
      JS_SetPropertyUint32(ctx,e,2,JS_NewUint32(ctx,flags));
      JS_SetPropertyUint32(ctx,e,3,JS_NewUint32(ctx,s.count()));
      JS_SetPropertyUint32(ctx,e,4,JS_NewInt32(ctx,int32_t(s.parent())));
      JS_SetPropertyUint32(ctx,e,5,JS_NewInt32(ctx,int32_t(s.address())));
      JS_SetPropertyUint32(ctx,e,6,JS_NewInt32(ctx,int32_t(s.rtype())));
      JS_SetPropertyUint32(ctx,a,i++,e);
      }
    return a;
    });
  }

/// parser.table(): {names, data} - the names of the symbols and an Int32Array with type, flags, count, parent, address and rtype of each
/// one. The same as parser.symbols() in a small part of the memory: an array for each of the 270 000 symbols of New Balance took 77 MB
JSValue table(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  return guarded(ctx,[&] {
    auto&                sc  = script(ctx);
    const auto&          all = sc.symbols();
    std::vector<int32_t> data(all.size()*6);
    JSValue              names = JS_NewArray(ctx);
    uint32_t             i = 0;
    for(auto& s:all) {
      uint32_t flags = 0;
      if(s.is_const())    flags |= zenkit::DaedalusSymbolFlag::CONST;
      if(s.has_return())  flags |= zenkit::DaedalusSymbolFlag::RETURN;
      if(s.is_member())   flags |= zenkit::DaedalusSymbolFlag::MEMBER;
      if(s.is_external()) flags |= zenkit::DaedalusSymbolFlag::EXTERNAL;
      int32_t* d = &data[size_t(i)*6];
      d[0] = int32_t(s.type());
      d[1] = int32_t(flags);
      d[2] = int32_t(s.count());
      d[3] = int32_t(s.parent());
      d[4] = int32_t(s.address());
      d[5] = int32_t(s.rtype());
      JS_SetPropertyUint32(ctx,names,i++,JS_NewString(ctx,gameToUtf8(s.name()).c_str()));
      }
    JSValue buf = JS_NewArrayBufferCopy(ctx,reinterpret_cast<const uint8_t*>(data.data()),data.size()*sizeof(int32_t));
    if(JS_IsException(buf)) {
      JS_FreeValue(ctx,names);
      return buf;
      }
    JSValue arr = JS_NewTypedArray(ctx,1,&buf,JS_TYPED_ARRAY_INT32);
    JS_FreeValue(ctx,buf);
    if(JS_IsException(arr)) {
      JS_FreeValue(ctx,names);
      return arr;
      }
    JSValue o = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx,o,"names",names);
    JS_SetPropertyStr(ctx,o,"data", arr);
    return o;
    });
  }

/// parser.value(index, at): the value of a constant or a variable, null: it has none
JSValue value(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  return guarded(ctx,[&]() -> JSValue {
    auto&    sc = script(ctx);
    uint32_t i  = 0, k = 0;
    if(argc<1 || JS_ToUint32(ctx,&i,argv[0])!=0)
      return JS_NULL;
    if(argc>1)
      JS_ToUint32(ctx,&k,argv[1]);
    auto* s = sc.find_symbol_by_index(i);
    if(s==nullptr || s->is_member() || k>=s->count())
      return JS_NULL;
    switch(s->type()) {
      case DaedalusDataType::INT:    return JS_NewInt32(ctx,s->get_int(uint16_t(k)));
      case DaedalusDataType::FLOAT:  return JS_NewFloat64(ctx,double(s->get_float(uint16_t(k))));
      case DaedalusDataType::STRING: return JS_NewString(ctx,gameToUtf8(s->get_string(uint16_t(k))).c_str());
      default:                       return JS_NULL;
      }
    });
  }

/// parser.code(): the bytecode, a copy
JSValue code(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  return guarded(ctx,[&] {
    auto& c = script(ctx).code();
    return JS_NewArrayBufferCopy(ctx,c.data(),c.size());
    });
  }

/// parser.apply({base, renames, symbols, values, addresses, parents, code}): all the changes of the compiled files at once.
///   base:      the count of the symbols that the changes were made for (the new ones come behind them)
///   renames:   [[index, name]], before the new symbols, so that the names are free
///   symbols:   [{name, type, flags, count, parent, address, rtype, generated, classSize, classOffset, memberOffset, values}]
///   values:    [[index, at, value]] of the symbols that are there
///   addresses: [[index, address]] and parents: [[index, parent]] of the symbols that are there (a hooked function)
///   code:      the whole bytecode, the old one with the new behind it (ArrayBuffer)
/// Everything is read and checked first: an error leaves the scripts as they are.
JSValue apply(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  return guarded(ctx,[&] {
    auto& sc = script(ctx);
    if(argc<1 || !JS_IsObject(argv[0]))
      throw std::runtime_error("parser.apply(changes)");
    JSValueConst ch   = argv[0];
    const auto   base = prop(ctx,ch,"base",-1);
    if(base!=int64_t(sc.symbols().size()))
      throw std::runtime_error("parser.apply: the changes are for " + std::to_string(base) + " symbols, there are " +
                               std::to_string(sc.symbols().size()));
    auto old = [&](JSValueConst e) {
      const auto i = numberAt(ctx,e,0);
      if(i<0 || i>=base)
        throw std::runtime_error("parser.apply: no symbol " + std::to_string(i));
      return uint32_t(i);
      };

    std::vector<std::pair<uint32_t,std::string>> renames;
    each(ctx,ch,"renames",[&](JSValueConst e) {
      JSValue n = at(ctx,e,1);
      auto name = utf8ToGame(js::str(ctx,n));
      JS_FreeValue(ctx,n);
      if(name.empty())
        throw std::runtime_error("parser.apply: a symbol without a name");
      renames.emplace_back(old(e),std::move(name));
      });

    std::vector<zenkit::DaedalusScript::SymbolDef> added;
    std::vector<std::vector<Value>>                addedValues;
    each(ctx,ch,"symbols",[&](JSValueConst e) {
      zenkit::DaedalusScript::SymbolDef d;
      JSValue n = JS_GetPropertyStr(ctx,e,"name");
      d.name = utf8ToGame(js::str(ctx,n));
      JS_FreeValue(ctx,n);
      const auto type  = prop(ctx,e,"type",0);
      const auto rtype = prop(ctx,e,"rtype",0);
      const auto count = prop(ctx,e,"count",0);
      if(d.name.empty() || type<0 || type>int64_t(DaedalusDataType::INSTANCE) || rtype<0 || rtype>int64_t(DaedalusDataType::INSTANCE))
        throw std::runtime_error("parser.apply: the symbol '" + d.name + "' has no type");
      if(count<0 || count>4096)
        throw std::runtime_error("parser.apply: " + d.name + " has " + std::to_string(count) + " elements");
      d.type          = DaedalusDataType(type);
      d.flags         = uint32_t(prop(ctx,e,"flags",0));
      d.count         = uint32_t(count);
      d.parent        = int32_t(prop(ctx,e,"parent",-1));
      d.address       = int32_t(prop(ctx,e,"address",-1));
      d.rtype         = DaedalusDataType(rtype);
      d.generated     = prop(ctx,e,"generated",0)!=0;
      d.class_size    = uint32_t(prop(ctx,e,"classSize",-1));
      d.class_offset  = int32_t(prop(ctx,e,"classOffset",-1));
      d.member_offset = uint32_t(prop(ctx,e,"memberOffset",-1));
      std::vector<Value> values;
      JSValue list = JS_GetPropertyStr(ctx,e,"values");
      try {
        if(JS_IsArray(list)) {
          const uint32_t cnt = length(ctx,list);
          for(uint32_t k=0; k<cnt; ++k) {
            JSValue v = at(ctx,list,k);
            try {
              values.push_back(readValue(ctx,d.name,d.type,(d.flags & zenkit::DaedalusSymbolFlag::MEMBER)!=0,d.count,k,v));
              }
            catch(...) {
              JS_FreeValue(ctx,v);
              throw;
              }
            JS_FreeValue(ctx,v);
            }
          }
        }
      catch(...) {
        JS_FreeValue(ctx,list);
        throw;
        }
      JS_FreeValue(ctx,list);
      added.push_back(std::move(d));
      addedValues.push_back(std::move(values));
      });

    std::vector<Value> values;
    each(ctx,ch,"values",[&](JSValueConst e) {
      const auto i = old(e);
      auto*      s = sc.find_symbol_by_index(i);
      JSValue    v = at(ctx,e,2);
      try {
        auto r = readValue(ctx,s->name(),s->type(),s->is_member(),s->count(),uint32_t(numberAt(ctx,e,1)),v);
        r.symbol = i;
        values.push_back(std::move(r));
        }
      catch(...) {
        JS_FreeValue(ctx,v);
        throw;
        }
      JS_FreeValue(ctx,v);
      });
    std::vector<std::pair<uint32_t,int32_t>> addresses, parents;
    each(ctx,ch,"addresses",[&](JSValueConst e) { addresses.emplace_back(old(e),int32_t(numberAt(ctx,e,1))); });
    each(ctx,ch,"parents",  [&](JSValueConst e) { parents.emplace_back  (old(e),int32_t(numberAt(ctx,e,1))); });

    JSValue    codeValue = JS_GetPropertyStr(ctx,ch,"code");
    const bool hasCode   = !JS_IsUndefined(codeValue);
    size_t     codeSize  = 0;
    uint8_t*   codeData  = hasCode ? JS_GetArrayBuffer(ctx,&codeSize,codeValue) : nullptr;
    std::vector<uint8_t> newCode;
    if(codeData!=nullptr)
      newCode.assign(codeData,codeData+codeSize);
    JS_FreeValue(ctx,codeValue);
    if(hasCode && codeData==nullptr)
      throw std::runtime_error("parser.apply: the code is not an ArrayBuffer");
    if(hasCode && newCode.size()<sc.code().size())
      throw std::runtime_error("parser.apply: the new code is shorter than the old one");
    const size_t codeLength = hasCode ? newCode.size() : sc.code().size();
    for(auto& [i,a]:addresses)
      if(a<-1 || (a>=0 && size_t(a)>=codeLength))
        throw std::runtime_error("parser.apply: the address " + std::to_string(a) + " is outside of the code");

    // everything has been read: now the scripts change
    for(auto& [i,name]:renames)
      sc.rename_symbol(i,name);
    for(size_t k=0; k<added.size(); ++k) {
      const uint32_t i = sc.add_symbol(added[k]);
      for(auto& v:addedValues[k])
        writeValue(*sc.find_symbol_by_index(i),v);
      }
    for(auto& v:values)
      writeValue(*sc.find_symbol_by_index(v.symbol),v);
    for(auto& [i,a]:addresses)
      sc.set_symbol_address(i,a);
    for(auto& [i,p]:parents)
      sc.set_symbol_parent(i,p);
    if(hasCode)
      sc.set_code(std::move(newCode));
    return JS_TRUE;
    });
  }

}

void game::installParser(JSContext* ctx) {
  JSValue global = JS_GetGlobalObject(ctx);
  JSValue o      = JS_NewObject(ctx);
  js::fn(ctx,o,"symbols",symbols,0);
  js::fn(ctx,o,"table",  table,  0);
  js::fn(ctx,o,"value",  value,  2);
  js::fn(ctx,o,"code",   code,   0);
  js::fn(ctx,o,"apply",  apply,  1);
  JS_SetPropertyStr(ctx,global,"parser",o);
  JS_FreeValue(ctx,global);
  }

namespace {

/// The object `parser` for one event. The compiler of a big patch takes longer than the 400 ms of a handler, and the scripts of a big
/// modification need more memory for a while: New Balance has 270 000 symbols. After the event the memory that the handler has let go is
/// given back and both limits are the old ones again
struct Scope {
  ModHost&                host;
  zenkit::DaedalusScript* last  = editing;
  uint64_t                limit = host.callLimitMs;

  Scope(ModHost& host, zenkit::DaedalusScript& sc):host(host) {
    editing          = &sc;
    host.callLimitMs = 20000;
    host.memoryLimit(ModHost::MemoryLimit + size_t(384)*1024*1024);
    }
  ~Scope() { editing = last; host.callLimitMs = limit; host.memoryLimit(ModHost::MemoryLimit); }
  };

template<class T>
JSValue typedArray(JSContext* ctx, const std::vector<T>& v, JSTypedArrayEnum type) {
  JSValue buf = JS_NewArrayBufferCopy(ctx,reinterpret_cast<const uint8_t*>(v.data()),v.size()*sizeof(T));
  if(JS_IsException(buf))
    return buf;
  JSValue arr = JS_NewTypedArray(ctx,1,&buf,type);
  JS_FreeValue(ctx,buf);
  return arr;
  }

/// a savegame is loaded: the event save:lost, `read` when a mod has given a symbol
uint32_t savedLook(zenkit::DaedalusScript& sc, uint32_t symbol, const std::function<void(JSContext*,JSValueConst)>& write,
                   const std::function<void(JSContext*,JSValueConst)>& read) {
  auto  known = [&sc](uint32_t i) { auto* s = sc.find_symbol_by_index(i); return s!=nullptr && s->type()==DaedalusDataType::INSTANCE; };
  auto& host  = ModHost::inst();
  ModHost::Lock lock(host);
  if(known(symbol))
    return symbol;
  symbol = uint32_t(-1);
  if(!host.hasHandlers("save:lost"))
    return symbol;
  Scope scope(host,sc);
  host.filter("save:lost",[&](JSContext* ctx) {
    JSValue o = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx,o,"symbol",JS_NewInt32(ctx,-1));
    write(ctx,o);
    return o;
    },
    [&](JSContext* ctx, JSValueConst o) {
      const int64_t i = prop(ctx,o,"symbol",-1);
      if(symbol!=uint32_t(-1) || i<0 || !known(uint32_t(i)))
        return;
      symbol = uint32_t(i);
      read(ctx,o);
      });
  return symbol;
  }

}

game::SavedSymbols::Kind game::savedKind(const zenkit::DaedalusSymbol& s) {
  const auto t = s.type();
  if(t==DaedalusDataType::INSTANCE)
    return SavedSymbols::Instance;
  const bool value = t==DaedalusDataType::INT || t==DaedalusDataType::FLOAT || t==DaedalusDataType::STRING;
  return value && s.count()>0 && !s.is_member() && !s.is_const() ? SavedSymbols::Variable : SavedSymbols::Other;
  }

bool game::knowsSavedSymbols() {
  auto& host = ModHost::inst();
  ModHost::Lock lock(host);
  return host.hasHandlers("save:symbols");
  }

bool game::savedSymbols(zenkit::DaedalusScript& sc, const SavedSymbols& old, std::vector<uint32_t>& map) {
  auto& host = ModHost::inst();
  ModHost::Lock lock(host);
  Scope scope(host,sc);
  bool  done = false;
  std::vector<uint8_t> kinds;
  kinds.reserve(sc.symbols().size());
  for(auto& s:sc.symbols())
    kinds.push_back(savedKind(s));
  host.filter("save:symbols",[&](JSContext* ctx) {
    JSValue o = JS_NewObject(ctx), names = JS_NewArray(ctx);
    for(uint32_t i=0; i<old.names.size(); ++i)
      JS_SetPropertyUint32(ctx,names,i,JS_NewString(ctx,gameToUtf8(old.names[i]).c_str()));
    JS_SetPropertyStr(ctx,o,"names",   names);
    JS_SetPropertyStr(ctx,o,"kinds",   typedArray(ctx,old.kinds,JS_TYPED_ARRAY_UINT8));
    JS_SetPropertyStr(ctx,o,"kindsNow",typedArray(ctx,kinds,    JS_TYPED_ARRAY_UINT8));
    JS_SetPropertyStr(ctx,o,"exact",   JS_NewBool(ctx,old.exact));
    JS_SetPropertyStr(ctx,o,"map",     JS_NULL);
    return o;
    },
    [&](JSContext* ctx, JSValueConst o) {
      JSValue     v     = JS_GetPropertyStr(ctx,o,"map");
      JSValue     b     = JS_IsObject(v) ? JS_GetPropertyStr(ctx,v,"buffer") : JS_NULL;
      size_t      bytes = 0;
      const auto* d     = JS_IsObject(b) ? JS_GetArrayBuffer(ctx,&bytes,b) : nullptr;
      if(!done && d!=nullptr && bytes==old.names.size()*sizeof(int32_t)) {
        map.resize(old.names.size());
        std::memcpy(map.data(),d,bytes);
        done = true;
        }
      JS_FreeValue(ctx,b);
      JS_FreeValue(ctx,v);
      });
  return done;
  }

uint32_t game::savedNpc(zenkit::DaedalusScript& sc, uint32_t symbol, int32_t id, const std::string& name) {
  return savedLook(sc,symbol,[&](JSContext* ctx, JSValueConst o) {
    JS_SetPropertyStr(ctx,o,"kind",JS_NewString(ctx,"npc"));
    JS_SetPropertyStr(ctx,o,"id",  JS_NewInt32(ctx,id));
    JS_SetPropertyStr(ctx,o,"name",JS_NewString(ctx,gameToUtf8(name).c_str()));
    },[](JSContext*, JSValueConst) {});
  }

uint32_t game::savedItem(zenkit::DaedalusScript& sc, uint32_t symbol, zenkit::IItem& it, const std::function<int32_t(int32_t)>& field) {
  for(auto* f:{&it.magic,&it.on_equip,&it.on_unequip,&it.owner,&it.munition})
    *f = field(*f);
  for(auto& f:it.on_state)
    f = field(f);
  return savedLook(sc,symbol,[&](JSContext* ctx, JSValueConst o) {
    JS_SetPropertyStr(ctx,o,"kind",  JS_NewString(ctx,"item"));
    JS_SetPropertyStr(ctx,o,"name",  JS_NewString(ctx,gameToUtf8(it.name).c_str()));
    JS_SetPropertyStr(ctx,o,"visual",JS_NewString(ctx,gameToUtf8(it.visual).c_str()));
    JS_SetPropertyStr(ctx,o,"value", JS_NewInt32(ctx,it.value));
    },[&](JSContext* ctx, JSValueConst o) {
      // the functions of the item, which the mod has read in the scripts
      auto set = [&](const char* name, int32_t& f) { f = int32_t(prop(ctx,o,name,f)); };
      set("magic",     it.magic);
      set("on_equip",  it.on_equip);
      set("on_unequip",it.on_unequip);
      set("owner",     it.owner);
      set("munition",  it.munition);
      uint32_t i = 0;
      each(ctx,o,"on_state",[&](JSValueConst v) {
        if(i<zenkit::IItem::state_count)
          it.on_state[i++] = int32_t(number(ctx,v));
        });
      });
  }

void game::parserLoaded(zenkit::DaedalusScript& sc, std::string_view name, std::string_view file) {
  auto& host = ModHost::inst();
  ModHost::Lock lock(host);
  if(!host.hasHandlers("parser"))
    return;
  Scope scope(host,sc);
  const std::string n(name), f(file);
  const auto        game = host.unionGame ? host.unionGame() : ModHost::UnionGame();
  host.emit("parser",[&](JSContext* ctx) {
    JSValue o = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx,o,"name",JS_NewString(ctx,n.c_str()));
    JS_SetPropertyStr(ctx,o,"file",JS_NewString(ctx,f.c_str()));
    JS_SetPropertyStr(ctx,o,"symbols",JS_NewUint32(ctx,uint32_t(sc.symbols().size())));
    JS_SetPropertyStr(ctx,o,"engine",JS_NewString(ctx,game.engine.c_str()));
    JS_SetPropertyStr(ctx,o,"mod",   JS_NewString(ctx,game.mod.c_str()));
    JSValue a = JS_NewArray(ctx);
    for(uint32_t i=0; i<game.vdfs.size(); ++i)
      JS_SetPropertyUint32(ctx,a,i,JS_NewString(ctx,game.vdfs[i].c_str()));
    JS_SetPropertyStr(ctx,o,"vdfs",a);
    return o;
    });
  }
