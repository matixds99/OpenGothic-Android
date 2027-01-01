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
  // zSTRING::zSTRING(char const*): the text stays where it is, at +8 (mov eax,[esp+4]; mov [ecx+8],eax; mov eax,ecx; ret 4)
  code(f,0x10C0,{0x8B,0x44,0x24,0x04, 0x89,0x41,0x08, 0x89,0xC8, 0xC2,0x04,0x00});
  return f;
  }

enum Kind { CallSite, Function, Broken, Refuses, Endless, NoFriends, NeedsCore, Attitude, Loadscreen, CanUse, Equip, ChangeAttribute, Hostile, Damage, Trade,
            EquipArmor, Unequip, RemoveWeapon, RemoveStuck };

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
  if(kind==Attitude) {                                     // a jump at the begin of oCNpc::GetAttitude
    code(f,p,{0xC6,0x05,0xB0,0xFA,0x72,0x00,0xE9}); p += 7;
    store(0x72FAB1,0x10001300-0x72FAB5);
    }
  if(kind==Loadscreen) {                                   // a jump at the begin of oCGame::OpenLoadscreen
    code(f,p,{0xC6,0x05,0x90,0x26,0x6C,0x00,0xE9}); p += 7;
    store(0x6C2691,0x10001340-0x6C2695);
    }
  if(kind==CanUse) {                                       // a jump at the begin of oCNpc::CanUse
    code(f,p,{0xC6,0x05,0xB0,0x19,0x73,0x00,0xE9}); p += 7;
    store(0x7319B1,0x10001460-0x7319B5);
    }
  if(kind==Equip) {                                        // a jump at the begin of oCNpc::EquipItem
    code(f,p,{0xC6,0x05,0xC0,0x23,0x73,0x00,0xE9}); p += 7;
    store(0x7323C1,0x10001480-0x7323C5);
    }
  if(kind==EquipArmor) {                                   // a jump at the begin of oCNpc::EquipArmor
    code(f,p,{0xC6,0x05,0x90,0xA4,0x73,0x00,0xE9}); p += 7;
    store(0x73A491,0x10001580-0x73A495);
    }
  if(kind==Unequip) {                                      // a jump at the begin of oCNpc::UnequipItem
    code(f,p,{0xC6,0x05,0xC0,0x26,0x73,0x00,0xE9}); p += 7;
    store(0x7326C1,0x100015C0-0x7326C5);
    }
  if(kind==RemoveWeapon) {                                 // a jump at the begin of oCNpc::EV_RemoveWeapon
    code(f,p,{0xC6,0x05,0x20,0xDB,0x74,0x00,0xE9}); p += 7;
    store(0x74DB21,0x100015D0-0x74DB25);
    }
  if(kind==RemoveStuck) {                                  // the same, to a hook that never ends the message
    code(f,p,{0xC6,0x05,0x20,0xDB,0x74,0x00,0xE9}); p += 7;
    store(0x74DB21,0x100015E0-0x74DB25);
    }
  if(kind==Hostile) {                                      // a jump at the begin of oCNpc::IsHostile
    code(f,p,{0xC6,0x05,0x70,0xF8,0x72,0x00,0xE9}); p += 7;
    store(0x72F871,0x10001520-0x72F875);
    }
  if(kind==Trade) {                                        // a jump at the begin of oCInformationManager::OnTradeBegin (__fastcall)
    code(f,p,{0xC6,0x05,0x60,0x2E,0x66,0x00,0xE9}); p += 7;
    store(0x662E61,0x10001560-0x662E65);
    }
  if(kind==Damage) {                                       // a jump at the begin of oCNpc::OnDamage_Hit
    code(f,p,{0xC6,0x05,0x10,0x66,0x66,0x00,0xE9}); p += 7;
    store(0x666611,0x10001540-0x666615);
    }
  if(kind==ChangeAttribute) {                              // a jump at the begin of oCNpc::ChangeAttribute
    code(f,p,{0xC6,0x05,0x60,0xFF,0x72,0x00,0xE9}); p += 7;
    store(0x72FF61,0x10001500-0x72FF65);
    }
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
  // GetAttitude(other): the original, then a neutral one is hostile:
  // push [esp+4]; mov eax,GetAttitude+5; call eax; cmp eax,2; jne end; xor eax,eax; end: ret 4
  code(f,0x1300,{0xFF,0x74,0x24,0x04, 0xB8,0xB5,0xFA,0x72,0x00, 0xFF,0xD0, 0x83,0xF8,0x02, 0x75,0x02, 0x31,0xC0, 0xC2,0x04,0x00});
  // OpenLoadscreen(gameStart, world): the original with the same arguments, then its own picture in load_screen:
  // push ecx; 6 x push [esp+1C]; mov ecx,[esp+18]; mov eax,OpenLoadscreen+5; call eax; pop ecx; mov eax,[ecx+80]; test eax,eax; jz end;
  // push picture; mov ecx,eax; mov eax,zCView::InsertBack; call eax; end: ret 18
  code(f,0x1340,{0x51, 0xFF,0x74,0x24,0x1C, 0xFF,0x74,0x24,0x1C, 0xFF,0x74,0x24,0x1C, 0xFF,0x74,0x24,0x1C, 0xFF,0x74,0x24,0x1C, 0xFF,0x74,0x24,0x1C,
                 0x8B,0x4C,0x24,0x18, 0xB8,0x95,0x26,0x6C,0x00, 0xFF,0xD0, 0x59, 0x8B,0x81,0x80,0x00,0x00,0x00, 0x85,0xC0, 0x74,0x0E,
                 0x68,0x00,0x14,0x00,0x10, 0x89,0xC1, 0xB8,0x30,0x61,0x7A,0x00, 0xFF,0xD0, 0xC2,0x18,0x00});
  // CanUse(item): the original, then every item can be used: push [esp+4]; mov eax,CanUse+5; call eax; mov eax,1; ret 4
  code(f,0x1460,{0xFF,0x74,0x24,0x04, 0xB8,0xB5,0x19,0x73,0x00, 0xFF,0xD0, 0xB8,0x01,0x00,0x00,0x00, 0xC2,0x04,0x00});
  // EquipItem(item): nothing is put on, the original is not called: ret 4
  code(f,0x1480,{0xC2,0x04,0x00});
  // ChangeAttribute(attribute, value): the original with twice the value:
  // mov eax,[esp+8]; add eax,eax; push eax; push [esp+8]; mov eax,ChangeAttribute+5; call eax; ret 8
  code(f,0x1500,{0x8B,0x44,0x24,0x08, 0x01,0xC0, 0x50, 0xFF,0x74,0x24,0x08, 0xB8,0x65,0xFF,0x72,0x00, 0xFF,0xD0, 0xC2,0x08,0x00});
  // IsHostile(other): everybody is an enemy, the original is not asked: mov eax,1; ret 4
  code(f,0x1520,{0xB8,0x01,0x00,0x00,0x00, 0xC2,0x04,0x00});
  // OnDamage_Hit(descriptor): twice the first damage, then the original:
  // mov eax,[esp+4]; shl dword [eax+2C],1; push eax; mov eax,OnDamage_Hit+5; call eax; ret 4
  // OnTradeBegin(): no trade, the original is not called: xor eax,eax; ret
  code(f,0x1560,{0x31,0xC0, 0xC3});
  code(f,0x1540,{0x8B,0x44,0x24,0x04, 0xD1,0x60,0x2C, 0x50, 0xB8,0x15,0x66,0x66,0x00, 0xFF,0xD0, 0xC2,0x04,0x00});
  // EquipArmor(item) does the work itself, as a plugin may: an armor (oCItem::HasFlag(ITM_CAT_ARMOR), the flags at +158) with an instance
  // (+330) that the character can use (oCNpc::CanUse, which the plugin calls itself) is put on by oCNpc::EquipItem, the original is not
  // called: push ecx; mov eax,[esp+8]; test dword [eax+158],10; jz end; cmp dword [eax+330],0; jle end; push eax; push eax;
  // mov eax,CanUse; call eax; test eax,eax; pop eax; jz end; mov ecx,[esp]; push eax; mov eax,EquipItem; call eax; end: pop ecx; ret 4
  code(f,0x1580,{0x51,0x8B,0x44,0x24,0x08,0xF7,0x80,0x58,0x01,0x00,0x00,0x10,0x00,0x00,0x00,0x74,0x22,0x83,0xB8,0x30,0x03,0x00,0x00,0x00,
                 0x7E,0x19,0x50,0x50,0xB8,0xB0,0x19,0x73,0x00,0xFF,0xD0,0x85,0xC0,0x58,0x74,0x0B,0x8B,0x0C,0x24,0x50,0xB8,0xC0,0x23,0x73,0x00,
                 0xFF,0xD0,0x59,0xC2,0x04,0x00});
  // UnequipItem(item): the original is not called: ret 4
  code(f,0x15C0,{0xC2,0x04,0x00});
  // EV_RemoveWeapon(message): the original, its result: push [esp+4]; mov eax,EV_RemoveWeapon+5; call eax; ret 4
  code(f,0x15D0,{0xFF,0x74,0x24,0x04, 0xB8,0x25,0xDB,0x74,0x00, 0xFF,0xD0, 0xC2,0x04,0x00});
  // EV_RemoveWeapon(message): never done, the original is not called: xor eax,eax; ret 4
  code(f,0x15E0,{0x31,0xC0, 0xC2,0x04,0x00});
  // the zSTRING of the picture: the text at +8
  put<uint32_t>(f,0x1408,0x10001420); put<uint32_t>(f,0x140C,18);
  std::memcpy(f.data()+0x1420,"LOADING_HOOKED.TGA",19);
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
globalThis.testNpc = (id, attitudes, extra) => Object.assign({ id, attitudes, isPlayer: false, strength: 50, dexterity: 20, health: 10, maxHealth: 10, mana: 0, maxMana: 0,
  weaponState: 0, instanceId: 100 + id, target: null, aiVar: i => 0, attitude(o) { return o.id in this.attitudes ? this.attitudes[o.id] : 2; } }, extra);
