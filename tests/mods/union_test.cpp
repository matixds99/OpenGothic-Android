// The plugins of Union: mods/union on a pretended Gothic2.exe with a pretended plugin.
//   union_test <root of the repository> [<Gothic2.exe> <plugin.dll>...]
// With the files of a player the plugins are loaded too, and the results of the hits are printed.
#include "scripting/modhost.h"
#include "union/unionvm.h"

#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <iterator>
#include <map>

namespace fs = std::filesystem;
using namespace Scripting;

#define CHECK(cond) \
  do { \
    if(!(cond)) { \
      std::fprintf(stderr,"%s:%d: check failed: %s\n",__FILE__,__LINE__,#cond); \
      std::abort(); \
      } \
    } while(false)

namespace {

std::string slurp(const fs::path& p) {
  std::ifstream f(p,std::ios::binary);
  return {std::istreambuf_iterator<char>(f),{}};
  }

template<class T>
void put(std::string& s, size_t at, T v) { std::memcpy(s.data()+at,&v,sizeof(v)); }

void code(std::string& s, size_t at, std::initializer_list<int> b) { for(int i:b) s[at++] = char(i); }

/// a program with one section of code at 0x1000, the offset in the file is the address
std::string image(uint32_t base, uint32_t size, bool dll, uint32_t entry) {
  std::string f(size,'\0');
  put<uint16_t>(f,0,0x5A4D);  put<uint32_t>(f,0x3C,0x80);
  put<uint32_t>(f,0x80,0x4550); put<uint16_t>(f,0x84,0x014C); put<uint16_t>(f,0x86,1);
  put<uint16_t>(f,0x94,0xE0); put<uint16_t>(f,0x96,dll ? 0x2102 : 0x0102);
  put<uint16_t>(f,0x98,0x010B); put<uint32_t>(f,0xA8,entry); put<uint32_t>(f,0xB4,base);
  put<uint32_t>(f,0xD0,size); put<uint32_t>(f,0xD4,0x400); put<uint32_t>(f,0xF4,16);
  const size_t h = 0x98+0xE0;
  std::memcpy(f.data()+h,".text",5);
  put<uint32_t>(f,h+8,size-0x1000); put<uint32_t>(f,h+12,0x1000); put<uint32_t>(f,h+16,size-0x1000); put<uint32_t>(f,h+20,0x1000);
  put<uint32_t>(f,h+36,0x60000020);
  return f;
  }

/// the pieces of code that mods/union runs: "push attribute; call GetAttribute" for both attributes
std::string fakeExe() {
  std::string f = image(0x400000,0x43F000,false,0x1000);
  put<uint32_t>(f,0x43D7DC,0x6660E0);                      // OnDamage in the table of oCNpc
  const size_t data = 0x98+0xE0+40;                        // the variables of the engine: no bytes in the file
  put<uint16_t>(f,0x86,2); put<uint32_t>(f,0xD0,0x700000);
  std::memcpy(f.data()+data,".data",5);
  put<uint32_t>(f,data+8,0x700000-0x43F000); put<uint32_t>(f,data+12,0x43F000); put<uint32_t>(f,data+36,0xC0000080);
  const auto call = [&](uint32_t at) { f[at-0x400000] = char(0xE8); put<uint32_t>(f,at-0x400000+1,0x72FF20-(at+5)); };
  std::memset(f.data()+0x26AE50,0x90,0x40);
  code(f,0x26AE50,{0x8B,0x4F,0x08, 0x6A,0x04});            // mov ecx,[edi+8]; push 4
  call(0x66AE60);
  code(f,0x26AE65,{0x8B,0x4F,0x08, 0x6A,0x05});            // mov ecx,[edi+8]; push 5
  call(0x66AE7C);
  return f;
  }

enum Kind { CallSite, Function, Broken, Refuses, Endless, NoFriends, NeedsCore };

/// a plugin that adds 7 to an attribute
std::string fakeDll(Kind kind) {
  std::string f = image(0x10000000,0x2000,true,0x1000);
  size_t p = 0x1000;
  put<uint32_t>(f,0x98+96+40,0x1800); put<uint32_t>(f,0x98+96+44,12);   // the table of the addresses to move
  put<uint32_t>(f,0x1800,0x1000);     put<uint32_t>(f,0x1804,12);
  const auto store = [&](uint32_t at, uint32_t v) { code(f,p,{0xC7,0x05}); put<uint32_t>(f,p+2,at); put<uint32_t>(f,p+6,v); put<uint16_t>(f,0x1808,uint16_t(0x3000|(p+6-0x1000))); p += 10; };
  if(kind==CallSite)
    store(0x66AE61,0x10001100-0x66AE65);
  if(kind==Function || kind==Broken) {                     // a jump at the begin of GetAttribute
    code(f,p,{0xC6,0x05,0x20,0xFF,0x72,0x00,0xE9}); p += 7;
    store(0x72FF21,(kind==Broken ? 0x10001200 : 0x10001180)-0x72FF25);
    }
  if(kind==NoFriends)                                      // another function in the table of oCNpc
    store(0x83D7DC,0x10001240);
  if(kind==Endless) { code(f,p,{0xEB,0xFE}); p += 2; }
  code(f,p,{0xB8,kind==Refuses ? 0 : 1,0,0,0, 0xC2,0x0C,0x00});
  // push [esp+4]; mov eax,GetAttribute; call eax; add eax,7; ret 4
  code(f,0x1100,{0xFF,0x74,0x24,0x04, 0xB8,0x20,0xFF,0x72,0x00, 0xFF,0xD0, 0x83,0xC0,0x07, 0xC2,0x04,0x00});
  // the same through the rest of the function, after the jump
  code(f,0x1180,{0xFF,0x74,0x24,0x04, 0xB8,0x25,0xFF,0x72,0x00, 0xFF,0xD0, 0x83,0xC0,0x07, 0xC2,0x04,0x00});
  // calls a function of the engine that nobody answers
  // OnDamage(descriptor): mov eax,[esp+4]; push ecx; push ecx; mov ecx,[eax+8]; mov eax,GetAttitude; call eax; pop ecx;
  // cmp eax,3; je end; mov eax,OnDamage; jmp eax; end: ret 4
  code(f,0x1240,{0x8B,0x44,0x24,0x04, 0x51, 0x51, 0x8B,0x48,0x08, 0xB8,0xB0,0xFA,0x72,0x00, 0xFF,0xD0, 0x59, 0x83,0xF8,0x03, 0x74,0x07,
                 0xB8,0xE0,0x60,0x66,0x00, 0xFF,0xE0, 0xC2,0x04,0x00});
  code(f,0x1200,{0xB8,0x00,0x20,0x40,0x00, 0xFF,0xD0, 0xC2,0x04,0x00});
  return f;
  }

struct Hit { int type=4, str=50, dex=20, mode=3; int atr[3]={0,0,0}, val[3]={0,0,0}; bool weapon=true; };

int bonus(const Hit& h) {
  int out = h.str;
  ModHost::inst().filter("combat:attributes",[&](JSContext* ctx) {
    JSValue o = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx,o,"type",JS_NewInt32(ctx,h.type));
    JS_SetPropertyStr(ctx,o,"strength",JS_NewInt32(ctx,h.str));
    JS_SetPropertyStr(ctx,o,"dexterity",JS_NewInt32(ctx,h.dex));
    JS_SetPropertyStr(ctx,o,"weaponMode",JS_NewInt32(ctx,h.mode));
    JS_SetPropertyStr(ctx,o,"bonus",JS_NewInt32(ctx,out));
    JSValue w = JS_NULL;
    if(h.weapon) {
      JSValue a = JS_NewArray(ctx), v = JS_NewArray(ctx);
      for(uint32_t i=0; i<3; ++i) {
        JS_SetPropertyUint32(ctx,a,i,JS_NewInt32(ctx,h.atr[i]));
        JS_SetPropertyUint32(ctx,v,i,JS_NewInt32(ctx,h.val[i]));
        }
      w = JS_NewObject(ctx);
      JS_SetPropertyStr(ctx,w,"condAtr",a);
      JS_SetPropertyStr(ctx,w,"condValue",v);
      }
    JS_SetPropertyStr(ctx,o,"weapon",w);
    return o;
    },
    [&](JSContext* ctx, JSValueConst o) {
      JSValue v = JS_GetPropertyStr(ctx,o,"bonus");
      JS_ToInt32(ctx,&out,v);
      JS_FreeValue(ctx,v);
      });
  return out;
  }

/// a character for the script: the fields that the mod reads
const char* const npcScript = R"js(
globalThis.testNpc = (id, attitudes, extra) => Object.assign({ id, attitudes, isPlayer: false, strength: 50, dexterity: 20, health: 10, maxHealth: 10,
  weaponState: 0, instanceId: 100 + id, target: null, aiVar: i => 0, attitude(o) { return o.id in this.attitudes ? this.attitudes[o.id] : 2; } }, extra);
globalThis.player = testNpc(0, {}, { isPlayer: true });
Object.assign(player, { level: 7, experience: 15200, experienceNext: 18000, learningPoints: 10, mana: 5, maxMana: 5, talking: false });
globalThis.drawn = [];
globalThis.screen = {
  size: () => ({ width: 2400, height: 1080, gap: { x: 3400, y: 6500, width: 1392, height: 260 } }),
  textSize: (text, font) => ({ width: text.length * 55, height: 230 }),
  print: () => {}, draw: items => { drawn = items; if (globalThis.onDraw) onDraw(items); }
};
globalThis.input = { isDown: () => false };
globalThis.effects = { particles: () => true, add: () => 0, move: () => false, remove: () => false };
globalThis.items = { nearby: () => [], corpses: () => [] };
globalThis.world = { isPaused: () => false, name: () => "TEST.ZEN", symbol: n => n === "AIV_PARTYMEMBER" ? { index: 7, value: 15 } : null };
)js";

