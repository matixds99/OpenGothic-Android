#include "scripting/gameapi.h"
#include "scripting/modutil.h"

#include <algorithm>
#include <cmath>
#include <vector>

#include "game/constants.h"
#include "game/inventory.h"
#include "physics/dynamicworld.h"
#include "world/objects/item.h"
#include "world/objects/npc.h"
#include "world/world.h"
#include "gothic.h"

using namespace Scripting;

namespace {

/// The farthest an item can be to be taken by a mod: the player takes the item where it is (the animation is only
/// for show), so a mod cannot be allowed to pull the items from the other end of the world.
/// 15 m: enough for a whole room of a tower, the walls are checked by `visible` (see below).
constexpr float MaxPickupDistance = 1500.f;
/// What a companion of the player brings (the wisp of a mod, see Around): it flies up to 35 m from the player and sees 20 m
constexpr float MaxFetchDistance  = 6000.f;

void put(JSContext* ctx, JSValueConst obj, const char* name, double v) {
  JS_SetPropertyStr(ctx,obj,name,JS_NewFloat64(ctx,v));
  }

void put(JSContext* ctx, JSValueConst obj, const char* name, bool v) {
  JS_SetPropertyStr(ctx,obj,name,JS_NewBool(ctx,v));
  }

void put(JSContext* ctx, JSValueConst obj, const char* name, const std::string& v) {
  JS_SetPropertyStr(ctx,obj,name,JS_NewString(ctx,gameToUtf8(v).c_str()));
  }

constexpr uint32_t NoFocus = 1u<<23;   // ITEM_NFOCUS of the scripts

/// Where a search is made: around the player, or {x, y, z} of the script
struct Around {
  Tempest::Vec3 pos;          // the distances are from here
  Tempest::Vec3 eye;          // the walls are checked from here
  bool          moved = false;