globalThis.player = testNpc(0, {}, { isPlayer: true });
Object.assign(player, { level: 7, experience: 15200, experienceNext: 18000, learningPoints: 10, mana: 5, maxMana: 5, talking: false });
globalThis.drawn = [];
globalThis.screen = {
  size: () => ({ width: 2400, height: 1080, gap: { x: 3400, y: 6500, width: 1392, height: 260 } }),
  textSize: (text, font) => ({ width: text.length * 55, height: 230 }),
  hasImage: () => false, print: () => {}, draw: items => { drawn = items; if (globalThis.onDraw) onDraw(items); }
};
globalThis.input = { isDown: () => false };
globalThis.effects = { particles: () => true, add: () => 0, move: () => false, remove: () => false };
globalThis.hud = { configure: o => { globalThis.configured = o; }, refreshLabels: () => {} };
globalThis.savegame = { get: (k, d) => d, set: () => true, age: () => 0, quickLoad: () => {} };
globalThis.inventory = { configure: () => {}, list: () => {}, marks: () => {}, button: () => {}, message: () => {}, panel: () => {}, search: () => {}, refresh: () => {} };
globalThis.touch = { fastForward: v => { globalThis.fast = v; }, speed: () => 1, toggleSpeed: () => {}, buttons: b => { globalThis.modButtons = b; } };
globalThis.uiOut = []; globalThis.uiPress = "";
globalThis.ui = { tab: (t, f) => { globalThis.unionTab = f; }, fontSize: () => 10, width: () => 1000, textWidth: s => s.length * 5, sameLine: () => {}, separator: () => {}, spacing: () => {}, setNextWidth: () => {},
  withColor: (c, f) => f(), withId: (i, f) => f(), button: l => l.endsWith(`##tab ${uiPress}`), checkbox: (l, v) => { uiOut.push(l); return v; }, inputText: (l, v) => { uiOut.push(`${l}:${v}`); return v; },
  text: s => uiOut.push(s), textWrapped: s => uiOut.push(s), textColored: (c, s) => uiOut.push(s) };
globalThis.tts = { start: () => {}, stop: () => {}, speak: () => true };
globalThis.rules = { configure: o => { globalThis.ruled = { ...globalThis.ruled, ...o }; } };
globalThis.focus = { get: () => null, items: () => [], loot: () => null, unlock: () => false, keyUsed: () => false };
globalThis.npcs = { nearby: () => [] };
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

/// the small plugins: lib/addons
const char* const addonsScript = R"js(
const { createSettings, rowsOf, valueOf } = require("./lib/addons/common.js");
const all = ["rules", "hackchest", "quickloot", "markitems", "miscutils", "torch", "speech", "bassmusic"].flatMap(n => require(`./lib/addons/${n}.js`));
const check = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${what}: ${JSON.stringify(a)} is not ${JSON.stringify(b)}`); };
const settings = {}, defaults = {};
let rule = {}, said = [], kept = {}, bag = {}, inFocus = null, chest = [], icons = null, unlocked = 0, overlays = [], playing = [], shift = false, spoken = [], torches = [], used = true;
const hero = {
    valid: true, dead: false, weaponState: 0, weaponItem: "ITMW_1H", strength: 30, dexterity: 40, mana: 10, maxMana: 60, x: 0, y: 0, z: 0, torch: false, skill: 0,
    get overlays() { return overlays; }, animation: () => playing, addOverlay: n => { overlays = [...overlays, n]; return true; }, removeOverlay: n => { overlays = overlays.filter(o => o !== n); },
    play: () => true, talent: () => hero.skill, itemCount: i => bag[i] || 0, hasItem: i => (bag[i] || 0) > 0, addItem: (i, n) => { bag[i] = (bag[i] || 0) + n; },
    removeItem: (i, n) => { bag[i] -= n; if (bag[i] <= 0) delete bag[i]; }, setMana: n => { hero.mana = n; }, setTorch: on => { hero.torch = on; return true; }
};
const thing = i => ({ instance: i, name: i.toLowerCase(), count: bag[i] || 1, category: i.startsWith("ITWR") ? 64 : 2, useFunction: i.startsWith("ITWR") ? `USE${i}` : "" });
const game = {
    player: hero, rules: { configure: o => { rule = { ...rule, ...o }; } }, input: { isDown: () => shift }, effects: { add: () => 1, sound: () => { } }, inventory: { icons: i => { icons = i; } },
    items: { nearby: () => [], corpses: () => [], removeTorches: r => { torches.push(r); return 0; } }, savegame: { get: (k, d) => k in kept ? kept[k] : d, set: (k, v) => { kept[k] = v; } },
    tts: { start: () => { }, stop: () => { }, speak: (t, o) => { spoken.push([t, o.female]); } },
    screen: { hasImage: () => true, size: () => ({ width: 1600, height: 800, gap: null }), textSize: () => ({ width: 10, height: 200 }), preload: () => { } },
    world: { isPaused: () => false, symbol: n => n === "NPC_TALENT_PICKLOCK" ? { index: 1, value: 5 } : null },
    focus: { get: () => inFocus, unlock: () => { ++unlocked; inFocus.locked = false; return true; }, keyUsed: () => used, items: own => own ? Object.keys(bag).map(thing) : chest.map(thing),
        loot: () => { const got = chest.map(thing); chest = []; return got; } }
};
function make(file, gothic = "G2") {
    const def = all.find(d => d.file === file);
    const s = createSettings({ defaults: def.defaults, value: (section, key) => { const id = `${section.toUpperCase()}.${key}`; return id in settings ? settings[id] : null; }, seen: (id, v) => { defaults[id] = v; } });
    return { def, s, run: def.create({ game, gothic, settings: s, language: () => "pl", say: t => said.push(t) }) };
}
const last = () => said[said.length - 1];

const splash = make("SPLASHDAMAGE.DLL");
check("splash", rule, { splashTargets: -1, splashDamage: 0.1 });
check("rows", rowsOf(splash.def.table, splash.s, "pl", "SPLASHDAMAGE.DLL").map(r => [r.id, r.label, r.value, r.items[r.value]]),
    [["addon SPLASHDAMAGE.DLL|SplashDamage|splashTargets", "Dodatkowe cele", 0, "wszystkie"], ["addon SPLASHDAMAGE.DLL|SplashDamage|damageMultiplier", "Obra\u017cenia dodatkowych cel\u00f3w", 0, "10%"]]);
settings["SPLASHDAMAGE.damageMultiplier"] = valueOf(splash.def.table, "SplashDamage", "damageMultiplier", 2); splash.run.apply();
check("more damage", rule.splashDamage, 0.5);
make("FREEAIM.DLL"); make("SOUNDDIALOGFOCUS.DLL");
check("aim and sound", [rule.freeAim, rule.aimImage, rule.talkVolume], [true, "RETICLECIRCLE.TGA", 0.15]);

const jump = make("UNIONPLUGIN_ACROBATICSWITCH_V3.DLL").run;
jump.tick(200); check("a normal jump", overlays, []);
jump.press(); jump.tick(200); check("the other jump", [overlays, jump.buttons()[0].on], [["HUMANS_JUMPSWITCH.MDS"], true]);
playing = [["S_JUMP", 10]]; jump.press(); jump.tick(200); check("in the air", overlays.length, 1);
playing = []; jump.tick(200); check("back", overlays, []);

// the locks: a code of 6 needs 30
const hack = make("HACKCHEST.DLL").run;
const lock = extra => { inFocus = { kind: "mob", name: "Skrzynia", container: true, door: false, locked: true, lock: 6, key: "", hasKey: false, empty: false, scheme: "CHESTBIG", ...extra }; };
lock(); hack.tick(200);
check("buttons", hack.buttons().map(b => [b.id, b.on]), [["strength", true], ["dexterity", true], ["mana", true]]);
hack.press("strength"); hack.tick(500); check("not yet", unlocked, 0); hack.tick(500); check("strength", [unlocked, last()], [1, "Zamek otwarty."]);
lock({ lock: 9 }); hack.press("strength"); hack.tick(2000); check("too weak", [unlocked, last()], [1, "Potrzebujesz 45 si\u0142y, \u017ceby to otworzy\u0107."]);
lock(); hack.press("dexterity"); check("the talent", last(), "Nie znam si\u0119 na otwieraniu zamk\u00f3w.");
hero.skill = 1; hack.press("dexterity"); check("a lockpick", last(), "Potrzebuj\u0119 wytrychu.");
bag.ITKE_LOCKPICK = 2; hack.press("dexterity"); hack.tick(2000); check("dexterity", [unlocked, bag.ITKE_LOCKPICK], [2, 1]);
lock(); hack.press("mana"); hack.tick(2000); check("magic", [unlocked, hero.mana], [3, 5]);
lock({ lock: 0, key: "ITKE_X" }); hack.tick(200); hack.press("strength"); check("a key", [hack.buttons().length, last()], [0, "Potrzebuj\u0119 w\u0142a\u015bciwego klucza."]);
lock(); hero.weaponState = 3; hack.press("strength"); check("a weapon in the hand", last(), "Schowaj bro\u0144."); hero.weaponState = 0;
lock(); hack.press("strength"); lock({ name: "Drzwi" }); hack.tick(2000); check("another lock", unlocked, 3);

const loot = make("UNION_QUICKLOOT.DLL").run;
lock(); chest = ["ITMI_GOLD", "ITFO_APPLE"]; loot.tick(200); check("locked", loot.buttons(), []);
lock({ locked: false }); loot.tick(200); check("open", loot.buttons().map(b => b.slot), [4]);
loot.press(); const lines = loot.tick(300); check("taken", lines.map(l => l.text), ["+ itmi_gold x1", "+ itfo_apple x1"]);
check("one under the other", lines[0].y < lines[1].y, true);
loot.tick(100); for (let i = 0; i < 50; ++i) loot.tick(100); check("gone", loot.tick(100), []);

bag = { ITWR_MAP: 1, ITMI_GOLD: 10 }; chest = []; inFocus = null;
const marks = make("ZMARKITEMS.DLL").run;
marks.tick(600); check("unread", icons.map(i => [i.image, i.instances, i.own, i.behind]), [["GREENBOOK.TGA", ["ITWR_MAP"], false, false]]);
marks.used("USEITWR_MAP"); marks.tick(600); check("read", icons, []);
bag.ITMI_GOLD = 20; bag.ITFO_APPLE = 1; marks.tick(600);
check("new", icons.map(i => [i.image, i.instances, i.box]), [["ARROWUP.TGA", ["ITMI_GOLD"], [4200, 1200, 6800, 3800]], ["GREENPLUS.TGA", ["ITFO_APPLE"], [3900, 900, 7100, 4100]]]);
marks.closed(); check("looked at", icons, []);

const misc = make("ZMISCUTILS.DLL").run;
check("misc", [rule.newTopicFirst, rule.skipTalk, rule.stepsFree, rule.hourSeconds, rule.lastOverlays], [true, true, true, 0, ["HUMANS_SPRINT.MDS"]]);
const nameOf = item => { const e = { kind: "item", item }; misc.focus(e); return e.name; };
check("names", [nameOf({ name: "Z\u0142oto", description: "Moneta", count: 99, category: 1 }), nameOf({ name: "Zw\u00f3j", description: "Ognista strza\u0142a", count: 1, category: 512 }), nameOf({ name: "Miecz", description: "x", count: 1, category: 2 })],
    ["Z\u0142oto (x99)", "Ognista strza\u0142a", undefined]);
settings["ZMISCUTILS.RemoveKeys"] = 1; bag = { ITKE_1: 1 };
lock({ key: "ITKE_1", hasKey: true, lock: 0 }); misc.tick(300); inFocus.locked = false; misc.tick(300); check("the key opens more", bag.ITKE_1, 1);
used = false; misc.tick(300); check("the key is gone", [bag.ITKE_1, last()], [undefined, "Usuni\u0119to klucz: itke_1"]);

bag = { ITLSTORCH: 2 }; const torch = make("ZTORCHCONTROL.DLL").run;
torch.tick(1100); check("torches", [torch.buttons()[0].on, torches], [false, [5000]]);
torch.press(); torch.tick(100); check("lit", [hero.torch, bag.ITLSTORCH], [true, 1]);
hero.torch = false; hero.weaponState = 6; torch.tick(100); hero.x = 9000; hero.weaponState = 0; torch.tick(100); check("after the teleport", bag.ITLSTORCH, 2);
torch.tick(100); hero.x = 0; torch.tick(100); check("once", bag.ITLSTORCH, 2);

// the tab Union: a tab for every plugin
const { createTab, titleOf } = require("./lib/tab.js");
{
    let out = [], rows = 1, press = "", check1 = null, kept = "", off = [], sent = [];
    const ui = { fontSize: () => 10, width: () => 300, textWidth: s => s.length * 5, sameLine: () => { --rows; }, separator() { }, spacing() { }, setNextWidth() { }, withColor: (c, f) => f(), withId: (i, f) => f(),
        button: l => { ++rows; out.push(l.split("##")[0]); return l.endsWith(`##tab ${press}`); }, checkbox: (l, v) => { out.push(`${l}=${v}`); return l === check1 ? !v : v; }, inputText: (l, v) => { out.push(`${l}:${v}`); return l === check1 ? "7" : v; },
        text: s => out.push(s), textWrapped: s => out.push(s), textColored: (c, s) => out.push(s) };
    const list = [{ name: "ZMARKITEMS.DLL", state: "works", detail: "" }, { name: "HACKCHEST.DLL", state: "works", detail: "d" }, { name: "DMUSIC8.DLL", state: "unneeded", detail: "music" }, { name: "HEDIN_UNION_SUMMONPLUGIN.DLL", state: "part", detail: "" }];
    const draw = createTab({ ui, plugins: () => list, message: () => "", isOff: n => off.includes(n), setOff: (n, v) => { if (v) off.push(n); }, change: (id, v) => sent.push([id, v]), keep: { get: () => kept, set: n => { kept = n; } },
        optionsOf: p => p.name === "HACKCHEST.DLL" ? [{ id: "A.b", key: "b", kind: "float", normal: 5, value: 5 }] : [] });
    const frame = () => { out = []; rows = 0; draw(); return out; };
    check("tabs", frame(), ["[ zMarkItems ]", "HackChest", "SUMMONPLUGIN", "Not needed (1)", "ZMARKITEMS.DLL=true", "works"]);
    check("rows of tabs", rows, 2);
    press = "HACKCHEST.DLL"; frame(); press = ""; check("the chosen one", frame().slice(4), ["HACKCHEST.DLL=true", "works", "d", "Settings", "b:5"]);
    check1 = "b"; frame(); check("a setting", sent, [["A.b", 7]]);
    check1 = "HACKCHEST.DLL"; frame(); check1 = null; check("off", frame().slice(4), ["Reset the mod Union in the tab Mods to use the change.", "HACKCHEST.DLL=false", "off"]);
    kept = "Not needed"; check("the rest", frame().slice(5), ["DMUSIC8.DLL=true", "not needed", "music"]);
    kept = "GONE.DLL"; check("a plugin that is gone", frame()[0], "[ zMarkItems ]");
}

