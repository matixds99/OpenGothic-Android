#include "scripting/gameapi.h"

#include <algorithm>
#include <cctype>
#include <filesystem>

#include <Tempest/TextCodec>
#include <zenkit/Vfs.hh>

#include "commandline.h"
#include "gothic.h"
#include "resources.h"
#include "utils/inifile.h"
#include "utils/versioninfo.h"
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
      ret.push_back({name,at==std::string::npos ? "" : p.substr(at+2,p.size()-at-3),""});
      }
    std::sort(ret.begin(),ret.end(),[](const ModHost::UnionFile& l, const ModHost::UnionFile& r){ return l.name<r.name; });
    return ret;
    };
  host.unionPlugins = [files] { return files(Resources::unionParts().plugins,".DLL"); };
  // the scripts and the patches with the path, for union.text: "SUB/X.D (volume)" -> X.D, SYSTEM/AUTORUN/SUB/X.D
  const auto paths = [](const std::vector<std::string>& parts, const std::string& prefix) {
    std::vector<ModHost::UnionFile> ret;
    for(auto& p:parts) {
      const auto at    = p.find(" (");
      const auto rel   = p.substr(0,at);
      const auto where = at==std::string::npos ? std::string() : p.substr(at+2,p.size()-at-3);
      const auto sl    = rel.find_last_of('/');
      ModHost::UnionFile f;
      f.name  = rel.substr(sl==std::string::npos ? 0 : sl+1);
      f.where = where;
      // System/X.PATCH of a volume has its path already
      f.path  = rel.rfind("SYSTEM/",0)==0 ? rel : (where=="System" ? std::string("SYSTEM/") : prefix) + rel;
      ret.push_back(std::move(f));
      }
    return ret;
    };
  host.unionScripts = [paths] { return paths(Resources::unionParts().scripts,"SYSTEM/AUTORUN/"); };
  host.unionPatches = [paths] { return paths(Resources::unionParts().patches,"SYSTEM/AUTORUN/"); };
  host.unionNinja   = [paths] { return paths(Resources::unionParts().ninja,"NINJA/"); };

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
  host.unionVars  = [](JSContext* ctx, JSValueConst obj, size_t& count) -> int32_t* {
    auto* npc = resolveNpc(ctx,obj);
    count = zenkit::INpc::aivar_count;
    return npc==nullptr ? nullptr : &npc->handle().aivar[0];
    };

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
  host.unionGame = [] {
    ModHost::UnionGame g;
    const auto& version = Gothic::inst().version();
    g.engine = version.game==1 ? "G1" : version.patch>=5 ? "G2A" : "G2";
    if(const auto path = CommandLine::inst().modPath(); !path.empty()) {
      auto name = Tempest::TextCodec::toUtf8(path);
      name  = name.substr(name.find_last_of("/\\")==std::string::npos ? 0 : name.find_last_of("/\\")+1);
      g.mod = upper(name.substr(0,name.find_last_of('.')));
      IniFile    ini(path);
      const auto list = std::string(ini.getS("FILES","VDF"));
      for(size_t at=0; at<list.size();) {
        const auto e = std::min(list.find(' ',at),list.size());
        if(e>at)
          g.vdfs.push_back(list.substr(at,e-at));
        at = e+1;
        }
      }
    return g;
    };

  // the texts of the plugins: the scripts of zParserExtender (System/Autorun), the patches of Ninja (Ninja/ in a volume) and
  // of Union (.patch). The file in the folder wins over the one in a volume, as in Union.
  host.unionText = [locate](const std::string& path, std::string& out) {
    std::string n = upper(path);
    std::replace(n.begin(),n.end(),'\\','/');
    // the settings beside Gothic.ini that a plugin reads itself (unionFile gives it the same ones)
    const bool patch = n.ends_with(".PATCH") || n.ends_with(".INI");
    if(!(n.ends_with(".D") || n.ends_with(".SRC") || patch))
      return false;
    if(!(n.starts_with("SYSTEM/AUTORUN/") || n.starts_with("NINJA/") || (patch && n.starts_with("SYSTEM/"))))
      return false;
    std::vector<std::string> parts;
    for(size_t at=0; at<=n.size();) {
      const auto e = std::min(n.find('/',at),n.size());
      const auto s = n.substr(at,e-at);
      at = e+1;
      if(s=="..")
        return false;
      if(!s.empty() && s!=".")
        parts.push_back(s);
      }
    std::error_code ec;
    if(!n.starts_with("NINJA/")) {
      const auto p = locate(parts);
      if(!p.empty() && std::filesystem::is_regular_file(p,ec) && std::filesystem::file_size(p,ec)<=8*1024*1024)
        return readFile(p,out);
      }
    const auto* node = Resources::vdfsIndex().resolve(n);
    if(node==nullptr || node->type()!=zenkit::VfsNodeType::FILE)
      return false;
    auto r = node->open_read();
    r->seek(0,zenkit::Whence::END);
    const size_t size = r->tell();
    if(size>8*1024*1024)
      return false;
    r->seek(0,zenkit::Whence::BEG);
    out.resize(size);
    r->read(out.data(),size);
    return true;
    };

  host.unionExists = [locate](const std::vector<std::string>& path) {
    std::error_code ec;
    const auto      at = locate(path);
    return at.empty() ? 0 : std::filesystem::is_directory(at,ec) ? 2 : 1;
    };

  // the settings and the texts of a modification that the plugins read (System\\Gothic.ini, _work\\data\\scripts\\ab_version.txt, the
  // translations System\\AB_Translation.lbr), nothing else of the folder
  host.unionFile = [locate](const std::string& path, std::string& out) {
    const auto n = upper(path);
    if((!n.ends_with(".INI") && !n.ends_with(".TXT") && !n.ends_with(".LBR")) || !(n.starts_with("SYSTEM\\") || n.starts_with("_WORK\\") || n.starts_with("DATA\\")))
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

// written by the thread that loads, read by the one that draws
static std::atomic<float> loadingBarLeft{0.f}, loadingBarTop{0.f};

game::LoadingBar game::loadingBar() {
  return {loadingBarLeft.load(),loadingBarTop.load()};
  }

std::string game::loadingPicture(std::string_view world, bool gameStart, std::string picture) {
  auto& host = ModHost::inst();
  LoadingBar bar;
  loadingBarLeft = 0.f;
  loadingBarTop  = 0.f;
  if(!host.hasHandlers("game:loading"))
    return picture;
  // the file of the world without its folder, in capitals, as the original gives it: NEWWORLD.ZEN
  std::string w(world);
  if(auto s = w.find_last_of("\\/"); s!=std::string::npos)
    w = w.substr(s+1);
  w = upper(w);
  if(!w.empty() && w.find('.')==std::string::npos)
    w += ".ZEN";
  host.filter("game:loading",[&](JSContext* ctx) {
    JSValue o = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx,o,"world",    JS_NewString(ctx,w.c_str()));
    JS_SetPropertyStr(ctx,o,"gameStart",JS_NewBool(ctx,gameStart));
    JS_SetPropertyStr(ctx,o,"picture",  JS_NewString(ctx,picture.c_str()));
    JS_SetPropertyStr(ctx,o,"barLeft",  JS_NewFloat64(ctx,double(bar.left)));
    JS_SetPropertyStr(ctx,o,"barTop",   JS_NewFloat64(ctx,double(bar.top)));
    return o;
    },
    [&](JSContext* ctx, JSValueConst o) {
      for(auto [key,to]:{std::pair{"barLeft",&bar.left},std::pair{"barTop",&bar.top}}) {
        double  d = 0;
        JSValue n = JS_GetPropertyStr(ctx,o,key);
        if(JS_IsNumber(n) && JS_ToFloat64(ctx,&d,n)==0 && d>=0 && d<=4000)
          *to = float(d);
        JS_FreeValue(ctx,n);
        }
      JSValue v = JS_GetPropertyStr(ctx,o,"picture");
      if(JS_IsString(v)) {
        auto p = upper(js::str(ctx,v));
        // a picture that the game has, otherwise the one before stays
        if(!p.empty() && (Resources::hasTexture(p) || Resources::hasFile(p)))
          picture = std::move(p);
        }
      JS_FreeValue(ctx,v);
      });
  loadingBarLeft = bar.left;
  loadingBarTop  = bar.top;
  return picture;
  }

