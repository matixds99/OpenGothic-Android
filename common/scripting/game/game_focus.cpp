#include "scripting/gameapi.h"

#include <string>
#include <vector>

#include "game/gamescript.h"
#include "gothic.h"
#include "scripting/modjs.h"
#include "scripting/modutil.h"
#include "world/focus.h"
#include "world/objects/interactive.h"
#include "world/objects/item.h"
#include "world/objects/npc.h"
#include "world/world.h"

using namespace Scripting;

/// What the player looks at (the thing with the name on the screen), and what a mod may do with it.

namespace {

Focus current;
bool  aimsNow = false;

/// the thing may be gone since the last frame, the world knows
Focus focused() {
  auto* world = Gothic::inst().world();
  if(world==nullptr)
    return Focus();
  return world->validateFocus(current);
  }

void put(JSContext* ctx, JSValueConst o, const char* key, const std::string& v) { JS_SetPropertyStr(ctx,o,key,JS_NewString(ctx,v.c_str())); }
void put(JSContext* ctx, JSValueConst o, const char* key, double v)             { JS_SetPropertyStr(ctx,o,key,JS_NewFloat64(ctx,v)); }
void put(JSContext* ctx, JSValueConst o, const char* key, bool v)               { JS_SetPropertyStr(ctx,o,key,JS_NewBool(ctx,v)); }

size_t keyOf(World& world, const Interactive& i) {
  return i.keyName().empty() ? size_t(-1) : world.script().findSymbolIndex(i.keyName());
  }

/// focus.get(): {kind: "npc" | "mob" | "item", name, ...} or null when nothing is in the focus
JSValue get(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  auto*       world = Gothic::inst().world();
  auto*       pl    = Gothic::inst().player();
  const Focus f     = focused();
  if(world==nullptr || pl==nullptr || !f)
    return JS_NULL;
  JSValue o = JS_NewObject(ctx);
  put(ctx,o,"name",gameToUtf8(f.displayName()));
  if(f.npc!=nullptr) {
    put(ctx,o,"kind",std::string("npc"));
    put(ctx,o,"down",f.npc->isDown());
    put(ctx,o,"empty",!f.npc->inventory().iterator(Inventory::T_Ransack).isValid());
    JS_SetPropertyStr(ctx,o,"npc",game::wrapNpc(ctx,*f.npc));
    }
  else if(f.item!=nullptr) {
    put(ctx,o,"kind",std::string("item"));
    put(ctx,o,"instance",game::instanceName(*world,f.item->clsId()));
    put(ctx,o,"count",   double(f.item->count()));
    put(ctx,o,"owned",   f.item->handle().owner!=0 || f.item->handle().owner_guild!=0);
    }
  else {
    auto&      i   = *f.interactive;
    const auto key = keyOf(*world,i);
    put(ctx,o,"kind",std::string("mob"));
    put(ctx,o,"container",i.isContainer());
    put(ctx,o,"door",     i.isDoor());
    put(ctx,o,"locked",   i.isLocked());
    put(ctx,o,"lock",     double(i.pickLockCode().size()));
    put(ctx,o,"key",      std::string(i.keyName()));
    put(ctx,o,"hasKey",   key!=size_t(-1) && pl->inventory().itemCount(key)>0);
    put(ctx,o,"empty",    i.isContainer() && i.inventory().isEmpty());
    put(ctx,o,"scheme",   std::string(i.schemeName()));
    put(ctx,o,"plain",    i.isOpenPlain());
    }
  return o;
  }

/// [{instance, name, description, count, category, flags, useFunction, gold, equipped}] of a bag
JSValue listOf(JSContext* ctx, World& world, Inventory::Iterator it) {
  JSValue  arr = JS_NewArray(ctx);
  uint32_t n   = 0;
  for(; it.isValid(); ++it) {
    const auto& h  = it->handle();
    JSValue     o  = JS_NewObject(ctx);
    const auto* fn = h.on_state[0]>0 ? world.script().findSymbol(size_t(h.on_state[0])) : nullptr;
    put(ctx,o,"instance",   game::instanceName(world,it->clsId()));
    put(ctx,o,"name",       gameToUtf8(it->displayName()));
    put(ctx,o,"description",gameToUtf8(it->description()));
    put(ctx,o,"count",      double(it.count()));
    put(ctx,o,"category",   double(uint32_t(it->mainFlag())));
    put(ctx,o,"flags",      double(uint32_t(it->itemFlag())));
    put(ctx,o,"useFunction",fn==nullptr ? std::string() : fn->name());
    put(ctx,o,"gold",       it->isGold());
    put(ctx,o,"equipped",   it.isEquipped());
    JS_SetPropertyUint32(ctx,arr,n++,o);
    }
  return arr;
  }

/// focus.items(own = false): what is in the bag of the player, or in the chest, on the body or with the trader in the focus
JSValue itemsOf(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto* world = Gothic::inst().world();
  auto* pl    = Gothic::inst().player();
  if(world==nullptr || pl==nullptr)
    return JS_NewArray(ctx);
  if(argc>0 && JS_ToBool(ctx,argv[0])>0)
    return listOf(ctx,*world,pl->inventory().iterator(Inventory::T_Inventory));
  const auto f = focused();
  if(f.interactive!=nullptr && f.interactive->isContainer())
    return listOf(ctx,*world,f.interactive->inventory().iterator(Inventory::T_Inventory));
  if(f.npc!=nullptr)
    return listOf(ctx,*world,f.npc->inventory().iterator(f.npc->isDown() ? Inventory::T_Ransack : Inventory::T_Trade));
  return JS_NewArray(ctx);
  }

/// focus.stamp(): a number that is another one when something in the bag of the player has changed: what is there, how many, what is worn.
/// A mod that keeps the list of focus.items(true) asks for the list again only then
JSValue stampOf(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  auto* pl = Gothic::inst().player();
  if(pl==nullptr)
    return JS_NewInt32(ctx,0);
  uint64_t   h   = 1469598103934665603ull;
  const auto add = [&h](uint64_t v) { h = (h^v)*1099511628211ull; h ^= h>>32; };
  for(auto it=pl->inventory().iterator(Inventory::T_Inventory); it.isValid(); ++it) {
    add(it->clsId());
    add(it.count());
    add((uint64_t(uint32_t(it->mainFlag()))<<32) | uint32_t(it->itemFlag()));
    add(it.isEquipped() ? 1 : 2);
    }
  return JS_NewFloat64(ctx,double(h>>12));
  }

/// focus.unlock(): the lock of the chest or of the door in the focus is open, as after the code of a lockpick
JSValue unlock(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  auto* pl = Gothic::inst().player();
  auto  f  = focused();
  if(pl==nullptr || f.interactive==nullptr || !f.interactive->isLocked())
    return JS_FALSE;
  f.interactive->setAsCracked(true);
  pl->world().sendPassivePerc(*pl,*pl,PERC_ASSESSUSEMOB);
  return JS_TRUE;
  }

/// focus.locks(on): a locked chest or door is in the focus also while the hero has a weapon or a spell in his hands, when no character is
JSValue locks(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  js::mod(ctx).locksInFocus = argc<1 || JS_ToBool(ctx,argv[0])>0;
  return JS_TRUE;
  }

struct Taken {
  size_t      cls   = 0;
  size_t      count = 0;
  std::string name;
  };

JSValue listOf(JSContext* ctx, World& world, const std::vector<Taken>& all) {
  JSValue  arr = JS_NewArray(ctx);
  uint32_t n   = 0;
  for(auto& t:all) {
    JSValue o = JS_NewObject(ctx);
    put(ctx,o,"instance",game::instanceName(world,t.cls));
    put(ctx,o,"name",    gameToUtf8(t.name));
    put(ctx,o,"count",   double(t.count));
    JS_SetPropertyUint32(ctx,arr,n++,o);
    }
  return arr;
  }

/// focus.loot({items: true, npcs: true, containers: true}): the player takes at once what he looks at: the thing, all from a body, all
/// from an open chest (or one that he has the key for). Returns [{instance, name, count}] or null when there is nothing for it: then the
/// thing is to be used as always. A chest that triggers something when it is opened is not looted this way, one with a function of the scripts
/// only with `functions: true`: the function runs then, as when it is opened.
JSValue loot(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto* world = Gothic::inst().world();
  auto* pl    = Gothic::inst().player();
  auto  f     = focused();
  if(world==nullptr || pl==nullptr || !f || Gothic::inst().isPause() || Gothic::inst().isInDialog() || pl->isDown() || pl->interactive()!=nullptr)
    return JS_NULL;
  bool items = true, npcs = true, containers = true, functions = false;
  if(argc>0 && JS_IsObject(argv[0])) {
    js::getBool(ctx,argv[0],"items",     items);
    js::getBool(ctx,argv[0],"npcs",      npcs);
    js::getBool(ctx,argv[0],"containers",containers);
    js::getBool(ctx,argv[0],"functions", functions);
    }

  std::vector<Taken> all;
  if(f.item!=nullptr) {
    if(!items)
      return JS_NULL;
    const Taken t = {f.item->clsId(),f.item->count(),std::string(f.item->displayName())};
    if(!pl->takeItem(*f.item,false))
      return JS_NULL;
    all.push_back(t);
    }
  else if(f.npc!=nullptr) {
    if(!npcs || !f.npc->isDown())
      return JS_NULL;
    for(auto it=f.npc->inventory().iterator(Inventory::T_Ransack); it.isValid(); ++it)
      all.push_back({it->clsId(),it.count(),std::string(it->displayName())});
    for(auto& t:all)
      pl->addItem(t.cls,*f.npc,t.count);
    }
  else if(f.interactive!=nullptr) {
    auto& chest = *f.interactive;
    if(!containers || !chest.isContainer() || !chest.isOpenForLoot(*pl,functions))
      return JS_NULL;
    // it may put something into the chest, as when it is opened
    chest.callOpenFunction(*pl);
    for(auto it=chest.inventory().iterator(Inventory::T_Inventory); it.isValid(); ++it)
      all.push_back({it->clsId(),it.count(),std::string(it->displayName())});
    for(auto& t:all)
      pl->addItem(t.cls,chest,t.count);
    world->sendPassivePerc(*pl,*pl,PERC_ASSESSUSEMOB);
    }
  return listOf(ctx,*world,all);
  }

/// focus.keyUsed(instance): a door or a chest of this world still needs the key
JSValue keyUsed(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto* world = Gothic::inst().world();
  if(world==nullptr || argc<1)
    return JS_FALSE;
  const auto id   = game::findInstance(*world,js::str(ctx,argv[0]));
  bool       used = false;
  if(id!=size_t(-1))
    world->detectInteractive([&](Interactive& i) { used = used || (i.isLocked() && keyOf(*world,i)==id); });
  return JS_NewBool(ctx,used);
  }

/// focus.aiming(): the player aims with the camera now (rules.configure: freeAim), the middle of the screen is where the shot goes
JSValue aiming(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  return JS_NewBool(ctx,aimsNow);
  }

}

void game::noteAiming(bool aims) {
  aimsNow = aims;
  }

void game::noteFocus(const Focus& f) {
  current = f;
  }

/// focus: what the player looks at
void game::installFocus(JSContext* ctx) {
  JSValue global = JS_GetGlobalObject(ctx);
  JSValue focus  = JS_NewObject(ctx);
  js::fn(ctx,focus,"get",    get,    0);
  js::fn(ctx,focus,"aiming", aiming, 0);
  js::fn(ctx,focus,"items",  itemsOf,1);
  js::fn(ctx,focus,"stamp",  stampOf,0);
  js::fn(ctx,focus,"unlock", unlock, 0);
  js::fn(ctx,focus,"locks",  locks,  1);
  js::fn(ctx,focus,"loot",   loot,   1);
  js::fn(ctx,focus,"keyUsed",keyUsed,1);
  JS_SetPropertyStr(ctx,global,"focus",focus);
  JS_FreeValue(ctx,global);
  }