const speech = make("MSAPISYNTHDIALOGS.DLL").run;
speech.line({ text: "a", recorded: true, voice: 3 }); speech.line({ text: "b", recorded: false, voice: 3 }); check("only without a recording", spoken, [["b", false]]);
settings["MSAPISYNTHDIALOGS.Synth"] = 2; settings["MSAPISYNTHDIALOGS.Gender"] = 0; speech.line({ text: "c", recorded: true, voice: 3, player: false }); check("all", spoken[1], ["c", true]);
console.log("addons: ok");
)js";

/// zUtilities: the colors of the names, the labels, the numbers of the damage
const char* const toolsScript = R"js(
const { createTools, labelOf, lockColor, translate } = require("./lib/tools.js");
const check = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${what}: ${JSON.stringify(a)} is not ${JSON.stringify(b)}`); };
const RED = 0xFF0000, ORANGE = 0xFFB400, GREEN = 0x00FF00, CYAN = 0x33EBFF, WHITE = 0xFFFFFF, GRAY = 0xAFAFAF, PALE = 0xAFFFAF, YELLOW = 0xFFC864, OPEN = 0x1EDC1E;
const constants = { AIV_PARTYMEMBER: 15, AIV_ATTACKREASON: 1, AIV_NPCSAWPLAYERCOMMIT: 2, AIV_NPCSAWPLAYERCOMMITDAY: 3, AIV_CRIMEABSOLUTIONLEVEL: 4, AIV_DROPDEADANDKILL: 5,
    NPCTYPE_FRIEND: 1, CRIME_MURDER: 4, GIL_MIL: 2, ABSOLUTIONLEVEL_CITY: 9, GIL_MEATBUG: 30, USEBOOK_S1: null, USEOLDBOOK: null };
let configured = null, speedOn = null, fastNow = 1, kept = {}, refreshed = 0, near = [], killed = [], sounds = [], age = 0;
const hero = { id: 1, valid: true, isPlayer: true, dead: false, weaponState: 0, guild: 1, damageType: 4, x: 0, y: 0, z: 0, ammo: { instance: "ITRWARROW", count: 7, crossbow: false } };
const settings = {};
let preloaded = null;
const make = gothic => createTools({ gothic, language: () => "pl", seen: () => { }, value: (s, k) => k in settings ? settings[k] : null, game: {
    player: hero, npcs: { nearby: () => near }, effects: { sound: n => sounds.push(n) }, touch: { fastForward: o => { speedOn = o; }, speed: () => fastNow, toggleSpeed: () => { } },
    hud: { configure: o => { configured = o; }, refreshLabels: () => { ++refreshed; } },
    savegame: { get: (k, d) => k in kept ? kept[k] : d, set: (k, v) => { kept[k] = v; }, age: () => age, quickLoad: () => { } },
    screen: { size: () => ({ width: 1600, height: 800, gap: null }), textSize: s => ({ width: s.length * 100, height: 200 }), hasImage: n => n === "ICON_CLOCK.TGA", preload: n => { preloaded = n; } },
    world: { isPaused: () => false, time: () => ({ day: 10, hour: 9, minute: 5 }), symbol: n => n in constants ? { index: 1, value: constants[n] } : null }
} });
let next = 100;
/// attitudes: with the temporary one, the permanent one, the one of the guilds
const npc = (a, extra = {}, aiv = {}) => ({ id: ++next, isPlayer: false, dead: false, bodyEmpty: false, state: "ZS_TALK", target: null, npcType: 0, guild: 5, maxHealth: 100, protection: [0, 10, 25, 0, 0, 0, -1, 0],
    attitude: () => a[0], permAttitude: () => a[1], guildAttitude: () => a[2], canPickpocket: () => true, flags: () => 0, aiVar: i => aiv[i] || 0, ...extra });
const seen = (tools, who) => { const e = { kind: "npc", npc: who }; tools.focus(e); return e; };

const g1 = make("G1");
check("preloaded", preloaded, ["ICON_CLOCK.TGA"]);
check("a bandit", seen(g1, npc([0, 0, 0])).color, RED);
check("Diego", seen(g1, npc([2, 2, 2], { npcType: 1 })).color, GREEN);
check("a friend", seen(g1, npc([3, 3, 2])).color, GREEN);
check("a friendly guild", seen(g1, npc([2, 2, 3])).color, PALE);
check("a companion", seen(g1, npc([3, 3, 3], {}, { 15: 1 })).color, CYAN);
check("nobody", seen(g1, npc([2, 2, 2])).color, WHITE);
check("beats the hero", seen(g1, npc([1, 2, 2], { state: "ZS_Attack", target: hero })).color, ORANGE);
check("kills the hero", seen(g1, npc([2, 2, 2], { state: "ZS_Attack", target: hero }, { 1: 3 })).color, RED);
check("dead", [seen(g1, npc([0, 0, 0], { dead: true })).color, seen(g1, npc([0, 0, 0], { dead: true, bodyEmpty: true })).color], [WHITE, GRAY]);
check("no stealing in Gothic 1", seen(g1, npc([2, 2, 2])).nameIcons, undefined);
const g2 = make("G2");
check("a witness", seen(g2, npc([2, 2, 2], { guild: 2 }, { 2: 3, 3: 9, 4: 9 })).color, ORANGE);
check("a paid crime", seen(g2, npc([2, 2, 2], { guild: 2 }, { 2: 3, 3: 9, 4: 8 })).color, WHITE);
check("an old crime", seen(g2, npc([2, 2, 2], { guild: 2 }, { 2: 3, 3: 2, 4: 9 })).color, WHITE);
check("angry", seen(g2, npc([1, 2, 2])).color, ORANGE);
check("the purse", seen(g2, npc([2, 2, 2])).nameIcons.map(i => i.image), ["LABEL_MONEY.TGA"]);
settings.ColorNpcs = 0;
check("no color", seen(g2, npc([0, 0, 0])).color, null);
delete settings.ColorNpcs;

// the protections
check("no fight", seen(g1, npc([0, 0, 0])).barIcons, []);
hero.weaponState = 3;
check("the sword", seen(g1, npc([0, 0, 0])).barIcons.map(i => [i.image, i.text]), [["DMGICON_EDGE.TGA", "25"]]);
settings.ShowTargetProtection = 2;
check("all", seen(g1, npc([0, 0, 0])).barIcons.map(i => i.text), ["25", "10", "ODP"]);
check("immortal", seen(g1, npc([0, 0, 0], { flags: () => 2 })).barIcons.map(i => i.image), ["ICON_PROTECTIONS.TGA"]);

// chests, things, books
const lock = o => lockColor({ locked: true, key: false, hasKey: false, pick: false, container: true, empty: false, ...o });
check("locks", [lock({ locked: false }), lock({ locked: false, empty: true }), lock({ key: true }), lock({ key: true, hasKey: true }), lock({ pick: true }), lock({})], [OPEN, GRAY, 0xFF1414, 0xC800C8, 0xFFAF00, 0x4B4B4B]);
const item = (tools, o) => { const e = { kind: "item", item: { dropped: false, mine: false, foreignRoom: false, watched: true, ...o } }; tools.focus(e); return e.color; };
check("things", [item(g1, {}), item(g1, { watched: false }), item(g2, {}), item(g2, { foreignRoom: true }), item(g2, { foreignRoom: true, mine: true })], [YELLOW, WHITE, WHITE, YELLOW, WHITE]);
const book = () => { const e = { kind: "mob", scheme: "BOOK", useFunction: "USEBOOK_S1" }; g1.focus(e); return e.color; };
check("a new book", book(), OPEN);
g1.used("USEBOOK_S0"); g1.used("USEBOOK_S1");
check("a known book", [book(), kept.read, refreshed], [WHITE, ["USEBOOK_S1"], 1]);

// labels
const label = (o, more = {}) => labelOf({ instance: "ITMI_X", category: 1, flags: 0, damageType: 0, condition: 4, magicCircle: 0, wear: 0, material: 0, gold: false, useFunction: "", ...o },
    { missionFirst: false, isGothic2: true, constant: n => n in constants ? constants[n] : null, isRead: f => f === "KNOWN", ...more })[0];
check("labels", [label({ category: 2, damageType: 4, flags: 1 << 14 }), label({ category: 2, damageType: 4, flags: 1 << 17 }), label({ category: 2, damageType: 2, flags: 1 << 15 }), label({ category: 4, flags: 1 << 19 }), label({ category: 8, flags: 1 << 20 }),
    label({ category: 0x80000000, flags: 1 << 11 }), label({ category: 32, instance: "ITPL_HEALTH_HERB_01" }), label({ category: 32, material: 5 }), label({ category: 128 }), label({ category: 512, flags: 1 << 21 }), label({ category: 64 }), label({ instance: "ITKE_CHEST" }), label({ gold: true }), label({ useFunction: "X" })],
    ["WPN_SWORD", "WPN_AXE_2H", "WPN_MACE", "WPN_BOW", "MUN_CROSSBOW", "RING", "FOOD_HERB", "FOOD_DRINK", "POTION", "SPELL", "DOCS", "KEY", "MONEY", "USABLE"]);

// the numbers of the damage
hero.weaponState = 0;
settings.SaveReminder = -1;
const victim = npc([0, 0, 0]), hit = o => g1.damage({ attacker: hero, victim, value: 20, type: 4, critical: false, height: 180, x: 1, y: 2, z: 3, ...o });
hit({}); hit({ type: 8, critical: true }); hit({ victim: hero }); hit({ attacker: npc([0, 0, 0]) }); hit({ attacker: npc([3, 3, 3], {}, { 15: 1 }), value: 0 });
let drawn = g1.tick(600);
check("damage", drawn.map(i => [i.text || i.image, (i.color & 0xFFFFFF).toString(16)]), [["20", "f0dcc2"], ["DMGICON_EDGE.TGA", "f0dcc2"], ["20", "e74c3c"], ["DMGICON_FIRE.TGA", "e74c3c"], ["0", "949088"], ["DMGICON_EDGE.TGA", "949088"]]);
check("in the world", [drawn[0].world.x, drawn[0].world.y > 200, drawn[1].width * 2 - drawn[1].height < 1, drawn[0].color >>> 24], [1, true, true, 255]);
for (let i = 0; i < 20; ++i) drawn = g1.tick(100);
check("gone", drawn, []);

// the lines at the side
fastNow = 2.5;
Object.assign(settings, { ShowGameTime: 1, ShowMunitionAmount: 1, UseTimeMultiplier: 1, SaveReminder: 5, StatusBarValueMode: 3, PrintQuickSaveLoadInfo: 1 });
g1.apply();
age = 367000;
check("lines", g1.tick(16).map(i => i.text || i.image), ["ICON_CLOCK.TGA", "9:05 x2.5", "LABEL_MUN_BOW.TGA", "7", "ICON_CLOCK.TGA", "06:07"]);
check("configured", [configured.barValues, configured.saveText, speedOn], [3, "Gra zapisana.", null]);

// a meatbug is stepped on, but not by a hero who stands
near = [{ id: 7, guild: 30, dead: false, x: 10, y: 0, z: 0, flags: () => 0, kill(by) { killed.push(by.id); near = []; } }];
g1.tick(100); g1.tick(100);
check("stands", killed, []);
hero.x = 30; g1.tick(100);
check("steps", [killed, sounds.length], [[1], 1]);
check("Polish", translate({ key: "ColorNpcs", label: "ColorNpcs", hint: "x", items: ["Off", "On"] }, "pl"), { key: "ColorNpcs", label: "Kolory imion", hint: "wr\u00f3g czerwony, przyjaciel zielony", items: ["wy\u0142.", "w\u0142."] });
console.log("tools: ok");
)js";

/// Union_XP_Bar: the pictures that the plugin itself has drawn at the same screen
const char* const barScript = R"js(
const { createXpBar } = require("./lib/xpbar.js");
const check = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${what}: ${JSON.stringify(a)} is not ${JSON.stringify(b)}`); };
let gap = null, settings = {}, hero = { level: 2, experience: 2000, experienceNext: 3000, learningPoints: 10, talking: false };
const defaults = {};
const bar = createXpBar({ player: () => hero, chosen: (s, k) => settings[k], seen: (id, v) => { defaults[id] = v; },
    display: { size: () => ({ width: 1600, height: 900, gap }), textSize: s => ({ width: s.length * 55, height: 230 }) } });
