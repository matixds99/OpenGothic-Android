#include "scripting/gameapi.h"

#include <algorithm>
#include <cctype>
#include <cmath>
#include <type_traits>
#include <unordered_map>

#include "game/constants.h"
#include "game/inventory.h"
#include "gothic.h"
#include "scripting/modjs.h"
#include "scripting/modutil.h"
#include "world/objects/item.h"
#include "world/objects/npc.h"
#include "world/world.h"

using namespace Scripting;

/// inventory: the categories, the buttons and the texts of a mod in the inventory of the game (InventoryMenu draws them)
namespace {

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

void put(JSContext* ctx, JSValueConst o, const char* key, double v)             { JS_SetPropertyStr(ctx,o,key,JS_NewFloat64(ctx,v)); }
void put(JSContext* ctx, JSValueConst o, const char* key, bool v)               { JS_SetPropertyStr(ctx,o,key,JS_NewBool(ctx,v)); }
void put(JSContext* ctx, JSValueConst o, const char* key, const std::string& v) { JS_SetPropertyStr(ctx,o,key,JS_NewString(ctx,v.c_str())); }

/// calls f for every element of an array, at most `limit` of them
template<class F>
void each(JSContext* ctx, JSValueConst arr, int64_t limit, F f) {
  int64_t n = 0;
  if(!JS_IsArray(arr) || JS_GetLength(ctx,arr,&n)<0)
    return;
  for(int64_t i=0; i<std::min(n,limit); ++i) {
    JSValue e = JS_GetPropertyInt64(ctx,arr,i);
    f(e);
    JS_FreeValue(ctx,e);
    }
  }

template<class F>
void eachOf(JSContext* ctx, JSValueConst obj, const char* key, int64_t limit, F f) {
  JSValue a = JS_GetPropertyStr(ctx,obj,key);
  each(ctx,a,limit,f);
  JS_FreeValue(ctx,a);
  }

std::unordered_set<std::string> names(JSContext* ctx, JSValueConst arr) {
  std::unordered_set<std::string> r;
  each(ctx,arr,8192,[&](JSValueConst e) {
    if(JS_IsString(e))
      r.insert(upper(js::str(ctx,e)));
    });
  return r;
  }

/// what is known of an instance: it is asked once
struct Known {
  std::string instance;           // in upper case
  int         category = -1;
  };

std::unordered_map<size_t,Known>& known() {
  static std::unordered_map<size_t,Known> k;
  return k;
  }

/// whether the mod looks for an instance now
std::unordered_map<size_t,bool>& found() {
  static std::unordered_map<size_t,bool> f;
  return f;
  }

int indexOf(const InventoryOptions& o, std::string_view id) {
  for(size_t i=0; i<o.categories.size(); ++i)
    if(o.categories[i].id==id)
      return int(i);
  return -1;
  }

void describe(JSContext* ctx, JSValueConst o, World& world, const Item& it, const std::string& instance) {
  auto& h = it.handle();
  put(ctx,o,"instance",  instance);
  put(ctx,o,"name",      gameToUtf8(it.displayName()));
  put(ctx,o,"category",  double(uint32_t(it.mainFlag())));
  put(ctx,o,"flags",     double(uint32_t(it.itemFlag())));
  put(ctx,o,"damageType",double(h.damage_type));
  put(ctx,o,"gold",      it.isGold());
  (void)world;
  }

const Known* ask(const Item& it) {
  auto k = known().find(it.clsId());
  if(k!=known().end())
    return &k->second;
  auto* world = Gothic::inst().world();
  if(world==nullptr)
    return nullptr;
  auto& host = ModHost::inst();
  Known n;
  n.instance = upper(game::instanceName(*world,it.clsId()));
  host.filter("inventory:category",[&](JSContext* ctx) {
    JSValue o = JS_NewObject(ctx);
    describe(ctx,o,*world,it,n.instance);
    JS_SetPropertyStr(ctx,o,"id",JS_NULL);
    return o;
    },
    [&](JSContext* ctx, JSValueConst o) {
      const auto id = text(ctx,o,"id");
      if(!id.empty())
        n.category = indexOf(host.inventoryOptions(),id);
      });
  return &known().emplace(it.clsId(),std::move(n)).first->second;
  }

InventoryOptions& options(JSContext* ctx) { return js::mod(ctx).inventory; }

/// the names of the instances, they are asked for every slot in every frame
std::unordered_map<size_t,std::string>& iconCache() {
  static std::unordered_map<size_t,std::string> c;
  return c;
  }

/// inventory.configure({categories: [{id, name, image, selected, all}], buttons: [{id, image, selected}], tabs, side, sync, cycle,
/// slot, slotSelected, slotEquipped, slotEquippedSelected, newText}). The first mod counts.
JSValue configure(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto& o = options(ctx);
  game::clearInventory();
  if(argc<1 || !JS_IsObject(argv[0])) {
    auto keep = std::move(o.icons);
    auto used = std::move(o.used);
    o = InventoryOptions();
    o.icons = std::move(keep);
    o.used  = std::move(used);
    return JS_UNDEFINED;
    }
  JSValueConst v = argv[0];
  InventoryOptions n;
  n.active = true;
  n.lists  = std::move(o.lists);
  n.marks  = std::move(o.marks);
  n.icons  = std::move(o.icons);
  n.used   = std::move(o.used);
  n.typing      = o.typing;
  n.finding     = o.finding;
  n.findVersion = o.findVersion;
  eachOf(ctx,v,"categories",int64_t(InventoryOptions::MaxCategories),[&](JSValueConst e) {
    InventoryOptions::Category c;
    c.id       = text(ctx,e,"id");
    c.name     = utf8ToGame(text(ctx,e,"name"));
    c.image    = text(ctx,e,"image");
    c.selected = text(ctx,e,"selected");
    js::getBool(ctx,e,"all",c.all);
    n.categories.push_back(std::move(c));
    });
  eachOf(ctx,v,"buttons",int64_t(InventoryOptions::MaxButtons),[&](JSValueConst e) {
    InventoryOptions::Button b;
    b.id       = text(ctx,e,"id");
    b.image    = text(ctx,e,"image");
    b.selected = text(ctx,e,"selected");
    n.buttons.push_back(std::move(b));
    });
  js::getBool (ctx,v,"tabs",     n.tabs);
  js::getBool (ctx,v,"side",     n.side);
  js::getBool (ctx,v,"sync",     n.sync);
  js::getBool (ctx,v,"cycle",    n.cycle);
  n.slot                 = text(ctx,v,"slot");
  n.slotSelected         = text(ctx,v,"slotSelected");
  n.slotEquipped         = text(ctx,v,"slotEquipped");
  n.slotEquippedSelected = text(ctx,v,"slotEquippedSelected");
  n.newText              = utf8ToGame(text(ctx,v,"newText"));
  n.active               = !n.categories.empty();
  o = std::move(n);
  return JS_UNDEFINED;
  }

/// inventory.layout({columns: 3, rows: 6, slot: 1, info: 1, infoHeight: 1, text: 1}): the size of the windows on a touch screen, null: as the
/// game has them. false: this program has no touch screen
JSValue layout(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
#ifdef OPENGOTHIC_TOUCH_UI
  auto& size = js::mod(ctx).inventorySize;
  size = InventorySize();
  if(argc<1 || !JS_IsObject(argv[0]))
    return JS_TRUE;
  const auto num = [&](const char* key, double normal, double min, double max) {
    JSValue v = JS_GetPropertyStr(ctx,argv[0],key);
    double  d = normal;
    if(!JS_IsNumber(v) || JS_ToFloat64(ctx,&d,v)!=0 || d!=d)
      d = normal;
    JS_FreeValue(ctx,v);
    return std::clamp(d,min,max);
    };
  InventorySize n;
  n.columns    = int(num("columns",n.columns,3,6));
  n.rows       = int(num("rows",   n.rows,   3,8));
  n.slot       = float(num("slot",      1,0.5,2));
  n.info       = float(num("info",      1,0.3,1));
  n.infoHeight = float(num("infoHeight",1,0.5,1.5));
  n.text       = float(num("text",      1,0.5,1.6));
  n.active     = !(n==InventorySize());
  size = n;
  return JS_TRUE;
#else
  (void)ctx; (void)argc; (void)argv;
  return JS_FALSE;
#endif
  }

/// inventory.list(id, [instances]): what is in a category that has a list of its own
JSValue list(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  if(argc>1)
    options(ctx).lists[js::str(ctx,argv[0])] = names(ctx,argv[1]);
  return JS_UNDEFINED;
  }

/// inventory.marks([instances]): the items with the text newText
JSValue marks(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  options(ctx).marks = argc>0 ? names(ctx,argv[0]) : std::unordered_set<std::string>();
  return JS_UNDEFINED;
  }

/// inventory.icons([{image, instances, box: [left, top, right, bottom], alpha, own, behind}]): pictures in the slots of the items
JSValue iconsOf(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto& o = options(ctx).icons;
  o.clear();
  iconCache().clear();
  int64_t n = 0;
  if(argc<1 || !JS_IsArray(argv[0]) || JS_GetLength(ctx,argv[0],&n)!=0)
    return JS_UNDEFINED;
  for(int64_t i=0; i<std::min<int64_t>(n,8); ++i) {
    JSValue e = JS_GetPropertyInt64(ctx,argv[0],i);
    if(JS_IsObject(e)) {
      InventoryOptions::Icon c;
      c.image     = text(ctx,e,"image");
      JSValue l   = JS_GetPropertyStr(ctx,e,"instances");
      c.instances = names(ctx,l);
      JS_FreeValue(ctx,l);
      JSValue b   = JS_GetPropertyStr(ctx,e,"box");
      for(uint32_t k=0; k<4 && JS_IsArray(b); ++k) {
        JSValue v = JS_GetPropertyUint32(ctx,b,k);
        int32_t x = c.box[k];
        if(JS_IsNumber(v) && JS_ToInt32(ctx,&x,v)==0)
          c.box[k] = std::clamp(x,0,8192);
        JS_FreeValue(ctx,v);
        }
      JS_FreeValue(ctx,b);
      JSValue a = JS_GetPropertyStr(ctx,e,"alpha");
      double  d = 1;
      if(JS_IsNumber(a) && JS_ToFloat64(ctx,&d,a)==0 && d==d)
        c.alpha = std::clamp(float(d),0.f,1.f);
      JS_FreeValue(ctx,a);
      js::getBool(ctx,e,"own",   c.own);
      js::getBool(ctx,e,"behind",c.behind);
      if(!c.image.empty() && !c.instances.empty())
        o.push_back(std::move(c));
      }
    JS_FreeValue(ctx,e);
    }
  return JS_UNDEFINED;
  }

/// inventory.button(id, on)
JSValue button(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  if(argc<2)
    return JS_UNDEFINED;
  const auto id = js::str(ctx,argv[0]);
  for(auto& b:options(ctx).buttons)
    if(b.id==id)
      b.on = JS_ToBool(ctx,argv[1])!=0;
  return JS_UNDEFINED;
  }

/// inventory.message(text): instead of the name of the category, "" shows the name again
JSValue message(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  options(ctx).message = argc>0 && JS_IsString(argv[0]) ? utf8ToGame(js::str(ctx,argv[0])) : std::string();
  return JS_UNDEFINED;
  }

/// inventory.used([instances]): they are marked in the bag of the player as the things that he wears
JSValue used(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  options(ctx).used = argc>0 ? names(ctx,argv[0]) : std::unordered_set<std::string>();
  return JS_UNDEFINED;
  }

/// inventory.typing(on): the keys are for the mod while the inventory is open (inventory:key), a phone shows its keyboard
JSValue typing(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  options(ctx).typing = argc>0 && JS_ToBool(ctx,argv[0])!=0;
  return JS_UNDEFINED;
  }

/// inventory.find(on): the lists show the things of all categories that inventory:find says, it is asked again after every call
JSValue find(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto& o = options(ctx);
  o.finding = argc>0 && JS_ToBool(ctx,argv[0])!=0;
  ++o.findVersion;
  found().clear();
  return JS_UNDEFINED;
  }

/// inventory.refresh(): inventory:category is asked again
JSValue refresh(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  (void)ctx;
  game::clearInventory();
  return JS_UNDEFINED;
  }

}

