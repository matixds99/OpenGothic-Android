#include "scripting/gameapi.h"

#include <algorithm>
#include <cctype>
#include <cmath>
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
  std::string search;             // the name without the accents, in lower case
  int         category = -1;
  };

std::unordered_map<size_t,Known>& known() {
  static std::unordered_map<size_t,Known> k;
  return k;
  }

/// The letters that a keyboard of a phone has: "Żółta" is found by "zolta"
std::string plain(std::string_view utf8) {
  static const std::unordered_map<uint32_t,char> plainOf = {
    {0x105,'a'},{0x104,'a'},{0x107,'c'},{0x106,'c'},{0x119,'e'},{0x118,'e'},{0x142,'l'},{0x141,'l'},{0x144,'n'},{0x143,'n'},{0xF3,'o'},{0xD3,'o'},
    {0x15B,'s'},{0x15A,'s'},{0x17A,'z'},{0x179,'z'},{0x17C,'z'},{0x17B,'z'},{0xE4,'a'},{0xC4,'a'},{0xF6,'o'},{0xD6,'o'},{0xFC,'u'},{0xDC,'u'},{0xDF,'s'},
    {0xE1,'a'},{0xE9,'e'},{0xED,'i'},{0xFA,'u'},{0xFD,'y'},{0x10D,'c'},{0x10F,'d'},{0x11B,'e'},{0x148,'n'},{0x159,'r'},{0x161,'s'},{0x165,'t'},{0x16F,'u'},{0x17E,'z'}
    };
  std::string r;
  for(size_t i=0; i<utf8.size(); ) {
    const auto b = uint8_t(utf8[i]);
    if(b<0x80) {
      r += char(std::tolower(b));
      ++i;
      continue;
      }
    const size_t n = b>=0xF0 ? 4 : b>=0xE0 ? 3 : 2;
    uint32_t     c = b&(0xFFu>>(n+1));
    for(size_t k=1; k<n && i+k<utf8.size(); ++k)
      c = (c<<6)|(uint8_t(utf8[i+k])&0x3Fu);
    if(auto p = plainOf.find(c); p!=plainOf.end())
      r += p->second; else
      r.append(utf8.substr(i,n));
    i += n;
    }
  return r;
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
  n.search   = plain(gameToUtf8(it.displayName()));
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

/// inventory.configure({categories: [{id, name, image, selected, all}], buttons: [{id, image, selected}], tabs, side, sync, cycle, compare,
/// tips, tipsColor, slot, slotSelected, slotEquipped, slotEquippedSelected, newText, compareText, searchText}). The first mod counts.
JSValue configure(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto& o = options(ctx);
  game::clearInventory();
  if(argc<1 || !JS_IsObject(argv[0])) {
    auto keep = std::move(o.icons);
    o = InventoryOptions();
    o.icons = std::move(keep);
    return JS_UNDEFINED;
    }
  JSValueConst v = argv[0];
  InventoryOptions n;
  n.active = true;
  n.lists  = std::move(o.lists);
  n.marks  = std::move(o.marks);
  n.icons  = std::move(o.icons);
  n.panel  = std::move(o.panel);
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
  js::getBool (ctx,v,"compare",  n.compare);
  js::getBool (ctx,v,"tips",     n.tips);
  js::getColor(ctx,v,"tipsColor",n.tipsColor);
  n.slot                 = text(ctx,v,"slot");
  n.slotSelected         = text(ctx,v,"slotSelected");
  n.slotEquipped         = text(ctx,v,"slotEquipped");
  n.slotEquippedSelected = text(ctx,v,"slotEquippedSelected");
  n.newText              = utf8ToGame(text(ctx,v,"newText"));
  n.compareText          = utf8ToGame(text(ctx,v,"compareText"));
  n.searchText           = utf8ToGame(text(ctx,v,"searchText"));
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

/// inventory.panel([[{text, color}, ...], ...]): columns of text under the item, null: nothing
JSValue panel(JSContext* ctx, JSValueConst, int argc, JSValueConst* argv) {
  auto& p = options(ctx).panel;
  p.clear();
  if(argc>0)
    each(ctx,argv[0],4,[&](JSValueConst column) {
      std::vector<InventoryOptions::Line> lines;
      each(ctx,column,64,[&](JSValueConst e) {
        InventoryOptions::Line l;
        l.text = utf8ToGame(text(ctx,e,"text"));
        js::getColor(ctx,e,"color",l.color);
        lines.push_back(std::move(l));
        });
      p.push_back(std::move(lines));
      });
  return JS_UNDEFINED;
  }

/// inventory.search(): the player types a part of a name; with a text already there: all items again
JSValue search(JSContext* ctx, JSValueConst, int, JSValueConst*) {
  (void)ctx;
  ModHost::inst().searchAsked = true;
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
  }

bool game::inventoryMatches(const Item& it, int category, std::string_view search) {
  const auto& o = ModHost::inst().inventoryOptions();
  const bool  valid = category>=0 && category<int(o.categories.size());
  if(search.empty() && (!valid || o.categories[size_t(category)].all))
    return true;
  const auto* k = ask(it);
  if(k==nullptr)
    return true;
  if(!search.empty())
    return k->search.find(search)!=std::string::npos;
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
  auto& name = iconCache()[it.clsId()];
  if(name.empty()) {
    name = instanceName(*world,it.clsId());
    for(auto& c:name)
      c = char(std::toupper(static_cast<unsigned char>(c)));
    }
  for(auto& i:o.icons)
    if(i.behind==behind && (own || !i.own) && i.instances.find(name)!=i.instances.end())
      f(i);
  }

std::string game::searchKey(std::string_view gameText) {
  return plain(gameToUtf8(gameText));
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
  js::fn(ctx,o,"panel",    panel,    1);
  js::fn(ctx,o,"search",   search,   0);
  js::fn(ctx,o,"refresh",  refresh,  0);
  JS_SetPropertyStr(ctx,global,"inventory",o);
  JS_FreeValue(ctx,global);
  }