const near = (a, b) => typeof a === "number" ? Math.abs(a - b) <= 1.5 : a === b;
function picture(what, expected) {
    bar.apply();
    const now = bar.tick(16).filter(i => i.color !== 0xFF000000).map(i => i.image ? [i.image, i.x, i.y, i.width, i.height] : [i.text, i.x, i.y, i.color.toString(16)]);
    if (now.length !== expected.length || !now.every((r, i) => r.every((v, k) => near(v, expected[i][k])))) check(what, now, expected);
}
const twice = texts => [...texts, ...texts];
const bars = [["BAR_BACK_XP.TGA", 1100, 8000, 1000, 100], ["BAR_XP.TGA", 1150, 8015, 300, 75]];
picture("the corner", [...bars, ...twice([["500/1500 (33%)", 1215, 7656, "ffffffff"], ["LVL: 2", 2150, 7936, "ffffffff"], [" LP: 10", 2480, 7936, "ffffffff"]])]);
settings = { bNeedShowsLevelAndLPNearXP: 1, bShowTextPercent: 0, bNeedTexturesG3: 1 };
picture("near", [["G3_" + bars[0][0], ...bars[0].slice(1)], ["G3_" + bars[1][0], ...bars[1].slice(1)], ...twice([["500/1500", 1380, 7656, "ffffffff"], ["LVL: 2", 1000, 7656, "ffffffff"], ["LP: 10", 1870, 7656, "ffffffff"]])]);
settings = { bNeedShowsLevelAndLP: 0, bShowTextDigits: 0, bShowTextPercent: 0 };
picture("only the bar", bars);
settings = {};
gap = { x: 3400, y: 6500, width: 1392, height: 260 };
picture("a phone", [["BAR_BACK_XP.TGA", 3442, 6500, 1308, 260], ["BAR_XP.TGA", 3507, 6539, 392, 195], ...twice([["500/1500 (33%)", 3595.5, 6051.5, "ffffffff"], ["LVL: 2", 3534, 6481, "ffffffff"], ["LP: 10", 4229, 6481, "ffffffff"]])]);
const black = bar.tick(16).filter(i => i.color === 0xFF000000);
check("the outline", [black.length, bar.tick(16).filter(i => i.text).every(i => i.scale === 1.3)], [24, true]);
settings = { bTextOutline: 0, textSizePercent: 100 }; bar.apply();
check("without it", [bar.tick(16).length, bar.tick(16)[2].scale], [8, 1]);
settings = {}; bar.apply();
const text = () => bar.tick(16)[2].text;
Object.assign(hero, { experience: 2999 });
check("more", text(), "1499/1500 (99%)");
Object.assign(hero, { level: 3, experience: 3000, experienceNext: 5000 });
check("a level", text(), "0/2000 (0%)");
// scripts with levels of their own: the last level is the begin, as soon as it was seen
Object.assign(hero, { level: 4, experience: 5100, experienceNext: 5200 });
check("other scripts", text(), "100/200 (50%)");
hero.talking = true; check("a talk", bar.tick(16), []); hero.talking = false;
bar.key(); check("the key is off", bar.tick(16).length > 0, true);
settings = { enableHideMode: 1 }; check("hidden", bar.tick(16), []);
bar.key(); check("shown", bar.tick(16).length > 0, true);
hero = null; check("no world", bar.tick(16), []);
check("defaults", [defaults["UNION_XP_BAR.bShowTextDigits"], bar.options().length], [true, 25]);
console.log("bar: ok");
)js";