  Around(JSContext* ctx, Npc& pl, JSValueConst opt):pos(pl.position()),eye(pl.centerPosition()) {
    double v[3] = {};
    const char* keys[3] = {"x","y","z"};
    for(int i=0; i<3; ++i) {
      if(!JS_IsObject(opt))
        return;
      JSValue p  = JS_GetPropertyStr(ctx,opt,keys[i]);
      const bool ok = JS_IsNumber(p) && JS_ToFloat64(ctx,&v[i],p)==0 && std::isfinite(v[i]);
      JS_FreeValue(ctx,p);
      if(!ok)
        return;
      }
    pos   = Tempest::Vec3(float(v[0]),float(v[1]),float(v[2]));
    eye   = pos;
    moved = true;
    }
  };

/// true if nothing of the level (walls, the floor, closed doors) is between the chest of the player and the point
bool lineOfSight(World& world, const Tempest::Vec3& from, const Tempest::Vec3& to) {
  const auto r = world.physic()->ray(from,to);
  return !r.hasCol;
  }

bool lineOfSight(World& world, const Tempest::Vec3& pl, Item& it) {
  // the middle of the item can be inside of the shelf or the table that it lies on, so a few points are tried
  const auto mid = it.midPosition();
  if(lineOfSight(world,pl,mid))
    return true;
  const auto p = it.position();
  if(lineOfSight(world,pl,Tempest::Vec3(p.x,p.y+20.f,p.z)))
    return true;
  return lineOfSight(world,pl,Tempest::Vec3(p.x,p.y+45.f,p.z));
  }

/// items.nearby(radius): the items that lie on the ground around the player, the nearest first.
/// [{index, instance, instanceId, name, count, x, y, z, distance, gold, mission, owned, flags, visible}, ...]
/// `visible` is false if a wall or the floor is between the player and the item (no taking through the walls).
/// `index` is only good for items.pickup() in the same call of the script: it changes when an item is taken.
/// items.nearby(radius, {x, y, z, category, visible: true, rooms: false, limit}): around another place, only the items of these
/// categories (the bits of `category`), only the visible ones, without the ones in the rooms of a guild. Also `focus: true`:
/// without the items that the player cannot aim at.
JSValue nearby(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  JSValue arr   = JS_NewArray(ctx);
  auto*   world = Gothic::inst().world();
  auto*   pl    = Gothic::inst().player();
  if(world==nullptr || pl==nullptr)
    return arr;

  double radius = 300;
  if(argc>0)
    JS_ToFloat64(ctx,&radius,argv[0]);
  JSValueConst opt = argc>1 ? argv[1] : JS_UNDEFINED;
  const Around from(ctx,*pl,opt);
  radius = std::clamp(radius,0.0,double(from.moved ? MaxFetchDistance : MaxPickupDistance));

  bool     visible = false, rooms = true, focus = false;
  int      limit    = 0;
  uint32_t category = 0;
  if(JS_IsObject(opt)) {
    js::getBool(ctx,opt,"visible",visible);
    js::getBool(ctx,opt,"rooms",  rooms);
    js::getBool(ctx,opt,"focus",  focus);
    js::getInt (ctx,opt,"limit",  limit);
    JSValue c = JS_GetPropertyStr(ctx,opt,"category");
    if(JS_IsNumber(c))
      JS_ToUint32(ctx,&category,c);
    JS_FreeValue(ctx,c);
    }

  struct Found {
    uint32_t index;
    Item*    item;
    float    dist2;
    };

  const auto         pos = from.pos;
  const float        r2  = float(radius*radius);
  std::vector<Found> found;
  for(uint32_t i=0; ; ++i) {
    Item* it = world->itmById(i);
    if(it==nullptr)
      break;
    const float d2 = (it->position()-pos).quadLength();
    if(d2>r2 || (category!=0 && (uint32_t(it->mainFlag())&category)==0))
      continue;
    if(focus && ((uint32_t(it->itemFlag())|uint32_t(it->mainFlag()))&NoFocus)!=0)
      continue;
    found.push_back({i,it,d2});
    }
  std::sort(found.begin(),found.end(),[](const Found& a, const Found& b) { return a.dist2<b.dist2; });

  uint32_t n = 0;
  for(auto& f:found) {
    Item& it = *f.item;
    if(limit>0 && int(n)>=limit)
      break;
    if(!rooms && world->isOwnedRoom(it.position()))
      continue;
    const bool seen = lineOfSight(*world,from.eye,it);
    if(visible && !seen)
      continue;
    JSValue o = JS_NewObject(ctx);
    const auto p = it.position();
    put(ctx,o,"index",     double(f.index));
    put(ctx,o,"instance",  game::instanceName(*world,it.clsId()));
    put(ctx,o,"instanceId",double(it.clsId()));
    put(ctx,o,"name",      std::string(it.displayName()));
    put(ctx,o,"description",std::string(it.description()));
    put(ctx,o,"count",     double(it.count()));
    put(ctx,o,"x",         double(p.x));
    put(ctx,o,"y",         double(p.y));
    put(ctx,o,"z",         double(p.z));
    put(ctx,o,"distance",  double(std::sqrt(f.dist2)));
    put(ctx,o,"gold",      it.isGold());
    put(ctx,o,"mission",   it.isMission());
    // an item of somebody: taking it is a theft, the characters around may see it
    put(ctx,o,"owned",     it.handle().owner!=0 || it.handle().owner_guild!=0);
    put(ctx,o,"flags",     double(uint32_t(it.itemFlag())));
    put(ctx,o,"category",  double(uint32_t(it.mainFlag())));
    put(ctx,o,"visible",   seen);
    JS_SetPropertyUint32(ctx,arr,n++,o);
    }
  return arr;
  }

/// items.pickup(index, animate=true): the player takes the item, the same way as with the action key (the animation,
/// the theft that the characters can see). true if the item is taken. It is not taken in a talk, in the pause, when the
/// player is down or busy, or when the item is farther than 15 m. With `animate` false the player does not stop and
/// does not play the animation: the item just goes to the inventory (the player can walk or run).
/// items.pickup(index, {fetched: true}): a companion of the player brings the item: it can be farther (60 m), and it does not
/// matter what the player does, he only has to be up.
JSValue pickup(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto* world = Gothic::inst().world();
  auto* pl    = Gothic::inst().player();
  uint32_t index = 0;
  if(world==nullptr || pl==nullptr || argc<1 || JS_ToUint32(ctx,&index,argv[0])!=0)
    return JS_FALSE;

  Item* it = world->itmById(index);
  if(it==nullptr)
    return JS_FALSE;
  if(Gothic::inst().isPause() || Gothic::inst().isInDialog() || pl->isDown())
    return JS_FALSE;
  bool animate = true, fetched = false;
  if(argc>1 && JS_IsObject(argv[1]))
    js::getBool(ctx,argv[1],"fetched",fetched); else
  if(argc>1)
    animate = JS_ToBool(ctx,argv[1])>0;
  const float max = fetched ? MaxFetchDistance : MaxPickupDistance;
  if((it->position()-pl->position()).quadLength()>max*max)
    return JS_FALSE;
  return JS_NewBool(ctx,pl->takeItem(*it,animate && !fetched,fetched));
  }

/// items.corpses(radius, unconscious=false, {x, y, z}): the dead characters around the player (and the unconscious ones, if asked)
/// with the things that the game lets to take from them (the same as searching a body: what the character wears and
/// holds is not in the list). The nearest first.
/// [{id, name, distance, visible, loot: [{instanceId, instance, name, count, flags, gold, mission}, ...]}, ...]
JSValue corpses(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  JSValue arr   = JS_NewArray(ctx);
  auto*   world = Gothic::inst().world();
  auto*   pl    = Gothic::inst().player();
  if(world==nullptr || pl==nullptr)
    return arr;

  double radius = 300;
  if(argc>0)
    JS_ToFloat64(ctx,&radius,argv[0]);
  const Around from(ctx,*pl,argc>2 ? argv[2] : JS_UNDEFINED);
  radius = std::clamp(radius,0.0,double(from.moved ? MaxFetchDistance : MaxPickupDistance));
  bool unconscious = false;
  if(argc>1)
    unconscious = JS_ToBool(ctx,argv[1])>0;

  const auto        pos = from.pos;
  std::vector<Npc*> found;
  world->detectNpc(pos,float(radius),[&](Npc& n) {
    if(&n==pl || n.isPlayer())
      return;
    if(n.isDead() || (unconscious && n.isUnconscious()))
      found.push_back(&n);
    });
  std::sort(found.begin(),found.end(),[&](Npc* a, Npc* b) {
    return (a->position()-pos).quadLength()<(b->position()-pos).quadLength();
    });

  uint32_t n = 0;
  for(auto* npc:found) {
    auto it = npc->inventory().iterator(Inventory::T_Ransack);
    if(!it.isValid())
      continue;

    JSValue loot = JS_NewArray(ctx);
    uint32_t k = 0;
    for(; it.isValid(); ++it) {
      const Item& itm = *it;
      JSValue o = JS_NewObject(ctx);
      put(ctx,o,"instanceId",double(itm.clsId()));
      put(ctx,o,"instance",  game::instanceName(*world,itm.clsId()));
      put(ctx,o,"name",      std::string(itm.displayName()));
      put(ctx,o,"count",     double(it.count()));
      put(ctx,o,"flags",     double(uint32_t(itm.itemFlag())));
      put(ctx,o,"gold",      itm.isGold());
      put(ctx,o,"mission",   itm.isMission());
      JS_SetPropertyUint32(ctx,loot,k++,o);
      }
    if(k==0) {
      JS_FreeValue(ctx,loot);
      continue;
      }

    JSValue o = JS_NewObject(ctx);
    put(ctx,o,"id",       double(npc->uid()));
    put(ctx,o,"name",     std::string(npc->displayName()));
    put(ctx,o,"distance", double((npc->position()-pos).length()));
    put(ctx,o,"x",        double(npc->centerPosition().x));
    put(ctx,o,"y",        double(npc->centerPosition().y));
    put(ctx,o,"z",        double(npc->centerPosition().z));
    put(ctx,o,"visible",  lineOfSight(*world,from.eye,npc->centerPosition()));
    JS_SetPropertyStr(ctx,o,"loot",loot);
    JS_SetPropertyUint32(ctx,arr,n++,o);
    }
  return arr;
  }

/// items.lootCorpse(id, instanceId): the player takes all the items of an instance from a dead (or unconscious)
/// character, with no animation. true if something is taken. The same limits as items.pickup, also with {fetched: true}.
JSValue lootCorpse(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto* world = Gothic::inst().world();
  auto* pl    = Gothic::inst().player();
  uint32_t id = 0, cls = 0;
  if(world==nullptr || pl==nullptr || argc<2 || JS_ToUint32(ctx,&id,argv[0])!=0 || JS_ToUint32(ctx,&cls,argv[1])!=0)
    return JS_FALSE;

  Npc* npc = world->npcByUid(id);
  if(npc==nullptr || npc==pl || !npc->isDown())
    return JS_FALSE;
  if(Gothic::inst().isPause() || Gothic::inst().isInDialog() || pl->isDown())
    return JS_FALSE;
  bool fetched = false;
  if(argc>2 && JS_IsObject(argv[2]))
    js::getBool(ctx,argv[2],"fetched",fetched);
  const float max = fetched ? MaxFetchDistance : MaxPickupDistance;
  if((npc->position()-pl->position()).quadLength()>max*max)
    return JS_FALSE;

  // only what the game shows when the body is searched: not what the body wears
  size_t count = 0;
  for(auto it=npc->inventory().iterator(Inventory::T_Ransack); it.isValid(); ++it)
    if(it->clsId()==cls)
      count += it.count();
  if(count==0)
    return JS_FALSE;

  pl->addItem(cls,*npc,count);
  return JS_TRUE;
  }

/// items.removeTorches(range): the burning torches on the ground that are farther from the player are gone. Returns how many
JSValue removeTorches(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto*  world = Gothic::inst().world();
  auto*  pl    = Gothic::inst().player();
  double range = -1;
  if(world==nullptr || pl==nullptr || argc<1 || JS_ToFloat64(ctx,&range,argv[0])!=0 || !(range>=0))
    return JS_NewInt32(ctx,0);
  std::vector<Item*> far;
  for(uint32_t n=0; auto* it=world->itmById(n); ++n)
    if(it->isTorchBurn() && (it->position()-pl->position()).quadLength()>float(range*range))
      far.push_back(it);
  for(auto* it:far)
    world->removeItem(*it);
  return JS_NewInt32(ctx,int(far.size()));
  }

/// items.count(): how many items lie in the world
JSValue count(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  auto* world = Gothic::inst().world();
  uint32_t n = 0;
  if(world!=nullptr)
    while(world->itmById(n)!=nullptr)
      ++n;
  return JS_NewUint32(ctx,n);
  }

}

/// items: the items that lie in the world
void game::installItems(JSContext* ctx) {
  JSValue global = JS_GetGlobalObject(ctx);
  JSValue items  = JS_NewObject(ctx);
  js::fn(ctx,items,"nearby",    nearby,    2);
  js::fn(ctx,items,"pickup",    pickup,    2);
  js::fn(ctx,items,"count",     count,     0);
  js::fn(ctx,items,"corpses",   corpses,   3);
  js::fn(ctx,items,"lootCorpse",lootCorpse,3);
  js::fn(ctx,items,"removeTorches",removeTorches,1);
  JS_SetPropertyStr(ctx,global,"items",items);
  JS_FreeValue(ctx,global);
  }