bool game::menuOpening(std::string_view name) {
  auto& host = ModHost::inst();
  if(!host.hasHandlers("menu:open"))
    return true;
  bool open = true;
  const std::string n(name);
  host.filter("menu:open",[&](JSContext* ctx) {
    JSValue o = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx,o,"name",JS_NewString(ctx,n.c_str()));
    JS_SetPropertyStr(ctx,o,"open",JS_NewBool(ctx,open));
    return o;
    },
    [&](JSContext* ctx, JSValueConst o) {
      JSValue v = JS_GetPropertyStr(ctx,o,"open");
      if(JS_IsBool(v))
        open = JS_ToBool(ctx,v)!=0;
      JS_FreeValue(ctx,v);
      });
  return open;
  }

void game::menuCategories(std::vector<MenuCategory>& list) {
  auto& host = ModHost::inst();
  if(!host.hasHandlers("menu:categories"))
    return;
  host.filter("menu:categories",[&](JSContext* ctx) {
    JSValue arr = JS_NewArray(ctx);
    for(size_t i=0; i<list.size(); ++i) {
      JSValue c = JS_NewObject(ctx);
      JS_SetPropertyStr(ctx,c,"name",  JS_NewString(ctx,list[i].name.c_str()));
      JS_SetPropertyStr(ctx,c,"label", JS_NewString(ctx,gameToUtf8(list[i].label).c_str()));
      JS_SetPropertyStr(ctx,c,"hidden",JS_NewBool(ctx,list[i].hidden));
      JS_SetPropertyUint32(ctx,arr,uint32_t(i),c);
      }
    JSValue o = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx,o,"categories",arr);
    return o;
    },
    [&](JSContext* ctx, JSValueConst o) {
      JSValue arr = JS_GetPropertyStr(ctx,o,"categories");
      if(JS_IsArray(arr))
        for(size_t i=0; i<list.size(); ++i) {
          JSValue c = JS_GetPropertyUint32(ctx,arr,uint32_t(i));
          if(JS_IsObject(c))
            js::getBool(ctx,c,"hidden",list[i].hidden);
          JS_FreeValue(ctx,c);
          }
      JS_FreeValue(ctx,arr);
      });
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