/// Union_Adv_Inventory: the categories, the lists, the buttons
const char* const bagsScript = R"js(
const { createInventory, categoryOf, translate } = require("./lib/inventory.js");
const check = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${what}: ${JSON.stringify(a)} is not ${JSON.stringify(b)}`); };
const all = id => true;
const cat = (instance, category, flags = 0, has = all) => categoryOf({ instance, category, flags }, has);
check("categories", [cat("ITMW_1H_SWORD", 2, 1 << 14), cat("ITMW_2H_SWORD", 2, 1 << 16), cat("ITMW_2H_AXE", 2, 1 << 17), cat("ITRW_BOW", 4), cat("ITRW_ARROW", 8), cat("ITAR_VLK", 16), cat("ITWR_MAP_NEWWORLD", 64), cat("ITWR_LETTER", 64),
    cat("ITPO_HEALTH", 128), cat("ITFO_APPLE", 32), cat("ITFO_BEER", 1), cat("ITKE_CHEST", 1), cat("ITSE_GOLDPOCKET", 1), cat("ITAT_WOLFFUR", 1), cat("ITRU_TELEPORTCITY", 512), cat("ITRU_FIREBOLT", 512), cat("ITSC_LIGHT", 512), cat("ITRI_RING", 0x80000000), cat("ITMI_GOLD", 1), cat("ITMI_X", 1, 1 << 12)],
    ["WEAPON_1H", "WEAPON", "WEAPON", "BOWS", "BOWS", "ARMOR", "MAPS", "DOC", "POTIONS", "FOOD", "FOOD", "KEYS", "BOXES", "TROPHY", "MAGIC_RUNES", "RUNE", "RUNE", "MAGIC", "OTHER", "QUESTS"]);
check("without a category", [cat("ITMW_1H_SWORD", 2, 0, id => id !== "WEAPON_1H"), cat("ITMI_X", 1, 1 << 12, id => id !== "QUESTS")], ["WEAPON", "OTHER"]);

let conf = null, lists = {}, marks = [], on = {}, message = "", panel = null, refreshed = 0, searched = 0, saved = {}, kept = {}, settings = {}, loaded = [];
const inventory = { configure: o => { conf = o; }, list: (id, l) => { lists[id] = l; }, marks: l => { marks = l; }, button: (id, v) => { on[id] = v; }, message: t => { message = t; }, panel: p => { panel = p; }, search: () => { ++searched; }, refresh: () => { ++refreshed; } };
const bags = createInventory({ gothic: "G1", phone: true, language: () => "pl", seen: () => { }, value: (s, k) => k in settings ? settings[k] : null,
    game: { inventory, savegame: { get: (k, d) => k in saved ? saved[k] : d, set: (k, v) => { saved[k] = v; } }, screen: { preload: l => { loaded = l; } } },
    keep: { get: (k, d) => k in kept ? kept[k] : d, set: (k, v) => { kept[k] = v; } } });
check("configured", [conf.categories.length, conf.categories[0].id, conf.categories[1].all, conf.side, conf.tips, conf.slot, conf.slotEquippedSelected, conf.buttons.map(b => b.id)],
    [20, "CAT_LAST", true, false, false, "INV_ARCH_SLOT.TGA", "INV_NEW_SLOT_ADV_H_SELECT.TGA", ["favorite", "search", "category", "history"]]);
check("a name", conf.categories[4], { id: "WEAPON_1H", name: "Bro\u0144 jednor\u0119czna", image: "INV_1H_WEAPONS_NOT_SELECT.TGA", selected: "INV_1H_WEAPONS_SELECT.TGA", all: false });
check("preloaded", loaded.includes("INV_STAR_SELECT.TGA") && loaded.every(n => n.endsWith(".TGA")), true);
const ask = (instance, category = 1) => { const e = { instance, category, flags: 0 }; bags.category(e); return e.id; };

// favourites
bags.select({ instance: "ITFO_APPLE" });
bags.button({ button: "favorite", instance: "ITFO_APPLE", name: "Jab\u0142ko" });
check("a favourite", [lists.FAVORITE, on.favorite, kept["G1 favorites"]], [["ITFO_APPLE"], true, ["ITFO_APPLE"]]);
bags.button({ button: "favorite", instance: "ITFO_APPLE", name: "" });
check("not any more", [lists.FAVORITE, on.favorite], [[], false]);

// another category for an item
bags.button({ button: "category", instance: "ITFO_APPLE", name: "Jab\u0142ko" });
check("choose", [message, on.category], ["Jab\u0142ko: wybierz kategori\u0119", true]);
let tap = { category: "CUSTOM_1", instance: "ITFO_APPLE", allowed: true };
bags.tab(tap);
check("chosen", [tap.allowed, lists.CUSTOM_1, message, refreshed, ask("ITFO_APPLE", 32)], [false, ["ITFO_APPLE"], "", 1, "CUSTOM_1"]);
tap = { category: "FOOD", allowed: true }; bags.tab(tap);
check("a tap of the tab", tap.allowed, true);
bags.button({ button: "category", instance: "ITFO_APPLE", name: "x" });
bags.tab({ category: "ALL", allowed: true });
check("back", [lists.CUSTOM_1, ask("ITFO_APPLE", 32)], [[], "FOOD"]);
bags.button({ button: "category", instance: "ITFO_APPLE", name: "x" });
bags.select({ instance: "ITFO_BEER" });
check("another item", [message, on.category], ["", false]);

// the latest items, the marks, the history
bags.changed({ items: [{ instance: "ITMI_NUGGET", name: "Ruda", count: 50, gold: true }, { instance: "ITKE_A", name: "Klucz", count: 1, gold: false }] });
bags.changed({ items: [{ instance: "ITMI_NUGGET", name: "Ruda", count: -20, gold: true }, { instance: "ITAT_CLAW", name: "Pazury", count: 2, gold: false }] });
check("latest", [lists.CAT_LAST, marks], [["ITAT_CLAW", "ITKE_A"], ["ITAT_CLAW", "ITKE_A"]]);
bags.select({ instance: "ITKE_A" });
check("looked at", [lists.CAT_LAST, marks], [["ITAT_CLAW", "ITKE_A"], ["ITAT_CLAW"]]);
bags.button({ button: "history", instance: "", name: "" });
check("history", panel.map(c => c.map(l => l.text)), [["Dodano", "Pazury x2", "Ruda x50", "Klucz"], ["Usuni\u0119to / wydano", "Ruda x20"]]);
bags.button({ button: "history", instance: "", name: "" });
check("closed", [panel, on.history], [null, false]);
bags.button({ button: "search", instance: "" });
check("search", searched, 1);
for (let i = 0; i < 30; ++i) bags.changed({ items: [{ instance: `ITMI_${i}`, name: "x", count: 1, gold: false }] });
check("limits", [lists.CAT_LAST.length, marks.length, saved["inventory in"].length], [15, 10, 12]);

// the settings
settings = { texturesMode: 0, bVerticalLayoutCategories: 1, bNeedShowNewItems: 0, categoriesOrder: "weapon | FOOD|nothing|FOOD", CustomName1: "Moje" };
bags.apply();
check("settings", [conf.categories.map(c => c.id), conf.slot, conf.side, conf.newText, marks], [["ALL", "WEAPON", "FOOD", "OTHER"], "", true, "", []]);
check("an old sword", ask("ITMW_1H_SWORD", 2), "WEAPON");
check("rows", [translate({ key: "bAllowShowMouseCursor" }, "pl"), translate({ key: "texturesMode", label: "x" }, "pl").items.length, translate({ key: "Other" }, "pl")], [null, 5, { key: "Other" }]);
console.log("bags: ok");
)js";

/// a function that a plugin gives to the scripts, and a variable of the scripts that it changes. The code is written by hand:
/// f(int n) { count += n; return n*2+1; }
const char* const externalScript = R"js(
const { createSymbols } = require("./lib/symbols.js");
const { createExternals } = require("./lib/externals.js");
const { parser } = require("./lib/engines.js").G2;
const check = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${what}: ${JSON.stringify(a)} is not ${JSON.stringify(b)}`); };
if (!union.open()) throw new Error("no exe");
const string = s => { const p = union.alloc(20), t = union.alloc(64); union.str(t, s); union.u32(p + 8, t); return p; };
const text = p => { const t = union.u32(p + 8); return t === 0 ? "" : union.str(t); };
const setText = (p, v) => union.u32(p + 8, union.u32(string(v) + 8));
const table = { COUNT: { index: 7, name: "COUNT", type: 2, count: 1, flags: 0, address: 0, offset: 0, result: 0 }, LIST: { index: 8, name: "LIST", type: 2, count: 3, flags: 0, address: 0, offset: 0, result: 0 },
    // as in the compiled scripts: "instance self(C_NPC);" has no elements
    SELF: { index: 9, name: "SELF", type: 7, count: 0, flags: 1, address: 58, offset: 0, result: 0 }, ITMI_GOLD: { index: 10, name: "ITMI_GOLD", type: 7, count: 0, flags: 1, address: 900, offset: 0, result: 0 },
    ADD: { index: 20, name: "ADD", type: 5, count: 2, flags: 2, address: 0, offset: 0, result: 2 }, "ADD.A": { index: 21, name: "ADD.A", type: 2, count: 1, flags: 0 }, "ADD.B": { index: 22, name: "ADD.B", type: 3, count: 1, flags: 0 } };