void game::clearInventory() {
  iconCache().clear();
  known().clear();
  found().clear();
  }

/// the instance of an item in upper case, it is asked for every slot in every frame
static const std::string& nameOf(World& world, const Item& it) {
  auto& name = iconCache()[it.clsId()];
  if(name.empty())
    name = upper(game::instanceName(world,it.clsId()));
  return name;
  }

/// a thing for the mods with the rows of its description
static JSValue rowsOf(JSContext* ctx, World& world, const Item& it) {
  JSValue o = JS_NewObject(ctx), rows = JS_NewArray(ctx), asks = JS_NewArray(ctx);
  describe(ctx,o,world,it,nameOf(world,it));
  for(uint32_t i=0; i<Item::MAX_UI_ROWS; ++i) {
    JSValue r = JS_NewObject(ctx);
    put(ctx,r,"text", gameToUtf8(it.uiText(i)));
    put(ctx,r,"value",double(it.uiValue(i)));
    JS_SetPropertyUint32(ctx,rows,i,r);
    }
  uint32_t n = 0;
  for(auto c:it.handle().cond_value)
    JS_SetPropertyUint32(ctx,asks,n++,JS_NewInt32(ctx,c));
  put(ctx,o,"damage",double(it.handle().damage_total));
  JS_SetPropertyStr(ctx,o,"rows",rows);
  JS_SetPropertyStr(ctx,o,"conditions",asks);
  return o;
  }

