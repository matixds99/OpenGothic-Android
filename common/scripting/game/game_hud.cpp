#include "scripting/gameapi.h"

#include <algorithm>
#include <cctype>
#include <cmath>
#include <map>

#include "game/constants.h"
#include "game/inventory.h"
#include "game/modsave.h"
#include "gothic.h"
#include "scripting/modjs.h"
#include "scripting/modutil.h"
#include "world/focus.h"
#include "world/objects/interactive.h"
#include "world/objects/item.h"
#include "world/objects/npc.h"
#include "world/world.h"

using namespace Scripting;

namespace {

// ITEM_DROPPED of the scripts
constexpr int32_t ItemDropped = 1<<10;

std::string upper(std::string_view s) {
  std::string r(s);
  for(auto& c:r)
    c = char(std::toupper(static_cast<unsigned char>(c)));
  return r;
  }

std::string text(JSContext* ctx, JSValueConst obj, const char* key) {
  JSValue     v = JS_GetPropertyStr(ctx,obj,key);
  std::string s = JS_IsString(v) ? js::str(ctx,v) : std::string();
  JS_FreeValue(ctx,v);
  return s;
  }

/// a text in the code page of the game, only when it is there
void given(JSContext* ctx, JSValueConst obj, const char* key, std::string& out) {
  JSValue v = JS_GetPropertyStr(ctx,obj,key);
  if(JS_IsString(v))
    out = utf8ToGame(js::str(ctx,v));
  JS_FreeValue(ctx,v);
  }

float real(JSContext* ctx, JSValueConst obj, const char* key, float def) {
  JSValue v = JS_GetPropertyStr(ctx,obj,key);
  double  d = double(def);
  if(JS_IsNumber(v))
    JS_ToFloat64(ctx,&d,v);
  JS_FreeValue(ctx,v);
  return std::isfinite(d) ? float(d) : def;
  }

void put(JSContext* ctx, JSValueConst o, const char* key, double v)             { JS_SetPropertyStr(ctx,o,key,JS_NewFloat64(ctx,v)); }
void put(JSContext* ctx, JSValueConst o, const char* key, bool v)               { JS_SetPropertyStr(ctx,o,key,JS_NewBool(ctx,v)); }
void put(JSContext* ctx, JSValueConst o, const char* key, const std::string& v) { JS_SetPropertyStr(ctx,o,key,JS_NewString(ctx,v.c_str())); }

std::map<size_t,game::HudIcon>& labels() {
  static std::map<size_t,game::HudIcon> l;
  return l;
  }

/// name of the function that an item runs when it is used, "" without one
std::string stateFunction(World& world, const Item& it) {
  for(auto f:it.handle().on_state)
    if(f>0)
      return upper(game::instanceName(world,size_t(f)));
  return "";
  }

/// hud.configure({barValues, barNames, focusBar, focusValues, hideBars, recovery, usedAmmo, largeItem, labels, labelScale, labelBehind, keepLock,
/// wideDialog, logColors, quickSave, saveText, loadText, active}): switches the changes of this mod on. The first mod counts.
JSValue configure(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto& h = js::mod(ctx).hud;
  h.active = true;
  game::clearLabels();
  if(argc<1 || !JS_IsObject(argv[0]))
    return JS_UNDEFINED;
  JSValueConst o = argv[0];
  js::getBool(ctx,o,"active",     h.active);
  js::getInt (ctx,o,"barValues",  h.barValues);
  js::getBool(ctx,o,"focusBar",   h.focusBar);
  js::getInt (ctx,o,"focusValues",h.focusValues);
  js::getBool(ctx,o,"hideBars",   h.hideBars);
  js::getBool(ctx,o,"recovery",   h.recovery);
  js::getBool(ctx,o,"usedAmmo",   h.usedAmmo);
  js::getBool(ctx,o,"largeItem",  h.largeItem);
  js::getBool(ctx,o,"labels",     h.labels);
  js::getBool(ctx,o,"labelBehind",h.labelBehind);
  js::getBool(ctx,o,"keepLock",   h.keepLock);
  js::getBool(ctx,o,"wideDialog", h.wideDialog);
  js::getBool(ctx,o,"logColors",  h.logColors);
  js::getInt (ctx,o,"quickSave",  h.quickSave);
  h.barValues  = std::clamp(h.barValues,0,3);
  h.focusValues= std::clamp(h.focusValues,-1,3);
  h.quickSave  = std::clamp(h.quickSave,0,2);
  h.labelScale = std::clamp(real(ctx,o,"labelScale",h.labelScale),0.2f,4.f);
  // what is not given stays as it was
  given(ctx,o,"saveText",h.saveText);
  given(ctx,o,"loadText",h.loadText);
  JSValue names = JS_GetPropertyStr(ctx,o,"barNames");
  if(JS_IsArray(names)) {
    for(uint32_t i=0; i<3; ++i) {
      JSValue n = JS_GetPropertyUint32(ctx,names,i);
      h.barNames[i] = JS_IsString(n) ? utf8ToGame(js::str(ctx,n)) : std::string();
      JS_FreeValue(ctx,n);
      }
    }
  JS_FreeValue(ctx,names);
  return JS_UNDEFINED;
  }

/// hud.refreshLabels(): the labels of the items are asked again
JSValue refreshLabels(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  (void)ctx;
  game::clearLabels();
  return JS_UNDEFINED;
  }

// --- savegame
JSValue saveGet(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  std::string v;
  if(argc>0 && ModSave::inst().get(js::mod(ctx).manifest.id,js::str(ctx,argv[0]),v)) {
    JSValue r = JS_ParseJSON(ctx,v.c_str(),v.size(),"savegame");
    if(!JS_IsException(r))
      return r;
    JS_FreeValue(ctx,JS_GetException(ctx));
    }
  return argc>1 ? JS_DupValue(ctx,argv[1]) : JS_UNDEFINED;
  }

JSValue saveSet(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  if(argc<1)
    return JS_FALSE;
  const auto key = js::str(ctx,argv[0]);
  if(argc<2 || JS_IsUndefined(argv[1])) {
    ModSave::inst().erase(js::mod(ctx).manifest.id,key);
    return JS_TRUE;
    }
  JSValue json = JS_JSONStringify(ctx,argv[1],JS_UNDEFINED,JS_UNDEFINED);
  if(JS_IsException(json))
    return json;
  const bool ok = JS_IsString(json) && ModSave::inst().set(js::mod(ctx).manifest.id,key,js::str(ctx,json));
  JS_FreeValue(ctx,json);
  return JS_NewBool(ctx,ok);
  }

JSValue saveAge(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  return JS_NewFloat64(ctx,double(ModSave::inst().age()));
  }

/// savegame.game(): {number, loaded}, the number is another one in every game that is begun or loaded
JSValue saveGame(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  JSValue o = JS_NewObject(ctx);
  JS_SetPropertyStr(ctx,o,"number",JS_NewInt32(ctx,int32_t(ModSave::inst().game())));
  JS_SetPropertyStr(ctx,o,"loaded",JS_NewBool(ctx,ModSave::inst().isLoaded()));
  return o;
  }

/// savegame.quickLoad(): the newest quick save, after this frame
JSValue quickLoad(JSContext*, JSValueConst, int, JSValueConst*) {
  ModHost::inst().quickLoadAsked = true;
  return JS_UNDEFINED;
  }

// --- the focus
/// somebody who minds a theft sees the player now (or watches him in his room), as in the scripts of the perception
bool isWatched(World& world, Npc& pl, const Item& item) {
  auto&       sc      = world.script();
  const bool  g2      = Gothic::inst().version().game==2;
  const auto* dist    = sc.findSymbol("PERC_DIST_ACTIVE_MAX");
  const auto* height  = sc.findSymbol("PERC_DIST_INDOOR_HEIGHT");
  const float range   = dist!=nullptr && dist->type()==zenkit::DaedalusDataType::INT ? float(dist->get_int()) : 2000.f;
  const float maxH    = height!=nullptr && height->type()==zenkit::DaedalusDataType::INT ? float(height->get_int()) : 250.f;
  const bool  indoor  = world.isOwnedRoom(pl.position());
  const auto* friendT = sc.findSymbol("NPCTYPE_FRIEND");
  const int   friendly = friendT!=nullptr && friendT->type()==zenkit::DaedalusDataType::INT ? friendT->get_int() : -1;
  const bool  owned   = item.handle().owner!=0 || item.handle().owner_guild!=0;
  if(!g2 && !owned)
    return false;

  bool seen = false;
  world.detectNpc(pl.position(),range,[&](Npc& n) {
    if(seen || &n==&pl || n.isDown() || !n.hasPerc(PERC_ASSESSTHEFT))
      return;
    const float d = (n.position()-pl.position()).length();
    if(d>float(sc.percRanges().at(PERC_ASSESSTHEFT,n.handle().senses_range)))
      return;
    if(g2 && indoor && std::abs(n.position().y-pl.position().y)>maxH)
      return;
    if(sc.guildAttitude(n,pl)==ATT_FRIENDLY || sc.personAttitude(n,pl)==ATT_FRIENDLY || int(n.handle().type)==friendly)
      return;
    seen = n.canSeeNpc(pl,false);
    });
  return seen;
  }

void describeLock(JSContext* ctx, JSValueConst o, World& world, Npc& pl, Interactive& i) {
  JSValue l = JS_NewObject(ctx);
  const auto key = std::string(i.keyName());
  const auto id  = key.empty() ? size_t(-1) : game::findInstance(world,key);
  put(ctx,l,"locked",   i.isLocked());
  put(ctx,l,"key",      !key.empty());
  put(ctx,l,"hasKey",   id!=size_t(-1) && pl.inventory().itemCount(id)>0);
  put(ctx,l,"pick",     !i.pickLockCode().empty());
  put(ctx,l,"container",i.isContainer());
  put(ctx,l,"empty",    i.isContainer() && i.inventory().isEmpty());
  JS_SetPropertyStr(ctx,o,"lock",l);
  }

void describeItem(JSContext* ctx, JSValueConst o, World& world, Npc& pl, Item& it) {
  // the characters around are not asked in every frame
  static const Item* last = nullptr;
  static uint64_t    when = 0;
  static bool        watched = false;
  const uint64_t     now = steadyMs();
  auto& h = it.handle();
  const int32_t room = world.roomGuild(it.position());
  const bool    foreign = room>int32_t(GIL_NONE) && world.script().guildAttitude(room,pl)!=ATT_FRIENDLY;
  if(last!=&it || now-when>250) {
    last    = &it;
    when    = now;
    watched = isWatched(world,pl,it);
    }
  JSValue v = JS_NewObject(ctx);
  put(ctx,v,"dropped",(uint32_t(it.itemFlag())&uint32_t(ItemDropped))!=0);
  put(ctx,v,"mine",   (h.owner!=0 && size_t(h.owner)==pl.instanceSymbol()) || (h.owner_guild!=0 && uint32_t(h.owner_guild)==pl.guild()));
  put(ctx,v,"foreignRoom",foreign);
  put(ctx,v,"watched",watched);
  put(ctx,v,"name",       gameToUtf8(it.displayName()));
  put(ctx,v,"description",gameToUtf8(it.description()));
  put(ctx,v,"count",      double(it.count()));
  put(ctx,v,"category",   double(uint32_t(it.mainFlag())));
  JS_SetPropertyStr(ctx,o,"item",v);
  }

game::HudIcon icon(JSContext* ctx, JSValueConst o) {
  game::HudIcon r;
  r.image = text(ctx,o,"image");
  r.text  = utf8ToGame(text(ctx,o,"text"));
  r.color = 0xFFFFFF;
  js::getColor(ctx,o,"color",r.color);
  return r;
  }

void icons(JSContext* ctx, JSValueConst o, const char* key, std::vector<game::HudIcon>& out) {
  out.clear();
  JSValue arr = JS_GetPropertyStr(ctx,o,key);
  int64_t n   = 0;
  if(JS_IsArray(arr) && JS_GetLength(ctx,arr,&n)==0) {
    for(int64_t i=0; i<std::min<int64_t>(n,16); ++i) {
      JSValue e = JS_GetPropertyInt64(ctx,arr,i);
      if(JS_IsObject(e))
        out.push_back(icon(ctx,e));
      JS_FreeValue(ctx,e);
      }
    }
  JS_FreeValue(ctx,arr);
  }

}