const called = [], failed = [], roles = { 9: { name: "Ogr" } };
const scripts = { symbol: k => Object.values(table).find(s => s.index === k || s.name === k) || null, text: () => null, instance: (i, c) => { if (c === undefined) return roles[i] || null; roles[i] = c; return true; }, call: (i, ...a) => { called.push([i, ...a]); return 9; } };
const engine = require("./lib/tables.js").G2;
const answer = (name, part, fn) => { for (const [at, args, sig] of engine.functions[name]) if (sig.includes(part)) union.define(at, args < 0 ? { args: -args - 1, cdecl: true } : { args }, fn); };
const objects = { character: p => p === 0x5000 ? { name: "Ogr" } : p === 0x6000 ? { name: "Diego" } : undefined, npcObject: c => c.name === "Ogr" ? 0x5000 : 0x6000, collectAll() { }, again() { }, collectOf() { }, later() { } };
const symbols = createSymbols({ union, scripts, answer, objects, makeText: setText, setText, textOf: text, parserPtr: parser.object, callFunc: parser.callFunc });
const externals = createExternals({ union, parser, objects, symbols, textOf: text, setText, owner: () => "T.DLL", failed: (...a) => failed.push(a[1]) });
symbols.define();
externals.define();

union.pull();
const count = union.call(0x7938D0, parser.object, string("Count"));
check("a variable", [union.i32(count + 0x18), union.u32(count + 0x20) >> 12 & 15], [5, 2]);
const list = union.call(0x7938C0, parser.object, 8);
check("an array", union.ints(union.u32(list + 0x18), 3), [0, 0, -4]);
// who SELF is: a plugin keeps it, makes somebody else SELF and gives it back (RX_CallOnDead of New Balance). Nobody came back when it was not read
const self = union.call(0x7938D0, parser.object, string("Self")), was = union.u32(self + 0x1C);
check("SELF", was, 0x5000);
union.call(0x794870, parser.object, string("SELF"), 0x6000);
check("another SELF", [roles[9].name, union.u32(self + 0x1C)], ["Diego", 0x6000]);
union.call(0x794870, parser.object, string("SELF"), was);
check("SELF again", roles[9].name, "Ogr");
roles[9] = { name: "Diego" };
symbols.pull();
check("SELF of the next call", union.u32(self + 0x1C), 0x6000);
check("an instance that is nobody", union.u32(union.call(0x7938D0, parser.object, string("ItMi_Gold")) + 0x1C), 0);
check("not there", union.call(0x7938D0, parser.object, string("Other")), 0);

const code = union.alloc(128), n = union.alloc(4);
const bytes = [0x68, n, 0xB9, parser.object, 0xB8, parser.takeInt, [0xFF, 0xD0], 0xA1, n, [0x01, 0x05], count + 0x18, [0x8D, 0x44, 0x00, 0x01, 0x50], 0xB9, parser.object, 0xB8, parser.giveInt, [0xFF, 0xD0, 0x31, 0xC0, 0xC3]];
let at = code;
for (const b of bytes) if (Array.isArray(b)) for (const x of b) union.u8(at++, x); else if (b < 256) union.u8(at++, b); else { union.u32(at, b); at += 4; }
union.call(parser.defineExternal, 0, parser.object, string("Double"), code, 2, 2, 0);
union.call(parser.defineExternal, 0, parser.object, string("Broken"), 0x10, 0, 0);
check("the functions", externals.list().map(e => [e.name, e.result, e.types]), [["DOUBLE", 2, [2]], ["BROKEN", 0, []]]);
check("its value", [externals.run("DOUBLE", [20]), externals.run("DOUBLE", [-1]), externals.run("NOBODY", [])], [41, -1, undefined]);
check("one that fails", [externals.run("BROKEN", []), externals.run("BROKEN", []), failed, externals.count("T.DLL"), externals.used("T.DLL")], [undefined, undefined, ["BROKEN"], 1, 1]);
// a function of the scripts that a plugin calls: a text is on the stack itself
check("a call of the scripts", [union.u32(union.call(parser.callFunc, 0, parser.object, 20, 3, 0, 0, union.u32(string("abc") + 8), 3, 3)), called], [9, [[20, 3, "abc"]]]);
// what the plugins cost: nothing is measured before it is turned on and after it is turned off
check("not measured", union.measure(true), null);
union.call(0x7938D0, parser.object, string("Count"));
union.call(0x7938D0, parser.object, string("Self"));
const cost = union.measure(false), asked = cost.by.find(([a]) => a === 0x7938D0);
check("measured", [asked[1], cost.instructions > 0, cost.answers >= 2, cost.ms >= 0 && asked[2] >= 0], [2, true, true, true]);
check("not measured any more", union.measure(false), null);
// the variables of a character: the game's go to the plugin, what the plugin has changed goes to the game, a word that nobody has changed stays
const npc = { vars: 1 }, vars = union.alloc(16);
check("followed back before the first time", union.follow(vars, npc, 4, true), 0);
check("followed", [union.follow(vars, npc, 4), union.ints(vars, 4)], [4, [1, 2, 3, 4]]);
union.u32(vars + 4, 20);
check("a word of the plugin stays", [union.follow(vars, npc, 4), union.i32(vars + 4)], [0, 20]);
check("it goes to the game once", [union.follow(vars, npc, 4, true), union.follow(vars, npc, 4, true)], [1, 0]);
union.follow(vars);
check("as new", union.follow(vars, npc, 4), 4);
check("the game has it", union.i32(vars + 4), 20);
check("nobody", union.follow(vars, {}, 4), null);
{
    const other = { vars: 2 }, at = union.alloc(400), game = Array.from({ length: 100 }, (_, i) => i), kept = new Map();
    const js = () => { const now = game.slice(0, 100), old = kept.get(at); for (let i = 0; i < now.length; ++i) if (old === undefined || old[i] !== now[i]) union.u32(at + i * 4, now[i]); kept.set(at, now);
        const mem = union.ints(at, 100), o = kept.get(at); for (let i = 0; i < mem.length; ++i) if (mem[i] !== o[i]) o[i] = mem[i]; };
    const time = f => { const t = Date.now(); for (let i = 0; i < 20000; ++i) f(); return (Date.now() - t) / 20; };
    const a = time(js), b = time(() => { union.follow(at, other, 100); union.follow(at, other, 100, true); });
    console.log(`the variables of a character there and back: ${a} us in JavaScript, ${b} us in the app`);
}
console.log("externals: ok");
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

