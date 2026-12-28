#include "scripting/gameapi.h"

#include <algorithm>
#include <cctype>
#include <cmath>
#include <map>

#include "game/constants.h"
#include "game/inventory.h"
#include "game/modsave.h"
#include "game/savestore.h"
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

/// hud.configure({hideBars, largeItem, labels, labelScale, labelBehind, keepLock,
/// wideDialog, logColors, logNew, logChanged, active}): switches the changes of this mod on. The first mod counts.
JSValue configure(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto& h = js::mod(ctx).hud;
  h.active = true;
  game::clearLabels();
  if(argc<1 || !JS_IsObject(argv[0]))
    return JS_UNDEFINED;
  JSValueConst o = argv[0];
  js::getBool(ctx,o,"active",     h.active);
  js::getBool(ctx,o,"hideBars",   h.hideBars);
  js::getBool(ctx,o,"largeItem",  h.largeItem);
  js::getBool(ctx,o,"labels",     h.labels);
  js::getBool(ctx,o,"labelBehind",h.labelBehind);
  js::getBool(ctx,o,"keepLock",   h.keepLock);
  js::getBool(ctx,o,"wideDialog", h.wideDialog);
  js::getBool(ctx,o,"logColors",  h.logColors);
  js::getColor(ctx,o,"logNew",    h.logNew);
  js::getColor(ctx,o,"logChanged",h.logChanged);
  h.labelScale = std::clamp(real(ctx,o,"labelScale",h.labelScale),0.2f,4.f);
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
  auto& h = it.handle();
  const int32_t room = world.roomGuild(it.position());
  const bool    foreign = room>int32_t(GIL_NONE) && world.script().guildAttitude(room,pl)!=ATT_FRIENDLY;
  JSValue v = JS_NewObject(ctx);
  put(ctx,v,"dropped",(uint32_t(it.itemFlag())&uint32_t(ItemDropped))!=0);
  put(ctx,v,"mine",   (h.owner!=0 && size_t(h.owner)==pl.instanceSymbol()) || (h.owner_guild!=0 && uint32_t(h.owner_guild)==pl.guild()));
  put(ctx,v,"foreignRoom",foreign);
  put(ctx,v,"owned",  h.owner!=0 || h.owner_guild!=0);
  put(ctx,v,"ownedRoom",world.isOwnedRoom(pl.position()));   // of the player: he is in a room of somebody
  put(ctx,v,"x",      double(it.position().x));
  put(ctx,v,"y",      double(it.position().y));
  put(ctx,v,"z",      double(it.position().z));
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

void move(JSContext* ctx, JSValueConst o, const char* key, int& v, int side) {
  // a place that the mod did not touch stays as it was
  const float was = float(double(v)*8192.0/std::max(1,side)), now = real(ctx,o,key,was);
  if(now!=was)
    v = int(std::lround(std::clamp(now,-8192.f,16384.f)*float(side)/8192.f));
  }

}