void game::clearLabels() {
  labels().clear();
  }

bool game::focusStyle(const Focus& focus, FocusStyle& out) {
  auto& host = ModHost::inst();
  if(!focus || !host.hasHandlers("hud:focus"))
    return false;
  auto* world = Gothic::inst().world();
  auto* pl    = Gothic::inst().player();
  if(world==nullptr || pl==nullptr)
    return false;

  host.filter("hud:focus",[&](JSContext* ctx) {
    JSValue o = JS_NewObject(ctx);
    if(focus.npc!=nullptr) {
      put(ctx,o,"kind",std::string("npc"));
      JS_SetPropertyStr(ctx,o,"npc",wrapNpc(ctx,*focus.npc));
      }
    else if(focus.item!=nullptr) {
      put(ctx,o,"kind",std::string("item"));
      describeItem(ctx,o,*world,*pl,*focus.item);
      }
    else if(focus.interactive!=nullptr) {
      auto& i = *focus.interactive;
      const bool lock = i.isContainer() || i.isDoor();
      put(ctx,o,"kind",std::string(lock ? "lock" : "mob"));
      if(lock)
        describeLock(ctx,o,*world,*pl,i);
      put(ctx,o,"scheme",upper(i.schemeName()));
      put(ctx,o,"useFunction",i.stateFunction().empty() ? std::string() : upper(i.stateFunction())+"_S1");
      }
    JS_SetPropertyStr(ctx,o,"color",out.hasColor ? JS_NewUint32(ctx,out.color) : JS_NULL);
    return o;
    },
    [&](JSContext* ctx, JSValueConst o) {
      uint32_t c = 0;
      if(js::getColor(ctx,o,"color",c)) {
        out.hasColor = true;
        out.color    = c;
        }
      out.name = utf8ToGame(text(ctx,o,"name"));
      icons(ctx,o,"nameIcons",out.nameIcons);
      icons(ctx,o,"barIcons", out.barIcons);
      out.barPart = std::clamp(real(ctx,o,"barPart",0.f),0.f,1.f);
      });
  return true;
  }