std::string evaluate(const std::string& code) {
  bool ok  = false;
  auto ret = ModHost::inst().evaluate(*ModHost::inst().find("union"),code,ok);
  if(ok && ret.size()>1 && ret.front()=='"')
    ret = ret.substr(1,ret.size()-2);
  return ok ? ret : "error: "+ret;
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
  GuestMem  mem;
  // an answer keeps what it has from call to call (rand gave the same number for ever), also when it registers another one at its place
  {
  X86Cpu cpu(mem);
  mem.map(0x1000,16); mem.map(0x8000,0x1000);
  mem.write<uint16_t>(0x1000,0x0B0F);
  const auto ask = [&] { cpu.s.r[X86Cpu::ESP] = 0x8800; mem.write<uint32_t>(0x8800,0x1008); cpu.s.eip = 0x1000; cpu.run(0x1008); return cpu.s.r[X86Cpu::EAX]; };
  cpu.traps[0x1000] = [n = 0u](X86Cpu& c) mutable { c.s.r[X86Cpu::EAX] = ++n; c.ret(0); };
  CHECK(ask()==1 && ask()==2 && ask()==3);
  cpu.traps[0x1000] = [text = std::string(100,'x')](X86Cpu& c) {
    c.traps[0x1000] = [](X86Cpu& c) { c.s.r[X86Cpu::EAX] = 7; c.ret(0); };
    c.s.r[X86Cpu::EAX] = uint32_t(text.size());
    c.ret(0);
    };
  CHECK(ask()==100 && ask()==7);
  }
  // the memory of the heap is given again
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

  // The hooks of the functions of the engine that the game runs too, whatever the modification is. A function of the scripts that the
  // original answers with the function of the engine (scripts.watch): the hook gets what the game has given as its original
  {
  const auto plain = host.binder;
  host.binder = [&](JSContext* ctx, Scripting::Mod& m) {
    plain(ctx,m);
    const char* fake = "globalThis.watched = {}; globalThis.scripts = { watch: (n, f) => { if (f === null) delete watched[n]; else watched[n] = f; }, define: () => {}, "
                       "symbol: () => null, text: () => null, instance: () => null, call: () => undefined };";
    JS_FreeValue(ctx,JS_Eval(ctx,fake,std::strlen(fake),"scripts",JS_EVAL_TYPE_GLOBAL));
    };
  restart({{"SITE.DLL",fakeDll(CallSite)}});
  CHECK(!ModHost::inst().menuCloseAsked);
  evaluate("menu.close()");                                                 // the window closes the menu after the frame of the mods
  CHECK(ModHost::inst().menuCloseAsked);
  ModHost::inst().menuCloseAsked = false;
  CHECK(evaluate("Object.keys(watched).filter(n => !/print/i.test(n)).join()")=="");                       // nothing is hooked: the game is not asked
  restart({{"ATTITUDE.DLL",fakeDll(Attitude)}});
  CHECK(logged("ATTITUDE.DLL: works") && logged("the hook of oCNpc::GetAttitude runs when the game calls Npc_GetAttitude"));
  CHECK(evaluate("Object.keys(watched).filter(n => !/print/i.test(n)).join()")=="Npc_GetAttitude");
  // neutral (2) in the game: the hook makes it hostile; friendly (3) stays, though the answer of the module alone would be neutral
  CHECK(evaluate("watched.Npc_GetAttitude([testNpc(1,{}), testNpc(2,{})], 2)")=="0");
  CHECK(evaluate("String(watched.Npc_GetAttitude([testNpc(1,{}), testNpc(2,{})], 3))")=="undefined");
  CHECK(evaluate("String(watched.Npc_GetAttitude([null, testNpc(2,{})], 2))")=="undefined");
  restart({});
  CHECK(evaluate("Object.keys(watched).filter(n => !/print/i.test(n)).join()")=="");
  host.binder = plain;
  }

  // a place of the game that does what the function does (places.wrap): the game does its work when the hook calls the original
  {
  const auto plain = host.binder;
  host.binder = [&](JSContext* ctx, Scripting::Mod& m) {
    plain(ctx,m);
    const char* fake = "globalThis.wrapped = {}; globalThis.places = { wrap: (n, f) => { if (f === null) delete wrapped[n]; else wrapped[n] = f; },"
                       "  list: () => ['oCNpc::CanUse', 'oCNpc::EquipItem', 'oCNpc::EquipArmor', 'oCNpc::UnequipItem', 'oCNpc::ChangeAttribute', 'oCNpc::IsHostile', 'oCNpc::OnDamage_Hit', 'oCInformationManager::OnTradeBegin', 'oCNpc::EV_RemoveWeapon'].map(name => ({ name, args: '' })) };"
                       "globalThis.armor = { instance: 'ITAR_TEST', instanceId: 7, name: 'Armor', count: 1, category: 16, flags: 0, wear: 1, value: 10, equipped: false, condAtr: [0, 0, 0], condValue: [0, 0, 0], magCircle: 0 };"
                       "globalThis.sword = { instance: 'ITMW_SWORD', name: 'Sword', count: 1, category: 2, flags: 0, value: 10, equipped: false, condAtr: [4, 0, 0], condValue: [30, 0, 0], magCircle: 0 };"
                       "globalThis.asked = (name, gives) => { let ran = 0; const r = wrapped[name](testNpc(1,{}), [sword], () => { ++ran; return gives; }); return r + ' ' + ran; };";
    JS_FreeValue(ctx,JS_Eval(ctx,fake,std::strlen(fake),"places",JS_EVAL_TYPE_GLOBAL));
    };
  restart({{"CANUSE.DLL",fakeDll(CanUse)}});
  CHECK(logged("CANUSE.DLL: works") && logged("the hook of oCNpc::CanUse runs when the game does the same"));
  // oCNpc::EquipItem is asked by the module itself: the rings that are used, what the hero wears, the helmets of the others
  CHECK(evaluate("Object.keys(wrapped).sort().join()")=="oCNpc::CanUse,oCNpc::EquipItem");
  // the game says no (the conditions): it has checked them once, and the hook says yes
  CHECK(evaluate("asked('oCNpc::CanUse', 0)")=="1 1");
  // EquipItem: the hook does not call the original, nothing is put on
  restart({{"EQUIP.DLL",fakeDll(Equip)}});
  CHECK(evaluate("Object.keys(wrapped).join()")=="oCNpc::EquipItem");
  CHECK(evaluate("asked('oCNpc::EquipItem', 1)")=="0 0");
  // a character that is not there: the game does it once, as without the plugins
  CHECK(evaluate("let alone = 0; String(wrapped['oCNpc::EquipItem'](null, [sword], () => { ++alone; return 1; })) + ' ' + alone")=="1 1");
  // EquipArmor of a plugin that puts the armor on itself by oCNpc::EquipItem: the game does it (the category is among the flags of the
  // item, it has its instance); a thing that is not an armor is not put on by the hook
  restart({{"ARMOR.DLL",fakeDll(EquipArmor)}});
  CHECK(logged("the hook of oCNpc::EquipArmor runs when the game does the same"));
  CHECK(evaluate("globalThis.puts = thing => { let ran = 0; return wrapped['oCNpc::EquipArmor'](testNpc(1,{}), [thing], () => { ++ran; return 1; }) + ' ' + ran; }; puts(armor)")=="1 1");
  CHECK(evaluate("puts(sword)")=="0 0");
  // for the hero the log tells what the hook has done, with the functions of the engine that it has called
  CHECK(evaluate("String(wrapped['oCNpc::EquipArmor'](testNpc(1,{}, { isPlayer: true }), [armor], () => 1))")=="1");
  CHECK(logged("the hook of oCNpc::EquipArmor for the hero (ITAR_TEST): the game did it; it called oCNpc::CanUse=1, oCNpc::EquipItem=0"));
  // the plugin asks oCNpc::CanUse itself, outside of the place: the conditions of the item against the attributes of the character
  // (strength 50): an armor of strength 100 is not put on, as in the original engine
  CHECK(evaluate("puts(Object.assign({}, armor, { instanceId: 8, instance: 'ITAR_HEAVY', condAtr: [4, 0, 0], condValue: [100, 0, 0] }))")=="0 0");
  CHECK(evaluate("puts(Object.assign({}, armor, { instanceId: 9, instance: 'ITAR_LIGHT', condAtr: [4, 0, 0], condValue: [40, 0, 0] }))")=="1 1");
  // UnequipItem: the slots and the effects are the game's, the hook cannot keep the item on
  restart({{"UNEQUIP.DLL",fakeDll(Unequip)}});
  CHECK(evaluate("let takes = 0; wrapped['oCNpc::UnequipItem'](testNpc(1,{}), [armor], () => { ++takes; return 0; }) + ' ' + takes")=="0 1");
  // a message of the AI that goes on in every frame: the hook has let the game do it, the same character comes to it again after 1 s
  restart({{"REMOVE.DLL",fakeDll(RemoveWeapon)}});
  CHECK(logged("the hook of oCNpc::EV_RemoveWeapon runs when the game does the same"));
  CHECK(evaluate("const nowOf = Date.now; let at = 1000, runs = 0; Date.now = () => at;"
                 "const rw = n => String(wrapped['oCNpc::EV_RemoveWeapon'](testNpc(n,{}), [3, null, '', 0, 0], () => { ++runs; return 0; }));"
                 "const order = [rw(5), rw(5), rw(6)]; at += 1100; order.push(rw(5)); Date.now = nowOf; order.join(' ') + ' ' + runs")=="0 undefined 0 0 3");
  // a character farther than 45 m from the hero: the game does its messages of the AI itself, as the original engine runs only the near ones
  CHECK(evaluate("let farRuns = 0; Object.assign(player, { x: 0, y: 0, z: 0 }); String(wrapped['oCNpc::EV_RemoveWeapon'](testNpc(7,{}, { x: 9000, y: 0, z: 0 }), [3, null, '', 0, 0], () => { ++farRuns; return 0; })) + ' ' + farRuns + ' ' + String(delete player.x && delete player.y && delete player.z)")=="undefined 0 true");
  // a hook that does the message itself and never ends it (it needs the animations of the old engine): the game does it, its result
  // tells whether the message is over; then the same character comes to the hook after 1 s
  restart({{"STUCK.DLL",fakeDll(RemoveStuck)}});
  CHECK(evaluate("const nowOf2 = Date.now; let at2 = 1000, runs2 = 0; Date.now = () => at2;"
                 "const rw2 = () => String(wrapped['oCNpc::EV_RemoveWeapon'](testNpc(5,{}), [3, null, '', 0, 0], () => { ++runs2; return 1; }));"
                 "const order2 = [rw2(), rw2()]; at2 += 1100; order2.push(rw2()); Date.now = nowOf2; order2.join(' ') + ' ' + runs2")=="1 undefined 1 2");
  // ChangeAttribute: the hook gives another value to the original, the game gets it
  restart({{"ATTRIBUTE.DLL",fakeDll(ChangeAttribute)}});
  CHECK(logged("the hook of oCNpc::ChangeAttribute runs when the game does the same"));
  CHECK(evaluate("let got = null; wrapped['oCNpc::ChangeAttribute'](testNpc(1,{}), [0, -3], a => { got = a; return 0; }); String(got)")=="0,-6");
  // IsHostile, a question: the hook says yes; the same question in the same frame is not asked again
  restart({{"HOSTILE.DLL",fakeDll(Hostile)}});
  CHECK(logged("the hook of oCNpc::IsHostile runs when the game does the same"));
  CHECK(evaluate("let asks = 0; const q = () => wrapped['oCNpc::IsHostile'](testNpc(1,{}), [testNpc(2,{})], () => { ++asks; return 0; }); q() + ' ' + q()")=="1 1");
  // hooks that take long: after BUDGET ms of a frame the game answers the questions itself (a clock that goes 10 ms in each call)
  CHECK(evaluate("const realNow = Date.now; let t = 0; Date.now = () => (t += 10); let slow = 0;"
                 "const ask = n => wrapped['oCNpc::IsHostile'](testNpc(n,{}), [testNpc(9,{})], () => { ++slow; return 0; });"
                 "const got = String(ask(3)) + ' ' + String(ask(4)); Date.now = realNow; got")=="1 undefined");
  // OnDamage_Hit: the hook writes twice the damage into the descriptor, the game gets it
  restart({{"DAMAGE.DLL",fakeDll(Damage)}});
  CHECK(logged("the hook of oCNpc::OnDamage_Hit runs when the game does the same"));
  CHECK(evaluate("let hit = null; wrapped['oCNpc::OnDamage_Hit'](testNpc(1,{}), [testNpc(2,{}), 5,0,0,0,0,0,0,0, 0,0,1], a => { hit = a; return 10; }); String(hit[1]) + ' ' + String(hit[10])")=="10 0");
  // OnTradeBegin: a place of the game without a character, a __fastcall of the engine; the hook does not let the trade begin
  restart({{"TRADE.DLL",fakeDll(Trade)}});
  CHECK(logged("the hook of oCInformationManager::OnTradeBegin runs when the game does the same"));
  CHECK(evaluate("let trades = 0; String(wrapped['oCInformationManager::OnTradeBegin'](null, [], () => { ++trades; return 0; })) + ' ' + trades")=="0 0");
  restart({});
  CHECK(evaluate("Object.keys(wrapped).join()")=="oCNpc::EquipItem");        // what the module asks itself
  host.binder = plain;
  }

  // an event of the game: the hook of oCGame::OpenLoadscreen puts its picture into the window of the loading
  restart({{"LOADING.DLL",fakeDll(Loadscreen)}});
  CHECK(logged("LOADING.DLL: works"));
  {
  std::string picture = "LOADING_NEWWORLD.TGA";
  double      barLeft = 0;
  host.filter("game:loading",[](JSContext* ctx) {
    JSValue o = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx,o,"world",JS_NewString(ctx,"NEWWORLD.ZEN"));
    JS_SetPropertyStr(ctx,o,"gameStart",JS_FALSE);
    JS_SetPropertyStr(ctx,o,"picture",JS_NewString(ctx,"LOADING_NEWWORLD.TGA"));
    return o;
    },
    [&](JSContext* ctx, JSValueConst o) { JSValue v = JS_GetPropertyStr(ctx,o,"picture"); const char* t = JS_ToCString(ctx,v); picture = t ? t : ""; JS_FreeCString(ctx,t); JS_FreeValue(ctx,v);
      v = JS_GetPropertyStr(ctx,o,"barLeft"); JS_ToFloat64(ctx,&barLeft,v); JS_FreeValue(ctx,v); });
  CHECK(picture=="LOADING_HOOKED.TGA");
  CHECK(barLeft==1200);                                                     // the edge of the frame of the bar, as in the original
  }

  // a map of the scripts: its place on the screen
  {
  double width = 0, height = 0;
  host.filter("document:open",[](JSContext* ctx) {
    JSValue o = JS_NewObject(ctx);
    for(auto [key,v]:{std::pair{"left",-28000},std::pair{"top",50500},std::pair{"right",95500},std::pair{"bottom",-42500}})
      JS_SetPropertyStr(ctx,o,key,JS_NewInt32(ctx,v));
    return o;
    },
    [&](JSContext* ctx, JSValueConst o) { for(auto [key,to]:{std::pair{"width",&width},std::pair{"height",&height}}) { JSValue v = JS_GetPropertyStr(ctx,o,key); JS_ToFloat64(ctx,to,v); JS_FreeValue(ctx,v); } });
  CHECK(width>0 && width<=8192 && height>0 && height<=8192);
  }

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
  CHECK(pageText("pl",page)=="Pluginy | Test plugin | Fast Forward | Ko\xC5\x82o szybkiego wyboru" && !page.back && page.rows[0].hint=="dzia\xC5\x82" "a");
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
  CHECK(host.menuRevision()!=before && pageText("en",page)=="Pluginy | Test plugin | Fast Forward | Quick wheel" && page.rows[0].hint=="off");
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
  // the script functions of a plugin; COUNT is 5 in the scripts, LIST has {0,0,-4}
  std::map<uint32_t,int32_t> variables = {{7*8,5},{8*8+2,-4}};
  int32_t vars[2][100] = {{1,2,3,4}};
  host.unionVars = [&](JSContext* ctx, JSValueConst npc, size_t& n) -> int32_t* {
    JSValue v  = JS_GetPropertyStr(ctx,npc,"vars");
    int32_t id = 0;
    JS_ToInt32(ctx,&id,v);
    JS_FreeValue(ctx,v);
    n = 100;
    return id==1 || id==2 ? vars[id-1] : nullptr;
    };
  host.unionValue = [&](uint32_t s, uint32_t at, uint32_t& v, bool write) { auto& x = variables[s*8+at]; if(write) x = int32_t(v); else v = uint32_t(x); return true; };
  std::ofstream(root/"mods"/"union"/"index.js",std::ios::binary) << externalScript;
  host.clearLog();
  host.reset(*mod);
  if(!logged("externals: ok"))
    for(auto& l:host.lines()) std::printf("%s\n",l.text.c_str());
  CHECK(logged("externals: ok"));
  CHECK(variables[7*8]==24);

  std::ofstream(root/"mods"/"union"/"index.js",std::ios::binary) << viewScript;
  exe = fakeExe();
  restart({});
  CHECK(logged("views: ok"));
  host.stop(*mod);
  std::ofstream(root/"mods"/"union"/"index.js",std::ios::binary) << wispScript;
  restart({});
  CHECK(logged("wisp: ok"));
  host.stop(*mod);
  std::ofstream(root/"mods"/"union"/"index.js",std::ios::binary) << toolsScript;
  restart({});
  CHECK(logged("tools: ok"));
  std::ofstream(root/"mods"/"union"/"index.js",std::ios::binary) << addonsScript;
  restart({});
  for(auto& l:host.lines())
    if(l.level==ModHost::LogLine::Error)
      std::fprintf(stderr,"%s\n",l.text.c_str());
  CHECK(logged("addons: ok"));
  host.stop(*mod);
  std::ofstream(root/"mods"/"union"/"index.js",std::ios::binary) << barScript;
  restart({});
  for(auto& l:host.lines())
    if(l.level==ModHost::LogLine::Error)
      std::fprintf(stderr,"%s\n",l.text.c_str());
  CHECK(logged("bar: ok"));
  host.stop(*mod);
  std::ofstream(root/"mods"/"union"/"index.js",std::ios::binary) << bagsScript;
  if(!host.reset(*mod))
    for(auto& l:host.lines())
      std::fprintf(stderr,"%s\n",l.text.c_str());
  CHECK(logged("bags: ok"));
  host.stop(*mod);
  fs::copy_file(fs::path(argv[1])/"mods"/"union"/"index.js",root/"mods"/"union"/"index.js",fs::copy_options::overwrite_existing);

  // the wisp is made by the mod: it works without the program of the game, and it is called from the page of the plugin
  exe.clear();
  restart({{"UNION_WISP_H.DLL","not read"}});
  CHECK(logged("UNION_WISP_H.DLL: works") && !logged("missing"));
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
  // no plugin runs in the program of the game: it is not read
  restart({{"UNION_ADV_INVENTORY.DLL","not read"},{"ZVIEWEXTENDER.DLL","not read"},{"UNION_XP_BAR.DLL","not read"},{"ZUNIONUTILS.DLL","not read"},{"ZUTILITIES.DLL","not read"}});
  CHECK(logged("UNION_ADV_INVENTORY.DLL: works") && logged("ZVIEWEXTENDER.DLL: unneeded"));
  CHECK(logged("UNION_XP_BAR.DLL: works") && logged("ZUNIONUTILS.DLL: unneeded") && !logged("missing"));
  restart({{"ZUTILITIES.DLL","not read"}});
  CHECK(logged("ZUTILITIES.DLL: works"));
  {
  MenuPage page;
  pageText("en",page);
  press(page,"ZUTILITIES");
  CHECK(pageText("en",page)=="ZUTILITIES | Enabled=yes | Save reminder=5 min");
  press(page,"Save reminder",0);
  CHECK(pageText("en",page)=="ZUTILITIES | Enabled=yes | Save reminder=off");
  for(int i=0; i<3; ++i)
    host.emit("tick",[](JSContext* ctx) { return JS_NewObject(ctx); });
  }
  // a plugin that cannot work is not tried at every start: then the program of the game is not read either
  exe = fakeExe();
  restart({{"BROKEN.DLL","not a dll"}});
  CHECK(logged("BROKEN.DLL: failed"));
  exe.clear();
  restart({{"BROKEN.DLL","not a dll"}});
  CHECK(logged("BROKEN.DLL: skipped") && !logged("missing"));
  {
  // off and on again: once more
  MenuPage page;
  pageText("en",page);
  press(page,"BROKEN");
  pageText("en",page);
  press(page,"Enabled",0);
  pageText("en",page);
  press(page,"Enabled",1);
  }
  exe = fakeExe();
  restart({{"BROKEN.DLL","not a dll"}});
  CHECK(logged("BROKEN.DLL: failed"));
  exe.clear();

  // the small ones: a page with the settings, a button on the screen
  restart({{"SPLASHDAMAGE.DLL","not read"},{"HACKCHEST.DLL","not read"},{"UNIONPLUGIN_ACROBATICSWITCH_V3.DLL","not read"},{"ZMARKITEMS.DLL","not read"},{"ZMISCUTILS.DLL","not read"},
           {"ZTORCHCONTROL.DLL","not read"},{"UNION_QUICKLOOT.DLL","not read"},{"MSAPISYNTHDIALOGS.DLL","not read"},{"FREEAIM.DLL","not read"},{"SOUNDDIALOGFOCUS.DLL","not read"},{"ZBUGFIXES.DLL","not read"}});
  for(const char* n:{"SPLASHDAMAGE","HACKCHEST","UNIONPLUGIN_ACROBATICSWITCH_V3","ZMARKITEMS","ZMISCUTILS","ZTORCHCONTROL","UNION_QUICKLOOT","MSAPISYNTHDIALOGS","FREEAIM","SOUNDDIALOGFOCUS"})
    if(!logged(std::string(n)+".DLL: works")) {
      for(auto& l:host.lines())
        std::fprintf(stderr,"%s\n",l.text.c_str());
      CHECK(false);
      }
  CHECK(logged("ZBUGFIXES.DLL: unneeded") && !logged("missing"));
  for(int i=0; i<3; ++i)
    host.emit("tick",[](JSContext* ctx) { return JS_NewObject(ctx); });
  CHECK(evaluate("JSON.stringify(modButtons)")=="[null,null,{\"id\":\"UNIONPLUGIN_ACROBATICSWITCH_V3.DLL acrobatic\",\"text\":\"SKOK\",\"image\":\"\",\"on\":false}]");
  {
  MenuPage page;
  pageText("en",page);
  press(page,"SPLASHDAMAGE");
  CHECK(pageText("en",page)=="SPLASHDAMAGE | Enabled=yes | Additional targets=all | Damage of the additional targets=10%");
  press(page,"Damage of the additional targets",2);
  CHECK(pageText("en",page)=="SPLASHDAMAGE | Enabled=yes | Additional targets=all | Damage of the additional targets=50%");
  CHECK(evaluate("String(ruled.splashDamage)")=="0.5");
  }
  CHECK(evaluate("uiPress = 'SPLASHDAMAGE.DLL'; unionTab(); uiPress = ''; uiOut = []; unionTab(); uiOut.join('|')")==
        "SPLASHDAMAGE.DLL|works|made by this mod with the settings of the plugin|Settings|splashTargets:-1|damageMultiplier:0.5");
  // the button of the speed is there without a plugin, its switch works at once
  restart({});
  CHECK(logged("Fast Forward: works") && evaluate("String(fast)")=="true");
  {
  MenuPage page;
  pageText("en",page);
  press(page,"Fast Forward");
  CHECK(pageText("en",page)=="Fast Forward | Enabled=yes | Speed | Far characters less often=yes");
  press(page,"Enabled",0);
  CHECK(pageText("en",page)=="Fast Forward | Enabled=no | This plugin has no settings" && evaluate("String(fast)")=="false");
  press(page,"Enabled",1);
  CHECK(pageText("en",page)=="Fast Forward | Enabled=yes | Speed | Far characters less often=yes" && evaluate("String(fast)")=="true");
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
