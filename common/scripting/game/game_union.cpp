#include "scripting/gameapi.h"

#include <algorithm>
#include <cctype>
#include <filesystem>

#include "commandline.h"
#include "gothic.h"
#include "resources.h"
#include "scripting/modutil.h"
#include "world/objects/item.h"
#include "world/objects/npc.h"

using namespace Scripting;

/// The files of Union for the object `union` of the scripts and the places of the game where the plugins are asked.

namespace {

std::string upper(std::string s) {
  for(auto& c:s)
    c = char(std::toupper(static_cast<unsigned char>(c)));
  return s;
  }

/// a file of System/Autorun of the folder of the game, in any case
bool readHostPlugin(const std::string& name, std::string& out) {
  const auto autorun = Gothic::nestedPath({u"System",u"Autorun"},Tempest::Dir::FT_Dir);
  if(autorun.empty())
    return false;
  std::error_code ec;
  const std::filesystem::path root(autorun);
  for(auto it = std::filesystem::recursive_directory_iterator(root,ec); !ec && it!=std::filesystem::recursive_directory_iterator(); it.increment(ec)) {
    std::error_code ef;
    const auto file = it->path().filename().generic_u8string();
    if(it->is_regular_file(ef) && upper(std::string(file.begin(),file.end()))==name)
      return readFile(it->path(),out);
    }
  return false;
  }

}

void game::setupUnion(ModHost& host) {
  host.unionExe = [](std::string& out) {
    // the plugins of Gothic 1 are made for the program of the player kit
    const std::initializer_list<const char16_t*> names1 = {u"GothicMod.exe",u"Gothic.exe"};
    const std::initializer_list<const char16_t*> names2 = {u"Gothic2.exe"};
    for(auto* n:Gothic::inst().version().game==1 ? names1 : names2) {
      const auto path = Gothic::nestedPath({u"System",n},Tempest::Dir::FT_File);
      std::error_code ec;
      if(!path.empty() && std::filesystem::is_regular_file(std::filesystem::path(path),ec) && readFile(std::filesystem::path(path),out))
        return true;
      }
    return false;
    };

  // "NAME (where)" of the resources
  const auto files = [](const std::vector<std::string>& parts, const char* ext) {
    std::vector<ModHost::UnionFile> ret;
    for(auto& p:parts) {
      const auto at   = p.find(" (");
      auto       name = p.substr(0,at);
      name = name.substr(name.find_last_of('/')==std::string::npos ? 0 : name.find_last_of('/')+1)+ext;
      if(std::any_of(ret.begin(),ret.end(),[&](const ModHost::UnionFile& f){ return f.name==name; }))
        continue;
      ret.push_back({name,at==std::string::npos ? "" : p.substr(at+2,p.size()-at-3)});
      }
    std::sort(ret.begin(),ret.end(),[](const ModHost::UnionFile& l, const ModHost::UnionFile& r){ return l.name<r.name; });
    return ret;
    };
  host.unionPlugins = [files] { return files(Resources::unionParts().plugins,".DLL"); };
  host.unionScripts = [files] { return files(Resources::unionParts().scripts,""); };

  host.unionRead = [](const std::string& name, std::string& out) {
    const auto n = upper(name);
    if((!n.ends_with(".DLL") && !n.ends_with(".D")) || n.find_first_of("/\\")!=std::string::npos)
      return false;
    if(Resources::hasFile(n)) {
      const auto d = Resources::getFileData(n);
      out.assign(d.begin(),d.end());
      return !out.empty();
      }
    // the core of Union lies next to the program of the game
    if(n=="SHW32.DLL") {
      const auto path = Gothic::nestedPath({u"System",u"Shw32.dll"},Tempest::Dir::FT_File);
      return !path.empty() && readFile(std::filesystem::path(path),out);
      }
    return readHostPlugin(n,out);
    };

  host.unionValue = scriptValue;

  host.unionResource = [](const std::string& name) { return !name.empty() && Resources::hasFile(upper(name)); };

  host.unionSetting = [](const std::string& section, const std::string& name, std::string& value) {
    if(!Gothic::settingsHas(section,name))
      return false;
    value = std::string(Gothic::settingsGetS(section,name));
    return true;
    };
  host.unionKeep = [](const std::vector<std::array<std::string,3>>& values) { Gothic::settingsKeep(values); };

  // the names are the same in upper and in lower case, as on Windows. {} when there is no such
  const auto locate = [](const std::vector<std::string>& path) {
    std::error_code       ec;
    std::filesystem::path at(CommandLine::inst().rootPath());
    if(path.size()>8)
      return std::filesystem::path();
    for(auto& p:path) {
      const auto want  = upper(p);
      bool       found = false;
      for(auto it = std::filesystem::directory_iterator(at,ec); !ec && it!=std::filesystem::directory_iterator(); it.increment(ec)) {
        const auto name = it->path().filename().generic_u8string();
        if(upper(std::string(name.begin(),name.end()))!=want)
          continue;
        at    = it->path();
        found = true;
        break;
        }
      if(!found)
        return std::filesystem::path();
      }
    return at;
    };
  host.unionExists = [locate](const std::vector<std::string>& path) {
    std::error_code ec;
    const auto      at = locate(path);
    return at.empty() ? 0 : std::filesystem::is_directory(at,ec) ? 2 : 1;
    };

  // the settings and the texts of a modification that the plugins read (System\\Gothic.ini, _work\\data\\scripts\\ab_version.txt), nothing else
  // of the folder
  host.unionFile = [locate](const std::string& path, std::string& out) {
    const auto n = upper(path);
    if((!n.ends_with(".INI") && !n.ends_with(".TXT")) || !(n.starts_with("SYSTEM\\") || n.starts_with("_WORK\\") || n.starts_with("DATA\\")))
      return false;
    std::vector<std::string> parts;
    for(size_t at=0; at<=path.size();) {
      const auto e = std::min(path.find('\\',at),path.size());
      const auto s = path.substr(at,e-at);
      at = e+1;
      if(s=="..")
        return false;
      if(!s.empty() && s!=".")
        parts.push_back(s);
      }
    std::error_code ec;
    const auto      p = locate(parts);
    if(p.empty() || !std::filesystem::is_regular_file(p,ec) || std::filesystem::file_size(p,ec)>4*1024*1024)
      return false;
    return readFile(p,out);
    };
  }