const game::HudIcon* game::itemLabel(const Item& it) {
  auto& host = ModHost::inst();
  if(!host.hudOptions().labels || !host.hasHandlers("hud:label"))
    return nullptr;
  auto* world = Gothic::inst().world();
  if(world==nullptr)
    return nullptr;
  auto l = labels().find(it.clsId());
  if(l==labels().end()) {
    HudIcon ret;
    host.filter("hud:label",[&](JSContext* ctx) {
      auto&   h = it.handle();
      JSValue o = JS_NewObject(ctx);
      // the condition with the highest value
      int32_t atr = -1, max = 0;
      for(size_t i=0; i<zenkit::IItem::condition_count; ++i)
        if(h.cond_value[i]>max) {
          max = h.cond_value[i];
          atr = h.cond_atr[i];
          }
      put(ctx,o,"instance",   upper(instanceName(*world,it.clsId())));
      put(ctx,o,"category",   double(uint32_t(it.mainFlag())));
      put(ctx,o,"flags",      double(uint32_t(it.itemFlag())));
      put(ctx,o,"damageType", double(h.damage_type));
      put(ctx,o,"condition",  double(atr));
      put(ctx,o,"magicCircle",double(h.mag_circle));
      put(ctx,o,"wear",       double(h.wear));
      put(ctx,o,"material",   double(h.material));
      put(ctx,o,"hp",         double(h.hp));
      put(ctx,o,"gold",       it.isGold());
      put(ctx,o,"useFunction",stateFunction(*world,it));
      return o;
      },
      [&](JSContext* ctx, JSValueConst o) { ret = icon(ctx,o); });
    l = labels().emplace(it.clsId(),std::move(ret)).first;
    }
  return l->second.image.empty() ? nullptr : &l->second;
  }