bool game::inventoryUsed(const Item& it) {
  const auto& o     = ModHost::inst().inventoryOptions();
  auto*       world = Gothic::inst().world();
  return !o.used.empty() && world!=nullptr && o.used.find(nameOf(*world,it))!=o.used.end();
  }

void game::inventoryKey(std::string_view key, const std::string& utf8) {
  ModHost::inst().emit("inventory:key",[&](JSContext* ctx) {
    JSValue o = JS_NewObject(ctx);
    put(ctx,o,"key", std::string(key));
    put(ctx,o,"text",utf8);
    return o;
    });
  }

game::ItemLook game::inventoryItem(const Item& it, Npc& pl, bool own) {
  static_assert(Item::MAX_UI_ROWS==std::extent_v<decltype(ItemLook::marks)>);
  ItemLook look;
  auto&    host = ModHost::inst();
  if(!host.hasHandlers("inventory:item"))
    return look;
  auto& world = pl.world();
  host.filter("inventory:item",[&](JSContext* ctx) {
    const Item* melee = pl.currentMeleeWeapon();
    const Item* bow   = pl.currentRangedWeapon();
    JSValue     o     = rowsOf(ctx,world,it);
    put(ctx,o,"own",own);
    JS_SetPropertyStr(ctx,o,"melee", melee==nullptr ? JS_NULL : rowsOf(ctx,world,*melee));
    JS_SetPropertyStr(ctx,o,"ranged",bow  ==nullptr ? JS_NULL : rowsOf(ctx,world,*bow));
    return o;
    },
    [&](JSContext* ctx, JSValueConst o) {
      if(const auto note = text(ctx,o,"note"); !note.empty())
        look.note = utf8ToGame(note);
      JSValue rows = JS_GetPropertyStr(ctx,o,"rows");
      for(uint32_t i=0; i<Item::MAX_UI_ROWS && JS_IsArray(rows); ++i) {
        JSValue r = JS_GetPropertyUint32(ctx,rows,i);
        if(JS_IsObject(r))
          if(const auto mark = text(ctx,r,"mark"); !mark.empty()) {
            look.marks[i].text = utf8ToGame(mark);
            js::getColor(ctx,r,"color",look.marks[i].color);
            }
        JS_FreeValue(ctx,r);
        }
      JS_FreeValue(ctx,rows);
      });
  return look;
  }