/// the wisp in a world of its own: things on the ground, a body, a room of a guild
const char* const wispScript = R"js(
const { createWisp } = require("./lib/wisp.js");
const check = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${what}: ${JSON.stringify(a)} is not ${JSON.stringify(b)}`); };
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const near = (list, radius, from) => list.map(i => ({ ...i, distance: far(i, from) })).filter(i => i.distance <= radius).sort((a, b) => a.distance - b.distance);
let ground, bodies, alive = new Map(), last = 0, said = [], bag = [], paused = false, settings = {}, defaults = {}, made = {}, refuse = 0;
const player = { valid: true, x: 0, y: 0, z: 0, rotation: 0, guild: 1, dead: false, unconscious: false, talking: false };
const game = {
    player,
    effects: {
        particles: (name, f) => { made[name] = f; return true; },
        add: (name, x, y, z, o) => { if (!(name in made)) return 0; if (o.loop !== false) alive.set(++last, { x, y, z, light: o.light || 0 }); return last; },
        move: (id, x, y, z) => alive.has(id) && !!Object.assign(alive.get(id), { x, y, z }),
        remove: id => alive.delete(id)
    },
    items: {
        nearby: (r, o) => near(ground, r, o).filter(i => (!o.category || (i.category & o.category) !== 0) && (o.rooms !== false || !i.room) && (!o.visible || !i.hidden)).slice(0, o.limit || 99),
        pickup: (index, o) => { const i = ground.find(i => i.index === index); if (i.instanceId === refuse || !o.fetched) return false; ground = ground.filter(x => x !== i); bag.push(i.name); return true; },
        corpses: (r, unconscious, o) => near(bodies, r, o).filter(b => b.loot.length > 0),
        lootCorpse: (id, instanceId, o) => { const b = bodies.find(b => b.id === id), i = b.loot.find(i => i.instanceId === instanceId); b.loot = b.loot.filter(x => x !== i); bag.push(i.name); return true; }
    },
    screen: { print: s => said.push(s), textSize: s => ({ width: s.length * 50, height: 200 }), size: () => ({ width: 1600, height: 900, gap: null }) },
    world: { isPaused: () => paused }
};
const source = "META { Parser = PFX; }; instance LIGHTSTAR_WISP(C_PARTICLEFX) { ppsvalue = 25; }; instance OGNIKKING(C_PARTICLEFX) { ppsvalue = 200; visname_s = \"AURA.TGA\"; velavg = 0.0001; };";
const wisp = createWisp({ game, value: (s, k) => k in settings ? settings[k] : null, seen: (id, v) => { defaults[id] = v; }, sources: () => [{ name: "P.D", text: source }], language: () => "pl", log: t => { throw new Error(t); } });
const run = ms => { let r = []; for (let t = 0; t < ms; t += 16) r = wisp.tick(16); return r; };
const thing = (index, name, x, category, extra) => ({ index, instanceId: 100 + index, name, count: 1, x, y: 10, z: 0, category, ...extra });
const one = () => { check("one wisp", alive.size, 1); return [...alive.values()][0]; };

check("defaults", [defaults["OGNIK.TakeWeapons"], defaults["OGNIK.TakeRooms"]], [1, 0]);
ground = [thing(1, "sword", 900, 2), thing(2, "key", 1500, 1, { count: 3 }), thing(3, "potion of the guard", 700, 128, { room: true }), thing(4, "behind a wall", 600, 1, { hidden: true }), thing(5, "far", 9000, 1)];
bodies = [{ id: 7, x: -800, y: 50, z: 0, loot: [{ instanceId: 50, name: "claw", count: 2 }, { instanceId: 51, name: "meat", count: 1 }] }];
check("asleep", [run(500), alive.size], [[], 0]);
wisp.key();
wisp.key();                                     // too fast
check("called", [wisp.isCalled(), said], [true, ["Ognik przywo\u0142any"]]);
wisp.tick(16);
check("behind the hero", [Math.round(one().x), Math.round(one().z), one().light], [-200, 0, 900]);
check("particles", made.OGNIKKING, { ppsvalue: 200, visname_s: "AURA.TGA", velavg: 0.0001 });
const text = run(9000);
check("text", text.map(i => [i.text, i.x]), [["Szukanie.", 7992 - 450]]);
check("bag", bag.slice().sort(), ["claw", "key", "meat", "sword"]);
check("said", said.includes("P\u0142omyk: claw x2") && said.includes("P\u0142omyk: key x3") && said.includes("P\u0142omyk: sword"), true);
check("near the hero", far(one(), { x: 0, y: 100, z: 0 }) < 215, true);

// the settings of the menu; what cannot be taken does not stop it
settings = { TakeRooms: 1, TakeWeapons: 0, Light: 0 };
refuse = 109;
ground.push(thing(8, "axe", 300, 2), thing(9, "stuck", 300, 1), thing(10, "gold", 400, 1));
bag = [];
run(4000);
check("settings", [bag.sort(), one().light], [["gold", "potion of the guard"], 0]);
ground = [];

// nothing in the pause and in a talk, the hero that goes far away has it at once
ground = [thing(11, "herb", 500, 32)];
player.talking = true; run(1000); check("talk", ground.length, 1); player.talking = false;
paused = true; run(1000); check("pause", ground.length, 1); paused = false;
run(1500); check("herb", ground.length, 0);
player.x = 20000; wisp.tick(16);
check("far", Math.round(one().x), 19800);
alive.clear(); wisp.tick(16);                  // another world
check("another world", Math.round(one().x), 19800);
wisp.call(false);
check("sent away", [run(100), alive.size, said[said.length - 1]], [[], 0, "Ognik odes\u0142any"]);
console.log("wisp: ok");
)js";

/// the calls that a plugin makes, at the addresses of Gothic 2
const char* const viewScript = R"js(
const { createViews } = require("./lib/views.js");
const { view } = require("./lib/engines.js").G2;
const f = view.functions;
const check = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${what}: ${JSON.stringify(a)} is not ${JSON.stringify(b)}`); };
if (!union.open()) throw new Error("no exe");
const string = s => { const p = union.alloc(20), t = union.alloc(64); union.str(t, s); union.u32(p + 8, t); return p; };
const text = p => union.str(union.u32(p + 8));
const display = { size: () => ({ width: 1600, height: 900 }), textSize: (t, font) => ({ width: t.length * 100, height: 200 }) };
const views = createViews({ union, view, text, makeText: (p, v) => union.u32(p + 8, union.u32(string(v) + 8)), display });
views.define();
const call = (name, self, ...a) => union.call(f[name], self, ...a);
const main = union.u32(view.screen);
check("table", union.u32(main), view.vtable);