void game::onDamage(Npc& attacker, Npc& victim, int32_t value, int32_t damageType, bool critical) {
  auto& host = ModHost::inst();
  if(!host.hasHandlers("combat:damage"))
    return;
  const auto b = victim.bounds();
  const auto p = victim.position();
  host.emit("combat:damage",[&](JSContext* ctx) {
    JSValue o = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx,o,"attacker",wrapNpc(ctx,attacker));
    JS_SetPropertyStr(ctx,o,"victim",  wrapNpc(ctx,victim));
    put(ctx,o,"value",   double(value));
    put(ctx,o,"type",    double(damageType));
    put(ctx,o,"critical",critical);
    put(ctx,o,"height",  double(std::max(0.f,b.bbox[1].y-b.bbox[0].y)));
    put(ctx,o,"x",       double(p.x));
    put(ctx,o,"y",       double(p.y));
    put(ctx,o,"z",       double(p.z));
    return o;
    });
  }

void game::onUseFunction(std::string_view name) {
  auto& host = ModHost::inst();
  if(name.empty() || !host.hasHandlers("player:use"))
    return;
  const auto fn = upper(name);
  host.emit("player:use",[&](JSContext* ctx) {
    JSValue o = JS_NewObject(ctx);
    put(ctx,o,"function",fn);
    return o;
    });
  }

/// hud: the bars, the names and the inventory of the game. savegame: what a mod keeps in the savegame
void game::installHud(JSContext* ctx) {
  JSValue global = JS_GetGlobalObject(ctx);
  JSValue hud    = JS_NewObject(ctx);
  js::fn(ctx,hud,"configure",    configure,    1);
  js::fn(ctx,hud,"refreshLabels",refreshLabels,0);
  JS_SetPropertyStr(ctx,global,"hud",hud);
  JSValue save = JS_NewObject(ctx);
  js::fn(ctx,save,"get",saveGet,2);
  js::fn(ctx,save,"set",saveSet,2);
  js::fn(ctx,save,"age",saveAge,0);
  js::fn(ctx,save,"game",saveGame,0);
  js::fn(ctx,save,"quickLoad",quickLoad,0);
  JS_SetPropertyStr(ctx,global,"savegame",save);
  JS_FreeValue(ctx,global);
  }