bool game::inventoryPaint(InventoryPicture& pic) {
  auto& host    = ModHost::inst();
  auto& overlay = ModOverlay::inst();
  if(!host.hasHandlers("inventory:paint"))
    return false;
  std::vector<ModOverlay::Item> items;
  bool                          instead = false;
  const double                  sx = 8192.0/std::max(1,overlay.width()), sy = 8192.0/std::max(1,overlay.height());
  host.filter("inventory:paint",[&](JSContext* ctx) {
    auto rect = [&](const Tempest::Rect& r) {
      if(r.w<=0 || r.h<=0)
        return JS_NULL;
      JSValue o = JS_NewObject(ctx);
      put(ctx,o,"x",     r.x*sx);
      put(ctx,o,"y",     r.y*sy);
      put(ctx,o,"width", r.w*sx);
      put(ctx,o,"height",r.h*sy);
      return o;
      };
    JSValue o = JS_NewObject(ctx);
    put(ctx,o,"front",    pic.front);
    put(ctx,o,"textScale",double(pic.scale)/overlay.fontScale());
    put(ctx,o,"name",     pic.selected==nullptr ? std::string() : gameToUtf8(pic.selected->displayName()));
    put(ctx,o,"instead",  instead);
    JS_SetPropertyStr(ctx,o,"info", rect(pic.info));
    JS_SetPropertyStr(ctx,o,"slot", rect(pic.slot));
    JS_SetPropertyStr(ctx,o,"items",JS_NewArray(ctx));
    return o;
    },
    [&](JSContext* ctx, JSValueConst o) {
      js::getBool(ctx,o,"instead",instead);
      JSValue list = JS_GetPropertyStr(ctx,o,"items");
      for(auto& i:overlayItems(ctx,list))
        items.push_back(std::move(i));
      JS_FreeValue(ctx,list);
      });
  overlay.paint(pic.painter,items);
  return instead;
  }