const bar = union.alloc(view.size), number = union.alloc(4), color = union.alloc(4);
call("createAt", bar, 0, 0, 8191, 8191, 2);
check("size", [union.i32(bar + view.width), union.i32(bar + view.height)], [8192, 8192]);
call("setPos", bar, 1024, 4096);
call("setSize", bar, 4096, 2048);
call("insertBack", bar, string("bar_xp"));
union.u32(number, 3);
call("setBlend", bar, number);
call("setTransparency", bar, 128);
union.call(view.color, color, 1, 2, 3, 255);
check("color", union.u32(color), 0xFF010203);
call("setFontColor", bar, color);
call("print", bar, 4096, 0, string("LP: \u0142"));
call("printCXY", bar, string("ab"));
views.begin();
call("insertItem", main, bar, 0);
call("blit", bar);
call("removeItem", main, bar);
const picture = [
    { image: "BAR_XP.TGA", x: 1024, y: 4096, width: 4096, height: 2048, color: 0x80FFFFFF, add: true },
    { text: "LP: \u0142", font: "FONT_OLD_10_WHITE.TGA", x: 3072, y: 4096, color: 0xFF010203 },
    { text: "ab", font: "FONT_OLD_10_WHITE.TGA", x: 1024 + 1948, y: 4096 + 924, color: 0xFF010203 }];
