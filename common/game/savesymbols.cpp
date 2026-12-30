#include "savesymbols.h"

#include <Tempest/Log>

#include "scripting/gameapi.h"

using namespace Tempest;
using zenkit::DaedalusDataType;

namespace {

/// "\xFF123", a string of the compiler: it has another number in other scripts
bool isTemp(const std::string& name) {
  return !name.empty() && uint8_t(name[0])==0xFF;
  }

bool isWritten(const zenkit::DaedalusSymbol& s) {
  const auto t = s.type();
  return (t==DaedalusDataType::FUNCTION || t==DaedalusDataType::PROTOTYPE || t==DaedalusDataType::INSTANCE) && !isTemp(s.name());
  }

uint64_t fingerprint(zenkit::DaedalusVm& vm) {
  uint64_t h = 1469598103934665603ull;
  for(auto& s:vm.symbols()) {
    for(char c:s.name())
      h = (h ^ uint8_t(c))*1099511628211ull;
    h = (h ^ (uint64_t(s.type())+0x100))*1099511628211ull;
    }
  return h;
  }

/// what GameScript::saveSym has written: the kind of every symbol, and the names of the variables and of the characters and the items in use
bool readVariables(Serialize& fin, Scripting::game::SavedSymbols& old) {
  using Kind = Scripting::game::SavedSymbols::Kind;
  if(!fin.setEntry("game/daedalus"))
    return false;
  uint32_t sz = 0;
  fin.read(sz);
  if(sz>4*1024*1024)
    return false;
  old.names.resize(sz);
  old.kinds.resize(sz,Kind::Other);
  std::string text;
  for(size_t i=0; i<sz; ++i) {
    uint32_t t = 0, cnt = 0, v = 0;
    fin.read(t);
    switch(DaedalusDataType(t)) {
      case DaedalusDataType::INT:
      case DaedalusDataType::FLOAT:
      case DaedalusDataType::STRING:
        old.kinds[i] = Kind::Variable;
        fin.read(old.names[i],cnt);
        for(uint32_t r=0; r<cnt; ++r) {
          if(DaedalusDataType(t)==DaedalusDataType::STRING)
            fin.read(text); else
            fin.read(v);
          }
        break;
      case DaedalusDataType::INSTANCE: {
        uint8_t dataClass = 0;
        old.kinds[i] = Kind::Instance;
        fin.read(dataClass);
        if(dataClass>0)
          fin.read(old.names[i],v);
        if(dataClass==3)
          fin.read(v);
        break;
        }
      case DaedalusDataType::VOID:
        break;
      default:
        return false;
      }
    if(isTemp(old.names[i]))
      old.names[i].clear();
    }
  return true;
  }

}

void SaveSymbols::write(Serialize& fout, zenkit::DaedalusVm& vm) {
  if(!Scripting::game::knowsSavedSymbols())
    return;
  uint32_t n = 0;
  for(auto& s:vm.symbols())
    n += isWritten(s) ? 1 : 0;
  fout.setEntry("game/symtab");
  fout.write(uint8_t(1),uint32_t(vm.symbols().size()),fingerprint(vm),n);
  for(auto& s:vm.symbols())
    if(isWritten(s))
      fout.write(uint32_t(s.index()),s.name());
  }

Serialize::SymbolMap SaveSymbols::build(Serialize& fin, zenkit::DaedalusVm& vm) {
  if(!Scripting::game::knowsSavedSymbols())
    return nullptr;
  auto& now = vm.symbols();

  uint8_t  version = 0;
  uint32_t count   = 0, n = 0;
  uint64_t hash    = 0;
  Scripting::game::SavedSymbols old;
  if(fin.setEntry("game/symtab")) {
    fin.read(version,count,hash,n);
    if(version==1 && count==now.size() && hash==fingerprint(vm))
      return nullptr;
    }
  if(version==1 && count<4*1024*1024) {
    old.exact = true;
    old.names.resize(count);
    old.kinds.resize(count,Scripting::game::SavedSymbols::Other);
    std::string name;
    for(uint32_t i=0; i<n; ++i) {
      uint32_t id = 0;
      fin.read(id,name);
      if(id<count)
        old.names[id] = name;
      }
    } else {
    if(!readVariables(fin,old))
      return nullptr;
    bool same = old.names.size()==now.size();
    for(size_t i=0; i<now.size() && same; ++i)
      same = old.kinds[i]==Scripting::game::savedKind(now[i]) && (old.names[i].empty() || old.names[i]==now[i].name());
    if(same)
      return nullptr;
    }

  auto map = std::make_shared<std::vector<uint32_t>>();
  Log::i("the scripts are not the ones of the savegame: ",old.names.size()," symbols, now ",now.size());
  if(!Scripting::game::savedSymbols(vm,old,*map) || map->size()!=old.names.size()) {
    Log::e("no mod has found the symbols of the savegame in the scripts");
    return nullptr;
    }
  for(auto& i:*map)
    if(i>=now.size())
      i = uint32_t(-1);
  return map;
  }

Serialize::SymbolMap SaveSymbols::compose(const Serialize::SymbolMap& inner, const Serialize::SymbolMap& outer) {
  if(outer==nullptr || inner==nullptr)
    return outer==nullptr ? inner : outer;
  auto ret = std::make_shared<std::vector<uint32_t>>(*inner);
  for(auto& i:*ret)
    i = i<outer->size() ? (*outer)[i] : uint32_t(-1);
  return ret;
  }