bool game::inventoryMatches(const Item& it, int category, bool find) {
  const auto& o = ModHost::inst().inventoryOptions();
  const bool  valid = category>=0 && category<int(o.categories.size());
  if(!find && (!valid || o.categories[size_t(category)].all))
    return true;
  const auto* k = ask(it);
  if(k==nullptr)
    return true;
  if(find) {
    if(auto f = found().find(it.clsId()); f!=found().end())
      return f->second;
    bool is = true;
    ModHost::inst().filter("inventory:find",[&](JSContext* ctx) {
      JSValue e = JS_NewObject(ctx);
      put(ctx,e,"instance",k->instance);
      put(ctx,e,"name",    gameToUtf8(it.displayName()));
      put(ctx,e,"found",   is);
      return e;
      },
      [&](JSContext* ctx, JSValueConst e) { js::getBool(ctx,e,"found",is); });
    found()[it.clsId()] = is;
    return is;
    }
  if(auto l = o.lists.find(o.categories[size_t(category)].id); l!=o.lists.end())
    return l->second.find(k->instance)!=l->second.end();
  return k->category==category;
  }

bool game::inventoryMarked(const Item& it) {
  const auto& o = ModHost::inst().inventoryOptions();
  if(o.marks.empty())
    return false;
  const auto* k = ask(it);
  return k!=nullptr && o.marks.find(k->instance)!=o.marks.end();
  }

void game::inventoryIcons(const Item& it, bool own, bool behind, const std::function<void(const InventoryOptions::Icon&)>& f) {
  const auto& o = ModHost::inst().inventoryOptions();
  if(o.icons.empty())
    return;
  auto* world = Gothic::inst().world();
  if(world==nullptr)
    return;
  const auto& name = nameOf(*world,it);
  for(auto& i:o.icons)
    if(i.behind==behind && (own || !i.own) && i.instances.find(name)!=i.instances.end())
      f(i);
  }

bool game::inventoryTab(int category, const Item* selected) {
  auto&       host = ModHost::inst();
  const auto& o    = host.inventoryOptions();
  if(category<0 || category>=int(o.categories.size()))
    return false;
  bool allowed = true;
  const auto id = o.categories[size_t(category)].id;
  host.filter("inventory:tab",[&](JSContext* ctx) {
    JSValue e = JS_NewObject(ctx);
    put(ctx,e,"category",id);
    put(ctx,e,"instance",selected==nullptr || ask(*selected)==nullptr ? std::string() : ask(*selected)->instance);
    put(ctx,e,"allowed", true);
    return e;
    },
    [&](JSContext* ctx, JSValueConst e) { js::getBool(ctx,e,"allowed",allowed); });
  return allowed;
  }

void game::inventoryButton(size_t index, const Item* selected) {
  auto&       host = ModHost::inst();
  const auto& o    = host.inventoryOptions();
  if(index>=o.buttons.size())
    return;
  const auto id = o.buttons[index].id;
  host.emit("inventory:button",[&](JSContext* ctx) {
    JSValue e = JS_NewObject(ctx);
    put(ctx,e,"button",id);
    const auto* k = selected==nullptr ? nullptr : ask(*selected);
    put(ctx,e,"instance",k==nullptr ? std::string() : k->instance);
    put(ctx,e,"name",    k==nullptr ? std::string() : gameToUtf8(selected->displayName()));
    return e;
    });
  }