check("drawn", views.end(), picture);

// a window that stays is drawn in every frame, the one in it is moved with it; the texts of the screen are for one frame
const inner = union.alloc(view.size);
call("createAt", inner, 0, 0, 4095, 4095, 2);
call("insertBack", inner, string("X.TGA"));
call("clear", bar);
call("insertItem", main, bar, 0);
call("insertItem", bar, inner, 0);
views.begin();
call("print", main, 10, 20, string("once"));
check("stays", views.end().map(i => [i.image || i.text, i.x, i.width || 0]), [["BAR_XP.TGA", 1024, 4096], ["X.TGA", 1024, 2048], ["once", 10, 0]]);
views.begin();
call("destroy", bar);
check("gone", views.end(), []);
check("pixels", call("nax", main, 4096), 800);
check("font", [call("fontY", main), call("fontSize", main, string("abc"))], [200, 300]);
console.log("views: ok");
)js";

/// a menu that a plugin brings, with what the real ones use: constants, prototypes, instances as functions, a namespace, "Old"
const char* const menuScript = R"d(
META
{
  Parser = Menu;
  After = zUnionMenu.d;
  Namespace = zTest;
};
// a comment, "text"
const int Start_PY = 1400; /* and another */
const string FontSmall = "font_old_10_white.tga";
var int Row;
func void Init() { FontSmall = MENU_FONT_SMALL; if (Row > 5) { Row = 0; } else { Row = Row + 1; }; };
prototype C_EMPTY_MENU(C_MENU) { Init(); C_MENU_DEF(); items[0] = ""; items[100] = "Union_menuitem_back"; flags = flags | MENU_SHOW_INFO; };
instance C_TEXT_BASE(C_MENU_ITEM_DEF) { posx = 400; posy = Start_PY; flags = flags | IT_EFFECTS_NEXT; onselaction[0] = SEL_ACTION_UNDEF; };
instance C_CHOICE_BASE(C_MENU_ITEM_DEF) { type = MENU_ITEM_CHOICEBOX; flags = flags & ~IT_SELECTABLE; };
instance MenuItem_Union_Auto_zTest(C_MENU_ITEM_DEF)
{
  text[0] = "Test plugin"; text[1] = "Configure it";
  onselaction[0] = SEL_ACTION_STARTMENU; onselaction_s[0] = "zTest:Menu_Opt";
};
instance Menu_Opt(C_EMPTY_MENU) { Menu_SearchItems("ZTEST:MENUITEM_OPT_*"); };
instance Menu_More(C_EMPTY_MENU) { items[0] = "zTest:MenuItem_Volume"; items[1] = "MenuItem_Volume_Slider"; };
instance MenuItem_Opt_Headline(C_MENU_ITEM_DEF) { flags = flags & ~IT_SELECTABLE; text[0] = "SETTINGS"; };
instance MenuItem_Opt_On(C_MENU_ITEM) { C_TEXT_BASE(); posy += 550 * 2; text[0] = Str_GetLocalizedString("a", "Bar", "Balken", "Pasek"); };
instance MenuItem_Opt_On_Choice(C_MENU_ITEM_DEF) { C_CHOICE_BASE(); onchgsetoption = "bBar"; onchgsetoptionsection = "zTest"; text[0] = Str_GetLocalizedString("-|-", "off|on", "aus|ein", "wy\xC5\x82|w\xC5\x82"); };
instance MenuItem_Opt_Mode(C_MENU_ITEM) { C_TEXT_BASE(); text[0] = "Mode"; text[1] = "one of them"; };
instance MenuItem_Opt_Mode_Choice(C_MENU_ITEM_DEF) { C_CHOICE_BASE(); onchgsetoption = "Mode"; onchgsetoptionsection = "zTest"; text[0] = "None|One|Two"; };
instance MenuItem_Opt_Link(C_MENU_ITEM_DEF) { text[0] = "More"; onselaction[0] = SEL_ACTION_STARTMENU; onselaction_s[0] = "zTest:Menu_More"; };
instance MenuItem_Opt_Page(C_MENU_ITEM_DEF) { C_TEXT_BASE(); oneventaction[1] = Act_Open; text[0] = "Open the page of the project"; };
func int Act_Open() { Open_Link("https://example.com"); return 0; };
instance MenuItem_Volume(C_MENU_ITEM_DEF) { C_TEXT_BASE(); text[0] = "Volume"; };
instance MenuItem_Volume_Slider(C_MENU_ITEM_DEF) { type = MENU_ITEM_SLIDER; onchgsetoption = "Volume"; onchgsetoptionsection = "zTest"; };
)d";