/// the weapon of a hit for the mods: {instance, condAtr, condValue, ownerGuild, flags, crossbow} or null
static JSValue weaponOf(JSContext* ctx, Npc& owner, const Item* it) {
  if(it==nullptr)
    return JS_NULL;
  auto&   h   = it->handle();
  JSValue atr = JS_NewArray(ctx), val = JS_NewArray(ctx);
  for(uint32_t i=0; i<3; ++i) {
    JS_SetPropertyUint32(ctx,atr,i,JS_NewInt32(ctx,h.cond_atr[i]));
    JS_SetPropertyUint32(ctx,val,i,JS_NewInt32(ctx,h.cond_value[i]));
    }
  JSValue w = JS_NewObject(ctx);
  JS_SetPropertyStr(ctx,w,"instance",  JS_NewString(ctx,game::instanceName(owner.world(),it->clsId()).c_str()));
  JS_SetPropertyStr(ctx,w,"condAtr",   atr);
  JS_SetPropertyStr(ctx,w,"condValue", val);
  JS_SetPropertyStr(ctx,w,"ownerGuild",JS_NewInt32(ctx,h.owner_guild));
  JS_SetPropertyStr(ctx,w,"flags",     JS_NewInt32(ctx,int32_t(h.flags)));
  JS_SetPropertyStr(ctx,w,"crossbow",  JS_NewBool(ctx,it->isCrossbow()));
  return w;
  }

/// the event combat:attributes, of a blow (a victim) or of a shot (no victim yet, `ranged`)
static int32_t attributesOf(Npc& attacker, Npc* victim, const Item* weapon, int32_t damageType, int32_t bonus) {
  auto& host = ModHost::inst();
  if(!host.hasHandlers("combat:attributes"))
    return bonus;

  host.filter("combat:attributes",[&](JSContext* ctx) {
    JSValue o = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx,o,"attacker",  game::wrapNpc(ctx,attacker));
    JS_SetPropertyStr(ctx,o,"victim",    victim==nullptr ? JS_NULL : game::wrapNpc(ctx,*victim));
    JS_SetPropertyStr(ctx,o,"type",      JS_NewInt32(ctx,damageType));
    JS_SetPropertyStr(ctx,o,"strength",  JS_NewInt32(ctx,attacker.attribute(ATR_STRENGTH)));
    JS_SetPropertyStr(ctx,o,"dexterity", JS_NewInt32(ctx,attacker.attribute(ATR_DEXTERITY)));
    JS_SetPropertyStr(ctx,o,"weaponMode",JS_NewInt32(ctx,int32_t(attacker.weaponState())));
    JS_SetPropertyStr(ctx,o,"ranged",    JS_NewBool(ctx,victim==nullptr));
    JS_SetPropertyStr(ctx,o,"bonus",     JS_NewInt32(ctx,bonus));
    JS_SetPropertyStr(ctx,o,"weapon",    weaponOf(ctx,attacker,weapon));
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

int32_t game::attributeBonus(Npc& attacker, Npc& victim, int32_t damageType, int32_t bonus) {
  return attributesOf(attacker,&victim,attacker.inventory().activeWeapon(),damageType,bonus);
  }

int32_t game::rangedAttributeBonus(Npc& attacker, int32_t damageType, int32_t bonus) {
  return attributesOf(attacker,nullptr,attacker.currentRangedWeapon(),damageType,bonus);
  }