void game::inventoryClosed() {
  inventorySelect(nullptr);
  auto& host = ModHost::inst();
  if(host.hasHandlers("inventory:close"))
    host.emit("inventory:close",[](JSContext* ctx) { return JS_NewObject(ctx); });
  }

void game::inventorySelect(const Item* selected) {
  // only a change is told; an item that is gone and comes back is another one
  static size_t last = size_t(-1);
  const size_t  now  = selected==nullptr ? size_t(-1) : selected->clsId();
  if(now==last)
    return;
  last = now;
  auto& host = ModHost::inst();
  if(!host.hasHandlers("inventory:select"))
    return;
  // a copy: a handler may forget what is known of the items
  const auto*       k        = selected==nullptr ? nullptr : ask(*selected);
  const std::string instance = k==nullptr ? std::string() : k->instance;
  host.emit("inventory:select",[&](JSContext* ctx) {
    JSValue e = JS_NewObject(ctx);
    put(ctx,e,"instance",instance);
    return e;
    });
  }

/// inventory:change: what the player has got and what is gone, looked at four times a second
void game::inventoryTick(uint64_t dt) {
  static std::unordered_map<size_t,int64_t> before;
  static const void*                        owner = nullptr;
  static uint64_t                           wait  = 0;

  auto& host = ModHost::inst();
  auto* pl   = Gothic::inst().player();
  if(pl==nullptr || !host.hasHandlers("inventory:change")) {
    owner = nullptr;
    return;
    }
  wait += dt;
  if(owner==pl && wait<250)
    return;
  wait = 0;

  struct Thing { const Item* item; int64_t count; };
  std::unordered_map<size_t,Thing> now;
  for(auto it = pl->inventory().iterator(Inventory::T_Inventory); it.isValid(); ++it) {
    auto& t = now[it->clsId()];
    t.item   = &*it;
    t.count += int64_t(it.count());
    }

  struct Change { std::string instance, name; int64_t delta; bool gold; };
  std::vector<Change> changes;
  if(owner==pl) {
    auto& world = pl->world();
    for(auto& [id,t]:now) {
      auto          b     = before.find(id);
      const int64_t delta = t.count-(b==before.end() ? 0 : b->second);
      if(delta!=0)
        changes.push_back({upper(instanceName(world,id)),gameToUtf8(t.item->displayName()),delta,t.item->isGold()});
      }
    for(auto& [id,count]:before)
      if(now.find(id)==now.end()) {
        // the item is gone: its name is taken from a new one
        Item gone(world,id,Item::T_Inventory);
        changes.push_back({upper(instanceName(world,id)),gameToUtf8(gone.displayName()),-count,gone.isGold()});
        }
    }
  owner = pl;
  before.clear();
  for(auto& [id,t]:now)
    before[id] = t.count;

  if(changes.empty())
    return;
  host.emit("inventory:change",[&](JSContext* ctx) {
    JSValue  e = JS_NewObject(ctx), a = JS_NewArray(ctx);
    uint32_t n = 0;
    for(auto& c:changes) {
      JSValue o = JS_NewObject(ctx);
      put(ctx,o,"instance",c.instance);
      put(ctx,o,"name",    c.name);
      put(ctx,o,"count",   double(c.delta));
      put(ctx,o,"gold",    c.gold);
      JS_SetPropertyUint32(ctx,a,n++,o);
      }
    JS_SetPropertyStr(ctx,e,"items",a);
    return e;
    });
  }

void game::installInventory(JSContext* ctx) {
  JSValue global = JS_GetGlobalObject(ctx);
  JSValue o      = JS_NewObject(ctx);
  js::fn(ctx,o,"configure",configure,1);
  js::fn(ctx,o,"layout"   ,layout,1);
  js::fn(ctx,o,"list",     list,     2);
  js::fn(ctx,o,"marks",    marks,    1);
  js::fn(ctx,o,"icons",    iconsOf,  1);
  js::fn(ctx,o,"button",   button,   2);
  js::fn(ctx,o,"message",  message,  1);
  js::fn(ctx,o,"used",     used,     1);
  js::fn(ctx,o,"typing",   typing,   1);
  js::fn(ctx,o,"find",     find,     1);
  js::fn(ctx,o,"refresh",  refresh,  0);
  JS_SetPropertyStr(ctx,global,"inventory",o);
  JS_FreeValue(ctx,global);
  }