/// the page of the plugins in the options of the game, as "row | row"
std::string pageText(const char* language, MenuPage& page) {
  auto&      host  = ModHost::inst();
  const auto pages = host.menuPages();
  CHECK(pages.size()==1 && pages[0].label=="Pluginy");
  CHECK(host.viewMenu(pages[0],language,page));
  std::string s = page.title;
  for(auto& r:page.rows) {
    s += " | " + r.label;
    if(r.type==MenuRow::Switch || r.type==MenuRow::Choice)
      s += "=" + (r.value<0 ? std::string("?") : r.items.at(size_t(r.value)));
    if(r.type==MenuRow::Slider)
      s += "=" + std::to_string(int(r.value*100));
    }
  return s;
  }

void press(const MenuPage& page, const std::string& label, double value = 0) {
  auto& host = ModHost::inst();
  for(auto& r:page.rows)
    if(r.label==label)
      return host.changeMenu(host.menuPages().at(0),r.id,r.type,value);
  CHECK(false);
  }

/// a hit: both characters are expressions of JavaScript
bool isAllowed(const std::string& attacker, const std::string& victim) {
  bool out = true;
  ModHost::inst().filter("combat:hit",[&](JSContext* ctx) {
    JSValue o = JS_NewObject(ctx);
    const auto eval = [&](const std::string& e) { return JS_Eval(ctx,e.c_str(),e.size(),"test",JS_EVAL_TYPE_GLOBAL); };
    JS_SetPropertyStr(ctx,o,"attacker",eval(attacker));
    JS_SetPropertyStr(ctx,o,"victim",  eval(victim));
    JS_SetPropertyStr(ctx,o,"type",    JS_NewInt32(ctx,4));
    JS_SetPropertyStr(ctx,o,"allowed", JS_TRUE);
    return o;
    },
    [&](JSContext* ctx, JSValueConst o) {
      JSValue v = JS_GetPropertyStr(ctx,o,"allowed");
      out = JS_ToBool(ctx,v)!=0;
      JS_FreeValue(ctx,v);
      });
  return out;
  }