bool game::canDamage(Npc& attacker, Npc& victim, int32_t damageType) {
  auto& host = ModHost::inst();
  if(!host.hasHandlers("combat:hit"))
    return true;
  bool allowed = true;
  host.filter("combat:hit",[&](JSContext* ctx) {
    JSValue o = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx,o,"attacker",wrapNpc(ctx,attacker));
    JS_SetPropertyStr(ctx,o,"victim",  wrapNpc(ctx,victim));
    JS_SetPropertyStr(ctx,o,"type",    JS_NewInt32(ctx,damageType));
    JS_SetPropertyStr(ctx,o,"allowed", JS_NewBool(ctx,allowed));
    return o;
    },
    [&](JSContext* ctx, JSValueConst o) {
      JSValue v = JS_GetPropertyStr(ctx,o,"allowed");
      if(JS_IsBool(v))
        allowed = JS_ToBool(ctx,v)!=0;
      JS_FreeValue(ctx,v);
      });
  return allowed;
  }

int32_t game::attributeBonus(Npc& attacker, Npc& victim, int32_t damageType, int32_t bonus) {
  auto& host = ModHost::inst();
  if(!host.hasHandlers("combat:attributes"))
    return bonus;

  host.filter("combat:attributes",[&](JSContext* ctx) {
    JSValue o = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx,o,"attacker",  wrapNpc(ctx,attacker));
    JS_SetPropertyStr(ctx,o,"victim",    wrapNpc(ctx,victim));
    JS_SetPropertyStr(ctx,o,"type",      JS_NewInt32(ctx,damageType));
    JS_SetPropertyStr(ctx,o,"strength",  JS_NewInt32(ctx,attacker.attribute(ATR_STRENGTH)));
    JS_SetPropertyStr(ctx,o,"dexterity", JS_NewInt32(ctx,attacker.attribute(ATR_DEXTERITY)));
    JS_SetPropertyStr(ctx,o,"weaponMode",JS_NewInt32(ctx,int32_t(attacker.weaponState())));
    JS_SetPropertyStr(ctx,o,"bonus",     JS_NewInt32(ctx,bonus));
    JSValue w = JS_NULL;
    if(auto* it = attacker.inventory().activeWeapon()) {
      auto& h = it->handle();
      JSValue atr = JS_NewArray(ctx), val = JS_NewArray(ctx);
      for(uint32_t i=0; i<3; ++i) {
        JS_SetPropertyUint32(ctx,atr,i,JS_NewInt32(ctx,h.cond_atr[i]));
        JS_SetPropertyUint32(ctx,val,i,JS_NewInt32(ctx,h.cond_value[i]));
        }
      w = JS_NewObject(ctx);
      JS_SetPropertyStr(ctx,w,"condAtr",  atr);
      JS_SetPropertyStr(ctx,w,"condValue",val);
      }
    JS_SetPropertyStr(ctx,o,"weapon",w);
    return o;
    },
    [&](JSContext* ctx, JSValueConst o) {
      JSValue v = JS_GetPropertyStr(ctx,o,"bonus");
      double  d = 0;
      // a broken plugin does not make a hit of a billion
      if(JS_IsNumber(v) && JS_ToFloat64(ctx,&d,v)==0 && d>=-100000 && d<=100000)
        bonus = int32_t(d);
      JS_FreeValue(ctx,v);
      });
  return bonus;
  }
