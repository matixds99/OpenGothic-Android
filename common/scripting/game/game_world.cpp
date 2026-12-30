#include "world/worldobjects.h"
#include "scripting/gameapi.h"

#include <algorithm>
#include <cctype>
#include <cmath>
#include <map>
#include <optional>

#include "game/gametime.h"
#include "graphics/exposure.h"
#include "graphics/renderdistance.h"
#include "gothic.h"
#include "scripting/modjs.h"
#include "scripting/modutil.h"
#include "world/objects/interactive.h"
#include "world/objects/item.h"
#include "world/objects/npc.h"
#include "physics/dynamicworld.h"
#include "physics/physicvbo.h"
#include "world/triggers/movetrigger.h"
#include "world/triggers/abstracttrigger.h"
#include "world/waypoint.h"
#include "world/world.h"

using namespace Scripting;

namespace {

JSValue name(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  auto* world = Gothic::inst().world();
  return JS_NewString(ctx,world==nullptr ? "" : std::string(world->name()).c_str());
  }

/// world.entering(): the name of the world that is set up just now, while its scripts of the enter call the mod: name() is "" until it is
/// ready, but vob, waypoint, insert and remove work in it already. Otherwise the same as name()
JSValue entering(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  auto* world = game::world();
  return JS_NewString(ctx,world==nullptr ? "" : std::string(world->name()).c_str());
  }

/// world.symbol(name): {index, value, text} of a symbol of the scripts of the game, value is a number or null, text is the one of a string or null
JSValue symbol(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto* world = game::world();
  if(world==nullptr || argc<1)
    return JS_NULL;
  const auto name = js::str(ctx,argv[0]);
  auto*      s    = name.empty() ? nullptr : world->script().findSymbol(name);
  if(s==nullptr)
    return JS_NULL;
  // an array: the place in it, the first one without `at`
  int32_t at = 0;
  if(argc>1 && JS_IsNumber(argv[1]))
    JS_ToInt32(ctx,&at,argv[1]);
  const bool inside = at>=0 && uint32_t(at)<s->count();
  JSValue o = JS_NewObject(ctx);
  JS_SetPropertyStr(ctx,o,"index",JS_NewUint32(ctx,uint32_t(s->index())));
  JS_SetPropertyStr(ctx,o,"value",s->type()==zenkit::DaedalusDataType::INT && !s->is_member() && inside ? JS_NewInt32(ctx,s->get_int(uint16_t(at))) : JS_NULL);
  JS_SetPropertyStr(ctx,o,"text", s->type()==zenkit::DaedalusDataType::STRING && !s->is_member() && s->count()>0 ? JS_NewString(ctx,gameToUtf8(s->get_string()).c_str()) : JS_NULL);
  return o;
  }

/// world.isPaused(): nothing moves in the world now (a menu, the inventory of the touch interface)
JSValue isPaused(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  return JS_NewBool(ctx,Gothic::inst().isPause());
  }

/// world.time(): {day, hour, minute}
JSValue time(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  auto* world = Gothic::inst().world();
  if(world==nullptr)
    return JS_NULL;
  const auto t = world->time();
  JSValue o = JS_NewObject(ctx);
  JS_SetPropertyStr(ctx,o,"day",   JS_NewInt64(ctx,int64_t(t.day())));
  JS_SetPropertyStr(ctx,o,"hour",  JS_NewInt32(ctx,int32_t(t.hour())));
  JS_SetPropertyStr(ctx,o,"minute",JS_NewInt32(ctx,int32_t(t.minute())));
  return o;
  }

JSValue setTime(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto* world = Gothic::inst().world();
  if(world==nullptr || argc<2)
    return JS_UNDEFINED;
  int32_t h = 0, m = 0;
  JS_ToInt32(ctx,&h,argv[0]);
  JS_ToInt32(ctx,&m,argv[1]);
  world->setDayTime(h,m);
  return JS_UNDEFINED;
  }

/// world.changeLevel("ARCHOLOS_SEWERS.ZEN", "WAYPOINT"): the player goes to another world (as a trigger of a change of the level)
JSValue changeLevel(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto* world = Gothic::inst().world();
  if(world==nullptr || argc<1)
    return JS_FALSE;
  const auto name  = js::str(ctx,argv[0]);
  const auto point = argc>1 ? js::str(ctx,argv[1]) : std::string();
  if(name.empty())
    return JS_FALSE;
  world->triggerChangeWorld(name,point);
  return JS_TRUE;
  }

/// world.waypoint("OC2"): {x, y, z} or null
JSValue waypoint(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto* world = game::world();
  if(world==nullptr || argc<1)
    return JS_NULL;
  auto* wp = world->findPoint(js::str(ctx,argv[0]),false);
  if(wp==nullptr)
    return JS_NULL;

  const auto pos = wp->position();
  JSValue o = JS_NewObject(ctx);
  JS_SetPropertyStr(ctx,o,"x",JS_NewFloat64(ctx,double(pos.x)));
  JS_SetPropertyStr(ctx,o,"y",JS_NewFloat64(ctx,double(pos.y)));
  JS_SetPropertyStr(ctx,o,"z",JS_NewFloat64(ctx,double(pos.z)));
  return o;
  }

float number(JSContext* ctx, JSValueConst o, const char* key) {
  double  ret = 0;
  JSValue v   = JS_GetPropertyStr(ctx,o,key);
  JS_ToFloat64(ctx,&ret,v);
  JS_FreeValue(ctx,v);
  return std::isfinite(ret) ? float(ret) : 0.f;
  }

std::optional<std::string> word(JSContext* ctx, JSValueConst o, const char* key) {
  std::optional<std::string> ret;
  JSValue                    v = JS_GetPropertyStr(ctx,o,key);
  if(JS_IsString(v))
    ret = utf8ToGame(js::str(ctx,v));
  JS_FreeValue(ctx,v);
  return ret;
  }

/// the door that is the nearest one to the place, not further away than `radius`
Interactive* doorNear(World& world, const Tempest::Vec3& at, float radius) {
  Interactive* ret  = nullptr;
  float        dist = radius*radius;
  for(uint32_t i=0; auto* m = world.mobsiById(i); ++i) {
    const float d = (m->position()-at).quadLength();
    if(m->isDoor() && d<=dist) {
      ret  = m;
      dist = d;
      }
    }
  return ret;
  }

/// {trigger: number}
std::optional<uint32_t> triggerOf(JSContext* ctx, JSValueConst o) {
  if(!JS_IsObject(o))
    return std::nullopt;
  uint32_t   id = 0;
  JSValue    v  = JS_GetPropertyStr(ctx,o,"trigger");
  const bool ok = JS_IsNumber(v) && JS_ToUint32(ctx,&id,v)==0;
  JS_FreeValue(ctx,v);
  return ok ? std::optional<uint32_t>(id) : std::nullopt;
  }

/// riders: [character, ...], the ones that go with a mover
std::optional<std::vector<uint32_t>> ridersOf(JSContext* ctx, JSValueConst o) {
  std::optional<std::vector<uint32_t>> ret;
  JSValue list = JS_GetPropertyStr(ctx,o,"riders");
  if(JS_IsArray(list)) {
    ret.emplace();
    const auto size = uint32_t(number(ctx,list,"length"));
    for(uint32_t i=0; i<size && i<64; ++i) {
      JSValue n = JS_GetPropertyUint32(ctx,list,i);
      if(JS_IsObject(n))
        if(auto* npc = game::resolveNpc(ctx,n))
          ret->push_back(npc->uid());
      JS_FreeValue(ctx,n);
      }
    }
  JS_FreeValue(ctx,list);
  return ret;
  }

/// world.insert(file): a part of the world from a ZEN of its own, its objects, items and points are there from now on and in the savegames
/// -> true, false: there is no such file or it is there already
JSValue insert(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto* world = game::world();
  if(world==nullptr || argc<1 || !JS_IsString(argv[0]))
    return JS_FALSE;
  return JS_NewBool(ctx,world->insertVobTree(utf8ToGame(js::str(ctx,argv[0]))));
  }

/// world.remove(name): takes such a part (its file) or the first object with this name away, with its children -> true, false: there is none
JSValue remove(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto* world = game::world();
  if(world==nullptr || argc<1 || !JS_IsString(argv[0]))
    return JS_FALSE;
  return JS_NewBool(ctx,world->removeVob(utf8ToGame(js::str(ctx,argv[0]))));
  }

/// world.collision([begin of a name, ...]): the materials that the mod switches, for the meshes that are loaded from now on
/// world.collision(material, on): a switched material stops the characters or not -> how many meshes have it
JSValue collision(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  if(argc>0 && JS_IsArray(argv[0])) {
    std::vector<std::string> list;
    const auto size = uint32_t(number(ctx,argv[0],"length"));
    for(uint32_t i=0; i<size && i<64; ++i) {
      JSValue s = JS_GetPropertyUint32(ctx,argv[0],i);
      if(JS_IsString(s))
        list.push_back(utf8ToGame(js::str(ctx,s)));
      JS_FreeValue(ctx,s);
      }
    PhysicVbo::setSwitched(std::move(list));
    return JS_NewInt32(ctx,0);
    }
  if(argc<2 || !JS_IsString(argv[0]))
    return JS_NewInt32(ctx,0);
  return JS_NewInt32(ctx,int32_t(PhysicVbo::setCollision(utf8ToGame(js::str(ctx,argv[0])),JS_ToBool(ctx,argv[1])>0)));
  }

/// world.vob(who[, changes]): an object of the world, null without one. `who`: its name (all the ones that have it are changed, the first one is
/// told), a character (what he uses now), {trigger} (the number of a trigger) or {x, y, z, radius} (the nearest door). changes: {shown, locked, key,
/// name, enabled, riders, empty}
JSValue vob(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto* world = game::world();
  if(world==nullptr || argc<1)
    return JS_NULL;
  std::vector<Vob*> all;
  if(JS_IsString(argv[0]))
    all = world->vobsByName(utf8ToGame(js::str(ctx,argv[0]))); else
  if(auto* npc = game::resolveNpc(ctx,argv[0]))
    all.push_back(npc->interactive()); else
  if(const auto id = triggerOf(ctx,argv[0]))
    all.push_back(world->triggerById(*id)); else
  if(JS_IsObject(argv[0])) {
    const Tempest::Vec3 at = {number(ctx,argv[0],"x"),number(ctx,argv[0],"y"),number(ctx,argv[0],"z")};
    all.push_back(doorNear(*world,at,number(ctx,argv[0],"radius")));
    }
  std::erase(all,nullptr);
  if(all.empty())
    return JS_NULL;

  if(argc>1 && JS_IsObject(argv[1])) {
    bool        shown = false, locked = false, enabled = false, empty = false;
    js::getBool(ctx,argv[1],"empty",empty);
    const bool  hasShown  = js::getBool(ctx,argv[1],"shown",shown), hasLocked = js::getBool(ctx,argv[1],"locked",locked),
                hasEnable = js::getBool(ctx,argv[1],"enabled",enabled);
    const auto  key = word(ctx,argv[1],"key"), name = word(ctx,argv[1],"name");
    const auto  play = word(ctx,argv[1],"play"), stop = word(ctx,argv[1],"stop");
    JSValue     at   = JS_GetPropertyStr(ctx,argv[1],"at");
    if(auto* t = dynamic_cast<MoveTrigger*>(all.front()))
      if(auto list = ridersOf(ctx,argv[1]))
        t->setRiders(std::move(*list));
    for(auto* v:all) {
      if(play.has_value())
        v->setVisualAnim(*play,true);
      if(stop.has_value())
        v->setVisualAnim(*stop,false);
      if(JS_IsObject(at)) {
        auto m = v->transform();
        m.set(3,0,number(ctx,at,"x"));
        m.set(3,1,number(ctx,at,"y"));
        m.set(3,2,number(ctx,at,"z"));
        v->setGlobalTransform(m);
        }
      if(hasShown)
        v->setShownTree(shown);
      if(auto* t = dynamic_cast<AbstractTrigger*>(v); t!=nullptr && hasEnable)
        t->setEnabled(enabled);
      auto* m = dynamic_cast<Interactive*>(v);
      if(m!=nullptr && name.has_value())
        m->setVobName(*name);
      if(m==nullptr || !(m->isContainer() || m->isDoor()))
        continue;
      if(hasLocked)
        m->setLocked(locked);
      if(empty && m->isContainer())
        m->inventory().clear(world->script(),*m,true);
      if(key.has_value())
        m->setKeyName(*key);
      }
    JS_FreeValue(ctx,at);
    }

  auto*      v   = all.front();
  auto*      m   = dynamic_cast<Interactive*>(v);
  auto*      t   = dynamic_cast<AbstractTrigger*>(v);
  const auto pos = v->position();
  JSValue    o   = JS_NewObject(ctx);
  auto       put = [ctx,o](const char* k, std::string_view s) { JS_SetPropertyStr(ctx,o,k,JS_NewString(ctx,gameToUtf8(s).c_str())); };
  put("kind",m!=nullptr ? "mob" : t!=nullptr ? "trigger" : "vob");
  JS_SetPropertyStr(ctx,o,"count",JS_NewInt32(ctx,int32_t(all.size())));
  JS_SetPropertyStr(ctx,o,"x",JS_NewFloat64(ctx,double(pos.x)));
  JS_SetPropertyStr(ctx,o,"y",JS_NewFloat64(ctx,double(pos.y)));
  JS_SetPropertyStr(ctx,o,"z",JS_NewFloat64(ctx,double(pos.z)));
  if(t!=nullptr) {
    JS_SetPropertyStr(ctx,o,"enabled",JS_NewBool(ctx,t->isEnabled()));
    // the box: [x, y, z of its middle, half of its width, height and depth]
    const auto  c = t->boxCenter(), h = t->boxHalf();
    const float v[6] = {c.x,c.y,c.z,h.x,h.y,h.z};
    JSValue     box = JS_NewArray(ctx);
    for(uint32_t i=0; i<6; ++i)
      JS_SetPropertyUint32(ctx,box,i,JS_NewFloat64(ctx,double(v[i])));
    JS_SetPropertyStr(ctx,o,"box",box);
    }
  if(auto* mv = dynamic_cast<MoveTrigger*>(v))
    JS_SetPropertyStr(ctx,o,"mover",JS_NewInt32(ctx,mv->moverState()));
  if(m!=nullptr) {
    put("name",m->tag());
    put("scheme",m->schemeName());
    put("function",m->stateFunction());
    put("key",m->keyName());
    JS_SetPropertyStr(ctx,o,"container",JS_NewBool(ctx,m->isContainer()));
    JS_SetPropertyStr(ctx,o,"door",     JS_NewBool(ctx,m->isDoor()));
    JS_SetPropertyStr(ctx,o,"locked",   JS_NewBool(ctx,m->isLocked()));
    }
  return o;
  }

/// world.locks([codes]): the combinations of the locks of all the chests of the world ("LRRL", "" without one), always in the same order; with a list
/// they are the ones of it
JSValue locks(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  JSValue arr   = JS_NewArray(ctx);
  auto*   world = game::world();
  if(world==nullptr)
    return arr;
  const bool change = argc>0 && JS_IsArray(argv[0]);
  uint32_t   n      = 0;
  for(uint32_t i=0; auto* mob=world->mobsiById(i); ++i) {
    if(!mob->isContainer())
      continue;
    if(change) {
      JSValue s = JS_GetPropertyUint32(ctx,argv[0],n);
      if(JS_IsString(s))
        mob->setPickLockCode(js::str(ctx,s));
      JS_FreeValue(ctx,s);
      }
    JS_SetPropertyUint32(ctx,arr,n++,JS_NewString(ctx,std::string(mob->pickLockCode()).c_str()));
    }
  return arr;
  }

/// world.rain(strength): how strong it rains (0..1), null: the weather of the day comes back -> is it raining
JSValue rain(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto* world = Gothic::inst().world();
  if(world==nullptr)
    return JS_FALSE;
  double strength = 0;
  if(argc>0 && JS_IsNull(argv[0]))
    world->orderRain(-1.f); else
  if(argc>0 && JS_IsNumber(argv[0]) && JS_ToFloat64(ctx,&strength,argv[0])==0 && std::isfinite(strength))
    world->orderRain(float(std::clamp(strength,0.0,1.0)));
  return JS_NewBool(ctx,world->isRaining());
  }

/// world.takeShots(): the arrows and bolts that were shot since the last call (the first call starts to watch):
/// [[item, x, y, z, vx, vy, vz, shooter], ...]
JSValue takeShots(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  JSValue arr   = JS_NewArray(ctx);
  auto*   world = Gothic::inst().world();
  if(world==nullptr)
    return arr;
  uint32_t n = 0;
  for(auto& s:world->takeShots()) {
    JSValue e = JS_NewArray(ctx);
    JS_SetPropertyUint32(ctx,e,0,JS_NewString(ctx,game::instanceName(*world,s.item).c_str()));
    const double v[6] = {double(s.pos.x),double(s.pos.y),double(s.pos.z),double(s.vel.x),double(s.vel.y),double(s.vel.z)};
    for(uint32_t i=0; i<6; ++i)
      JS_SetPropertyUint32(ctx,e,i+1,JS_NewFloat64(ctx,v[i]));
    JS_SetPropertyUint32(ctx,e,7,JS_NewUint32(ctx,s.origin));
    JS_SetPropertyUint32(ctx,arr,n++,e);
    }
  return arr;
  }

/// world.shoot(item, x, y, z, vx, vy, vz): an arrow or a bolt that flies, as it was shot in another game. It makes
/// no damage here: the one who has shot it takes care of that. Spells are not shot this way.
JSValue shoot(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto* world = Gothic::inst().world();
  if(world==nullptr || argc<7)
    return JS_FALSE;
  const auto cls = game::findInstance(*world,js::str(ctx,argv[0]));
  double v[6] = {};
  for(int i=0; i<6; ++i)
    if(JS_ToFloat64(ctx,&v[i],argv[i+1])<0)
      return JS_FALSE;
  if(cls==size_t(-1))
    return JS_FALSE;

  Item itm(*world,cls,Item::T_Inventory);
  const auto* b = world->shootRemote(itm,Tempest::Vec3(float(v[0]),float(v[1]),float(v[2])),
                                         Tempest::Vec3(float(v[3]),float(v[4]),float(v[5])));
  return JS_NewBool(ctx,b!=nullptr);
  }

/// world.setHiddenVisuals(["GRASS", "BUSH"]): the static objects (vegetation, stones, ...) whose visual has one of these
/// words in its name are not drawn, in this world and in the next ones. The case does not matter. An empty list shows
/// everything again. It ends when the mod stops: without such a mod the game is vanilla. Returns how many objects of
/// the world are hidden now.
JSValue setHiddenVisuals(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto& mod = js::mod(ctx);
  mod.hideVisuals.clear();
  if(argc>=1 && JS_IsArray(argv[0])) {
    JSValue len = JS_GetPropertyStr(ctx,argv[0],"length");
    uint32_t n = 0;
    JS_ToUint32(ctx,&n,len);
    JS_FreeValue(ctx,len);
    n = std::min<uint32_t>(n,512);
    for(uint32_t i=0; i<n; ++i) {
      JSValue v = JS_GetPropertyUint32(ctx,argv[0],i);
      std::string s = js::str(ctx,v);
      JS_FreeValue(ctx,v);
      if(!s.empty() && s.size()<=64)
        mod.hideVisuals.push_back(std::move(s));
      }
    }
  ModHost::inst().refreshVisualFilter();

  auto* world = Gothic::inst().world();
  if(world==nullptr)
    return JS_NewInt32(ctx,0);
  // the world changes at once, the game does not wait for the next frame
  world->applyVisualFilter();
  game::noteVisualFilter(world);
  int32_t hidden = 0;
  world->visitVisuals([&](std::string_view,bool h){ hidden += h ? 1 : 0; });
  return JS_NewInt32(ctx,hidden);
  }

/// world.setFarTicks(range, step): the characters farther than `range` cm from the player go on every `step` ms, with all the time
/// that has gone by, a part of them in every frame (the partner of a talk and the targets always in every frame). 0, 0: every frame
JSValue setFarTicks(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  double range = 0, step = 0;
  if(argc>=2) {
    JS_ToFloat64(ctx,&range,argv[0]);
    JS_ToFloat64(ctx,&step,argv[1]);
    }
  WorldObjects::farRange = float(std::clamp(range,0.0,100000.0));
  WorldObjects::farStep  = uint64_t(std::clamp(step,0.0,2000.0));
  return JS_UNDEFINED;
  }

/// world.setDrawDistance(part, characters): the world is drawn to `part` (0.1 to 1) of the distance of the settings of the game, the characters
/// to `characters` cm from the camera (0: as far as the world; a fight always). 1, 0: as without mods
JSValue setDrawDistance(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  double part = 1, npcs = 0;
  if(argc>=1)
    JS_ToFloat64(ctx,&part,argv[0]);
  if(argc>=2)
    JS_ToFloat64(ctx,&npcs,argv[1]);
  RenderDistance::part        = std::isfinite(part) ? float(std::clamp(part,0.1,1.0)) : 1.f;
  WorldObjects::npcDrawRange  = npcs>0 ? float(std::clamp(npcs,500.0,100000.0)) : 0.f;
  return JS_UNDEFINED;
  }

/// world.setBrightness(scale): the light of the whole picture of the world is multiplied by it (0.25 to 8), 1: as without mods
JSValue setBrightness(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  double scale = 1;
  if(argc>=1)
    JS_ToFloat64(ctx,&scale,argv[0]);
  Exposure::scale = std::isfinite(scale) ? float(std::clamp(scale,0.25,8.0)) : 1.f;
  return JS_UNDEFINED;
  }

/// world.setLoopTime(ms): the loop of the state (ZS_..._Loop) of a character near the player runs so often while the character has nothing
/// else to do, the original engine runs it in every frame. 0: as without mods (at the time of its perceptions, a second and more).
/// Returns the time that is used now; an APK that returns nothing keeps a new state (a talk) waiting behind the quick loops
JSValue setLoopTime(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  double ms = 0;
  if(argc>=1)
    JS_ToFloat64(ctx,&ms,argv[0]);
  WorldObjects::loopStep = ms>0 ? uint64_t(std::clamp(ms,1.0,5000.0)) : 0;
  return JS_NewInt32(ctx,int32_t(WorldObjects::loopStep));
  }

/// world.visuals(filter, max): the visuals of the static objects of this world, to find the words for setHiddenVisuals:
/// [[name, count, hidden], ...], the most frequent first. `filter` is a part of the name.
JSValue visuals(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  JSValue arr   = JS_NewArray(ctx);
  auto*   world = Gothic::inst().world();
  if(world==nullptr)
    return arr;
  std::string filter = argc>=1 && !JS_IsUndefined(argv[0]) && !JS_IsNull(argv[0]) ? js::str(ctx,argv[0]) : std::string();
  int32_t     max    = 200;
  if(argc>=2)
    JS_ToInt32(ctx,&max,argv[1]);
  max = std::clamp(max,1,2000);
  for(auto& c:filter)
    c = char(std::toupper(static_cast<unsigned char>(c)));

  std::map<std::string,std::pair<uint32_t,uint32_t>> all;
  world->visitVisuals([&](std::string_view vis, bool hidden){
    std::string up(vis);
    for(auto& c:up)
      c = char(std::toupper(static_cast<unsigned char>(c)));
    if(!filter.empty() && up.find(filter)==std::string::npos)
      return;
    auto& e = all[up];
    e.first++;
    e.second += hidden ? 1 : 0;
    });

  std::vector<std::pair<std::string,std::pair<uint32_t,uint32_t>>> sorted(all.begin(),all.end());
  std::stable_sort(sorted.begin(),sorted.end(),[](const auto& a, const auto& b){ return a.second.first>b.second.first; });
  uint32_t n = 0;
  for(auto& e:sorted) {
    if(int32_t(n)>=max)
      break;
    JSValue row = JS_NewArray(ctx);
    JS_SetPropertyUint32(ctx,row,0,JS_NewString(ctx,e.first.c_str()));
    JS_SetPropertyUint32(ctx,row,1,JS_NewUint32(ctx,e.second.first));
    JS_SetPropertyUint32(ctx,row,2,JS_NewBool(ctx,e.second.second>0));
    JS_SetPropertyUint32(ctx,arr,n++,row);
    }
  return arr;
  }

/// world.ray(x, y, z, x, y, z): what is first between two places, the mesh of the world or a thing: {x, y, z, nx, ny, nz, object}, or null.
/// object: it is a thing (a mover, a mob, a model) and not the mesh of the world
JSValue ray(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto*  world = Gothic::inst().world();
  double v[6]  = {};
  if(world==nullptr || argc<6)
    return JS_NULL;
  for(int i=0; i<6; ++i)
    if(JS_ToFloat64(ctx,&v[i],argv[i])<0 || !std::isfinite(v[i]))
      return JS_NULL;
  const auto hit = world->physic()->ray(Tempest::Vec3(float(v[0]),float(v[1]),float(v[2])),Tempest::Vec3(float(v[3]),float(v[4]),float(v[5])));
  if(!hit.hasCol)
    return JS_NULL;
  JSValue r = JS_NewObject(ctx);
  JS_SetPropertyStr(ctx,r,"x", JS_NewFloat64(ctx,hit.v.x));
  JS_SetPropertyStr(ctx,r,"y", JS_NewFloat64(ctx,hit.v.y));
  JS_SetPropertyStr(ctx,r,"z", JS_NewFloat64(ctx,hit.v.z));
  JS_SetPropertyStr(ctx,r,"nx",JS_NewFloat64(ctx,hit.n.x));
  JS_SetPropertyStr(ctx,r,"ny",JS_NewFloat64(ctx,hit.n.y));
  JS_SetPropertyStr(ctx,r,"nz",JS_NewFloat64(ctx,hit.n.z));
  JS_SetPropertyStr(ctx,r,"object",JS_NewBool(ctx,hit.object));
  return r;
  }

}