bool logged(const std::string& text) {
  for(auto& l:ModHost::inst().lines())
    if(l.text.find(text)!=std::string::npos)
      return true;
  return false;
  }

void processAlone() {
  using namespace Union;
  // wrong files do not break the host
  for(const std::string& f:{std::string(),std::string("MZ"),std::string(5000,'\xFF'),fakeExe().substr(0,0x2000)}) {
    bool failed = false;
    try { Vm vm; vm.loadExe(f); } catch(const Fault&) { failed = true; }
    CHECK(failed);
    }
  for(size_t at=0x80; at<0x1A0; ++at) {
    auto exe = fakeDll(CallSite);
    exe[at] = char(0xFF);
    try { Vm vm; vm.loadExe(fakeExe()); vm.load("A.DLL",exe); } catch(const Fault&) {}
    }
  // the memory of the heap is given again
  GuestMem  mem;
  GuestHeap heap(mem,0x20000000,0x10000);
  const auto a = heap.alloc(0x4000), b = heap.alloc(0x4000), c = heap.alloc(0x8000);
  CHECK(a!=0 && b!=0 && c!=0 && heap.alloc(16)==0);
  heap.free(a); heap.free(c); heap.free(b);
  CHECK(heap.alloc(0x10000)==0x20000000);
  }

}

