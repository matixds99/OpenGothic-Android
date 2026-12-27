#include "world/worldobjects.h"
#include "scripting/gameapi.h"

#include <algorithm>
#include <cctype>
#include <cmath>
#include <map>

#include "game/gametime.h"
#include "gothic.h"
#include "world/objects/item.h"
#include "world/objects/npc.h"
#include "physics/dynamicworld.h"
#include "world/waypoint.h"
#include "world/world.h"

using namespace Scripting;

namespace {

JSValue name(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  auto* world = Gothic::inst().world();
  return JS_NewString(ctx,world==nullptr ? "" : std::string(world->name()).c_str());
  }

/// world.symbol(name): {index, value} of a symbol of the scripts of the game, value is a number or null
JSValue symbol(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto* world = Gothic::inst().world();
  if(world==nullptr || argc<1)
    return JS_NULL;
  const auto name = js::str(ctx,argv[0]);
  auto*      s    = name.empty() ? nullptr : world->script().findSymbol(name);
  if(s==nullptr)
    return JS_NULL;
  JSValue o = JS_NewObject(ctx);
  JS_SetPropertyStr(ctx,o,"index",JS_NewUint32(ctx,uint32_t(s->index())));
  JS_SetPropertyStr(ctx,o,"value",s->type()==zenkit::DaedalusDataType::INT && !s->is_member() && s->count()>0 ? JS_NewInt32(ctx,s->get_int()) : JS_NULL);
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
  auto* world = Gothic::inst().world();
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

/// world.ray(x, y, z, x, y, z): what is first between two places, the mesh of the world or a thing: {x, y, z, nx, ny, nz}, or null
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
  js::fn(ctx,world,"symbol",  symbol,1);
  js::fn(ctx,world,"setTime", setTime,2);
  js::fn(ctx,world,"waypoint",waypoint,1);
  js::fn(ctx,world,"changeLevel",changeLevel,2);
  js::fn(ctx,world,"takeShots",takeShots,0);
  js::fn(ctx,world,"shoot",   shoot,7);
  js::fn(ctx,world,"setHiddenVisuals",setHiddenVisuals,1);
  js::fn(ctx,world,"visuals", visuals,2);
  js::fn(ctx,world,"ray",     ray,6);
  js::fn(ctx,world,"setFarTicks",setFarTicks,2);
  js::fn(ctx,world,"setLoopTime",setLoopTime,1);
  JS_SetPropertyStr(ctx,global,"world",world);
  JS_FreeValue(ctx,global);
  }