JSValue game::wrapBar(JSContext* ctx, const HudBar& b) {
  const double sx = 8192.0/std::max(1,ModOverlay::inst().width()), sy = 8192.0/std::max(1,ModOverlay::inst().height());
  auto rect = [&](JSValue o, const Tempest::Rect& r) {
    put(ctx,o,"x",     r.x*sx);
    put(ctx,o,"y",     r.y*sy);
    put(ctx,o,"width", r.w*sx);
    put(ctx,o,"height",r.h*sy);
    return o;
    };
  JSValue o = rect(JS_NewObject(ctx),b.rect);
  put(ctx,o,"id",   b.id);
  put(ctx,o,"value",double(b.value));
  put(ctx,o,"max",  double(b.max));
  JS_SetPropertyStr(ctx,o,"inner",rect(JS_NewObject(ctx),b.inner));
  return o;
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
  const int sw = std::max(1,ModOverlay::inst().width()), sh = std::max(1,ModOverlay::inst().height());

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
    // where the name and the bar are, 0..8192 of the screen: a mod may put them elsewhere and draw around them
    JSValue at = JS_NewObject(ctx);
    put(ctx,at,"x",     double(out.at.x)*8192.0/sw);
    put(ctx,at,"y",     double(out.at.y)*8192.0/sh);
    put(ctx,at,"height",double(out.height)*8192.0/sh);
    JS_SetPropertyStr(ctx,o,"at",at);
    JS_SetPropertyStr(ctx,o,"bar",out.hasBar ? wrapBar(ctx,out.bar) : JS_NULL);
    put(ctx,o,"textScale",double(out.scale)/ModOverlay::inst().fontScale());
    put(ctx,o,"numbers",  out.numbers);
    JS_SetPropertyStr(ctx,o,"items",JS_NewArray(ctx));
    return o;
    },
    [&](JSContext* ctx, JSValueConst o) {
      uint32_t c = 0;
      if(js::getColor(ctx,o,"color",c)) {
        out.hasColor = true;
        out.color    = c;
        }
      if(const auto name = text(ctx,o,"name"); !name.empty())
        out.name = utf8ToGame(name);
      js::getBool(ctx,o,"numbers",out.numbers);
      out.barBack = text(ctx,o,"barBack");
      out.barFill = text(ctx,o,"barFill");
      JSValue at = JS_GetPropertyStr(ctx,o,"at"), bar = JS_GetPropertyStr(ctx,o,"bar"), items = JS_GetPropertyStr(ctx,o,"items");
      if(JS_IsObject(at)) {
        move(ctx,at,"x",out.at.x,sw);
        move(ctx,at,"y",out.at.y,sh);
        }
      if(out.hasBar && JS_IsObject(bar)) {
        move(ctx,bar,"x",out.bar.rect.x,sw);
        move(ctx,bar,"y",out.bar.rect.y,sh);
        }
      for(auto& i:overlayItems(ctx,items))
        out.items.push_back(std::move(i));
      JS_FreeValue(ctx,at);
      JS_FreeValue(ctx,bar);
      JS_FreeValue(ctx,items);
      });
  return true;
  }

bool game::quickSaving(size_t& slot, std::string& name, std::string& out) {
  auto& host = ModHost::inst();
  if(!host.hasHandlers("save:quick"))
    return false;
  host.filter("save:quick",[&](JSContext* ctx) {
    JSValue  o = JS_NewObject(ctx), saves = JS_NewArray(ctx);
    uint32_t n = 0;
    for(auto& e:SaveStore::list())
      if(e.quick>0) {
        JSValue s = JS_NewObject(ctx);
        put(ctx,s,"slot",double(e.quick));
        put(ctx,s,"name",gameToUtf8(e.hdr.name));
        JS_SetPropertyUint32(ctx,saves,n++,s);
        }
    put(ctx,o,"slot", double(slot));
    put(ctx,o,"slots",double(SaveStore::QuickSlots));
    put(ctx,o,"name", gameToUtf8(name));
    put(ctx,o,"text", gameToUtf8(out));
    JS_SetPropertyStr(ctx,o,"saves",saves);
    return o;
    },
    [&](JSContext* ctx, JSValueConst o) {
      const float s = real(ctx,o,"slot",float(slot));
      if(s>=1.f && s<=float(SaveStore::QuickSlots))
        slot = size_t(s);
      if(const auto t = text(ctx,o,"name"); !t.empty())
        name = utf8ToGame(t);
      out = utf8ToGame(text(ctx,o,"text"));
      });
  return true;
  }

std::string game::quickLoading(size_t slot, const std::string& name) {
  std::string ret;
  auto&       host = ModHost::inst();
  if(!host.hasHandlers("load:quick"))
    return ret;
  host.filter("load:quick",[&](JSContext* ctx) {
    JSValue o = JS_NewObject(ctx);
    put(ctx,o,"slot",double(slot));
    put(ctx,o,"name",gameToUtf8(name));
    put(ctx,o,"text",gameToUtf8(ret));
    return o;
    },
    [&](JSContext* ctx, JSValueConst o) { ret = utf8ToGame(text(ctx,o,"text")); });
  return ret;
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
      put(ctx,o,"nutrition",  double(h.nutrition));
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