/// world: the name of the world, the time, the way points
void game::installWorld(JSContext* ctx) {
  JSValue global = JS_GetGlobalObject(ctx);
  JSValue world  = JS_NewObject(ctx);
  js::fn(ctx,world,"name",    name,0);
  js::fn(ctx,world,"time",    time,0);
  js::fn(ctx,world,"isPaused",isPaused,0);
  js::fn(ctx,world,"symbol",  symbol,2);
  js::fn(ctx,world,"setTime", setTime,2);
  js::fn(ctx,world,"waypoint",waypoint,1);
  js::fn(ctx,world,"changeLevel",changeLevel,2);
  js::fn(ctx,world,"takeShots",takeShots,0);
  js::fn(ctx,world,"shoot",   shoot,7);
  js::fn(ctx,world,"setHiddenVisuals",setHiddenVisuals,1);
  js::fn(ctx,world,"visuals", visuals,2);
  js::fn(ctx,world,"ray",     ray,6);
  js::fn(ctx,world,"vob",     vob,1);
  js::fn(ctx,world,"locks",   locks,1);
  js::fn(ctx,world,"entering",entering,0);
  js::fn(ctx,world,"insert",  insert,1);
  js::fn(ctx,world,"remove",  remove,1);
  js::fn(ctx,world,"collision",collision,2);
  js::fn(ctx,world,"rain",    rain,1);
  js::fn(ctx,world,"setFarTicks",setFarTicks,2);
  js::fn(ctx,world,"setDrawDistance",setDrawDistance,2);
  js::fn(ctx,world,"setBrightness",setBrightness,1);
  js::fn(ctx,world,"setLoopTime",setLoopTime,1);
  JS_SetPropertyStr(ctx,global,"world",world);
  JS_FreeValue(ctx,global);
  }