int main(int argc, char** argv) {
  CHECK(argc>1);
  processAlone();

  const fs::path root = fs::temp_directory_path()/"og-union-test";
  std::error_code ec;
  fs::remove_all(root,ec);
  fs::create_directories(root/"mods");
  fs::copy(fs::path(argv[1])/"mods"/"union",root/"mods"/"union",fs::copy_options::recursive);

  auto& host = ModHost::inst();
  std::string                       exe = fakeExe();
  std::map<std::string,std::string> dll;
  host.setGame("G2");
  host.addRoot(root/"mods");
  host.setDataDir(root/"data");
  host.unionExe     = [&](std::string& f) { f = exe; return !f.empty(); };
  host.unionPlugins = [&] { std::vector<ModHost::UnionFile> r; for(auto& d:dll) r.push_back({d.first,"test"}); return r; };
  host.unionRead    = [&](const std::string& n, std::string& f) { auto i = dll.find(n); if(i==dll.end()) return false; f = i->second; return true; };
  host.binder       = [](JSContext* ctx, Scripting::Mod&) { JS_FreeValue(ctx,JS_Eval(ctx,npcScript,std::strlen(npcScript),"npc",JS_EVAL_TYPE_GLOBAL)); };
  host.unionFile    = [](const std::string&, std::string&) { return false; };
  host.scan();
  auto* mod = host.find("union");
  CHECK(mod!=nullptr);
  const auto restart = [&](std::map<std::string,std::string> d) { dll = std::move(d); host.clearLog(); CHECK(host.reset(*mod)); };

  // nothing is changed without plugins
  restart({});
  CHECK(bonus({})==50);

  // a CALL in the middle of the engine
  restart({{"SITE.DLL",fakeDll(CallSite)}});
  CHECK(logged("SITE.DLL: works (1/1 hooks)"));
  CHECK(bonus({})==57);

  // a hook at the begin of a function
  restart({{"FUNCTION.DLL",fakeDll(Function)}});
  CHECK(logged("FUNCTION.DLL: works"));
  CHECK(bonus({})==57);

  // another function in the table of the virtual functions: a friend is not hurt, others are
  CHECK(isAllowed("testNpc(1,{2:3})","testNpc(2,{})"));
  restart({{"FRIENDS.DLL",fakeDll(NoFriends)}});
  CHECK(logged("FRIENDS.DLL: works (1/1 hooks)"));
  CHECK(!isAllowed("testNpc(1,{2:3})","testNpc(2,{})"));
  CHECK(isAllowed("testNpc(1,{2:0})","testNpc(2,{})"));
  CHECK(bonus({})==50);

  // the menu of the options: the list, the page of a plugin with its settings, a page inside of it
  std::map<std::string,std::string> script;
  host.unionScripts = [&] { std::vector<ModHost::UnionFile> r; for(auto& s:script) r.push_back({s.first,s.first=="ZZ_OTHER.D" ? "other" : "test"}); return r; };
  {
  auto plain = host.unionRead;
  host.unionRead = [&](const std::string& n, std::string& f) { auto i = script.find(n); if(i!=script.end()) { f = i->second; return true; } return plain(n,f); };
  script = {{"ZTEST_MENU.D",menuScript},{"ZZ_OTHER.D","META { Parser = Menu; Namespace = zTest; }; instance MenuItem_Union_Auto_zTest(C_MENU_ITEM_DEF) { text[0] = \"Other\"; onselaction[0] = SEL_ACTION_STARTMENU; onselaction_s[0] = \"Menu_Opt\"; };"},{"BROKEN.D","META { Parser = Menu; }; instance ;"},{"GAME.D","META { Parser = Game; }; func void X() {};"}};
  restart({{"SITE.DLL",fakeDll(CallSite)}});
  MenuPage page;
  CHECK(pageText("pl",page)=="Pluginy | Test plugin" && !page.back && page.rows[0].hint=="dzia\xC5\x82" "a");
  press(page,"Test plugin");
  CHECK(pageText("pl",page)=="Test plugin | W\xC5\x82\xC4\x85" "czona=tak | Pasek=? | Mode=? | More" && page.back);
  CHECK(page.rows[2].hint=="one of them");
  press(page,"Pasek",1);
  press(page,"Mode",2);
  CHECK(pageText("en",page)=="Test plugin | Enabled=yes | Bar=on | Mode=Two | More");
  press(page,"More");
  CHECK(pageText("en",page)=="More | Volume=0" && page.back);
  press(page,"Volume",0.5);
  CHECK(pageText("en",page)=="More | Volume=50");
  host.changeMenu(host.menuPages()[0],"back",MenuRow::Button,0);
  press((pageText("en",page),page),"Enabled",0);
  CHECK(pageText("en",page)=="Test plugin | Enabled=no | Apply now | Bar=on | Mode=Two | More");
  const auto before = host.menuRevision();
  press(page,"Apply now");
  host.tick(16);
  CHECK(host.menuRevision()!=before && pageText("en",page)=="Pluginy | Test plugin" && page.rows[0].hint=="off");
  CHECK(bonus({})==50);
  press(page,"Test plugin");
  press((pageText("en",page),page),"Enabled",1);
  CHECK(logged("BROKEN.D: line 1") && !logged("GAME.D"));
  script.clear();
  host.unionRead = plain;
  }

  // plugins that fail: the game goes on, the other plugin works
  restart({{"A.DLL",fakeDll(Refuses)},{"B.DLL","rubbish"},{"SITE.DLL",fakeDll(CallSite)}});
  CHECK(logged("A.DLL: failed") && logged("B.DLL: failed") && logged("SITE.DLL: works"));
  CHECK(bonus({})==57);

  restart({{"zBinkFix.dll","rubbish"}});
  CHECK(logged("unneeded"));

  // the program of the game is missing or is another one
  exe.clear();
  restart({{"SITE.DLL",fakeDll(CallSite)}});
  CHECK(logged("Gothic2.exe is missing") && bonus({})==50);
  exe = image(0x400000,0x43F000,false,0x1000);
  restart({{"SITE.DLL",fakeDll(CallSite)}});
  CHECK(logged("not the one") && bonus({})==50);
  host.stop(*mod);
  CHECK(bonus({})==50);

  // the windows of the interface (zCView): a plugin makes one, puts a picture and texts in it and draws it
  std::ofstream(root/"mods"/"union"/"index.js",std::ios::binary) << viewScript;
  exe = fakeExe();
  restart({});
  CHECK(logged("views: ok"));
  host.stop(*mod);
  std::ofstream(root/"mods"/"union"/"index.js",std::ios::binary) << wispScript;
  restart({});
  CHECK(logged("wisp: ok"));
  host.stop(*mod);
  fs::copy_file(fs::path(argv[1])/"mods"/"union"/"index.js",root/"mods"/"union"/"index.js",fs::copy_options::overwrite_existing);

  // the wisp is made by the mod: it works without the program of the game, and it is called from the page of the plugin
  exe.clear();
  restart({{"UNION_WISP_H.DLL","not read"}});
  CHECK(logged("UNION_WISP_H.DLL: works") && logged("Gothic2.exe is missing"));
  {
  MenuPage page;
  pageText("pl",page);
  press(page,"UNION_WISP_H");
  CHECK(pageText("pl",page)=="UNION_WISP_H | W\xC5\x82\xC4\x85" "czona=tak | Przywo\xC5\x82" "any=nie | \xC5\x9Awieci w ciemno\xC5\x9B" "ci=tak");
  press(page,"Przywo\xC5\x82" "any",1);
  press(page,"\xC5\x9Awieci w ciemno\xC5\x9B" "ci",0);
  CHECK(pageText("en",page)=="UNION_WISP_H | Enabled=yes | Called=yes | Shines in the dark=no");
  host.emit("tick",[](JSContext* ctx) { return JS_NewObject(ctx); });
  press(page,"Enabled",0);
  CHECK(pageText("en",page)=="UNION_WISP_H | Enabled=no | Apply now | This plugin has no settings");
  press(page,"Enabled",1);
  }
  exe = fakeExe();

  // Shw32.dll next to the exe is the core of Union for the plugins that need it
  if(argc>3)
    dll.clear();
  const std::string core = argc>2 ? slurp(fs::path(argv[2]).parent_path()/"Shw32.dll") : std::string();
  host.unionRead = [&](const std::string& n, std::string& f) {
    if(n=="SHW32.DLL") { f = core; return !f.empty(); }
    auto i = dll.find(n); if(i==dll.end()) return false; f = i->second; return true;
    };
  if(argc>3 && fs::path(argv[2]).filename()=="GothicMod.exe")
    host.setGame("G1");
  for(int i=3; i<argc; ++i) {
    exe = slurp(argv[2]);
    restart({{fs::path(argv[i]).filename().string(),slurp(argv[i])}});
    host.emit("tick",[](JSContext* ctx) { return JS_NewObject(ctx); });
    for(auto& l:host.lines())
      if(l.source=="union")
        std::printf("%s\n",l.text.c_str());
    const Hit strong, quick{4,50,20,3,{5,0,0},{30,0,0},true}, both{4,50,20,3,{4,5,0},{30,30,0},true}, fist{2,50,20,1,{},{},false};
    std::printf("  strength 50, dexterity 20: a weapon of strength %d, of dexterity %d, of both %d, fists %d\n",bonus(strong),bonus(quick),bonus(both),bonus(fist));
    }
  const auto frame = [&] { host.emit("tick",[](JSContext* ctx) { return JS_NewObject(ctx); }); };
  if(argc>4) {
    // all of them together, and what a frame costs
    std::map<std::string,std::string> all;
    for(int i=3; i<argc; ++i)
      all[fs::path(argv[i]).filename().string()] = slurp(argv[i]);
    exe = slurp(argv[2]);
    restart(all);
    frame();
    std::printf("together:\n");
    for(auto& l:host.lines())
      if(l.source=="union")
        std::printf("%s\n",l.text.c_str());
    const auto t = std::chrono::steady_clock::now();
    for(int i=0; i<200; ++i)
      frame();
    std::printf("  a frame: %.3f ms\n",std::chrono::duration<double,std::milli>(std::chrono::steady_clock::now()-t).count()/200);
    }
  if(argc>3) {
    host.logSink = {};
    const auto say = [](const char* what, bool v) { std::printf("  %s: %s\n",what,v ? "hurts" : "nothing"); };
    say("player -> friend in the party",isAllowed("player.attitudes={5:3}; player.weaponState=3; player","testNpc(5,{0:3},{aiVar:i=>i===15?1:0})"));
    say("player -> friend",isAllowed("player.attitudes={6:3}; player","testNpc(6,{0:3},{})"));
    say("player -> enemy",isAllowed("player.attitudes={7:0}; player","testNpc(7,{0:0},{})"));
    say("friend -> player",isAllowed("testNpc(8,{0:3},{weaponState:3})","player"));
    say("enemy -> player",isAllowed("testNpc(9,{0:0},{weaponState:3})","player"));
    say("friend -> enemy",isAllowed("testNpc(8,{9:0},{weaponState:3})","testNpc(9,{8:0},{})"));
    for(auto& l:host.lines())
      if(l.source=="union" && l.text.find("is off")!=std::string::npos)
        std::printf("%s\n",l.text.c_str());
    }
  std::printf("union_test: ok\n");
  return 0;
  }
