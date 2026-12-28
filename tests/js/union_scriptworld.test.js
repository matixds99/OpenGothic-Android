// What the scripts of The Chronicles of Myrtana do with the objects of the original engine (mods/union/lib/scriptworld.js): the tables of the games, the
// bridges, the rain, the snow, the pages, the credits and the health over the limit.
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const ROOT = path.join(__dirname, "..", "..");
const lib = name => require(path.join(ROOT, "mods", "union", "lib", name));
const { Script, createCompiler, T, F } = lib("compiler.js");
const { createScriptWorld, rainOf, rainAt } = lib("scriptworld.js");
const { machine } = require("./daedalus_machine.js");

const GAME = `
class C_NPC { var int id; };
instance hero(C_NPC) {};
const string STR_MG102_SNOW_PARTICLE = "SNOW"; const int target_debug = 2;
var int game_runtimeConfig; var int snows; var int x; var int y; var int z;
func void FF_ApplyOnce(var func f) { snows += 1; };
func void FF_Remove(var func f) { snows -= 1; };
func int Npc_GetCurrentMob(var C_NPC npc) { return 0; };
func int Npc_GetMobByVobName(var string vobName) { return 0; };
func int Mob_StartAnimation(var int mobPtr, var string aniName) { return 0; };
func void MorphMesh_StartAnimation(var string vobName, var string aniName) { ENGINE(); };
func void MorphMesh_StopAnimation(var string vobName, var string aniName) { ENGINE(); };
func void StartRainNow(var int weight, var int durationHours) { ENGINE(); };
func void Snow_Loop() { ENGINE(); };
func void Snow_Start() { ENGINE(); };
func void Snow_Stop() { ENGINE(); };
func void TeleportHeroToPos(var int px, var int py, var int pz) { x = px; y = py; z = pz; };
func void TeleportHeroToVob(var string vobName) { ENGINE(); };
func int IsDocumentShownOnScreen() { return 0; };
func void ForceExitDocument() { ENGINE(); };
func void StopAllSoundsByNpcSlot(var C_NPC npc, var int slot) { ENGINE(); };
func void StartCredits() { ExitSession(); };
func int Dice() { return Mob_StartAnimation(Npc_GetMobByVobName("DICETABLE_HERO"), "R_ROLL"); };
func int Nothing() { return Mob_StartAnimation(Npc_GetMobByVobName("NOBODY"), "R_ROLL"); };
func int Tick() { return Mob_StartAnimation(Npc_GetCurrentMob(hero), "R_PLACE_X_1"); };
func void Quiet() { StopAllSoundsByNpcSlot(hero, 0); };`;

function dat(text) {
    const rows = [["EXITSESSION", T.FUNC, F.CONST | F.EXTERNAL, 0, -1, 0, T.VOID], ["ENGINE", T.FUNC, F.CONST | F.EXTERNAL, 0, -1, 0, T.VOID]];
    const sc = new Script(rows, () => 0, new Uint8Array(0));
    const r = createCompiler(sc).compile([{ name: "GAME.D", text }], { merge: "error" });
    assert.ok(r.ok, r.error);
    return sc;
}

function create({ menus = ["MENU_CREDITS_MOTD", "MENU_CREDITS_BASE"], symbols = {}, app = {} } = {}) {
    const sc = dat(GAME), done = [], logs = [], defined = {}, state = { day: 3, hour: 14, minute: 0, menu: "", document: true, ended: 0, quiet: 0 };
    const he = { position: { x: 1, y: 2, z: 3 }, stopSounds: () => { ++state.quiet; } };
    const vobs = { DICETABLE_HERO: {}, BRIDGE: { x: 1.5, y: -2, z: 100 }, SNOW: {} };
    const world = {
        vob: (who, change) => { const v = typeof who === "string" ? vobs[who] : {}; if (!v) return null; if (change) done.push([who === he ? "hero" : who, change]); return { count: 1, ...v }; },
        rain: s => { done.push(["rain", s]); }, time: () => ({ day: state.day, hour: state.hour, minute: state.minute })
    };
    const screen = { menu: name => { if (state.menu === "" && menus.includes(name)) { state.menu = name; done.push(["menu", name]); } return state.menu !== ""; },
        document: leave => { const was = state.document; if (leave) state.document = false; return was; } };
    let vm = null;
    const scripts = { define: (n, f) => { defined[n] = f; }, call: (n, ...a) => vm.call(n, ...a) };
    const w = createScriptWorld({ world: { ...world, ...app }, screen, scripts, hero: () => he, number: n => symbols[n] ?? 0, log: t => logs.push(t) });
    for (const p of w.scripts(sc)) { const r = createCompiler(sc).compile([{ name: "UNION.D", text: p.text }], p); assert.ok(r.ok, r.error); }
    const externals = { EXITSESSION: () => { ++state.ended; }, ENGINE: () => assert.fail("a function of the old engine") };
    for (const [n, f] of Object.entries(defined)) externals[n] = (...a) => f(...a.map(v => v !== null && typeof v === "object" ? he : v));
    vm = machine(sc, externals);
    vm.get = n => vm.values[sc.find(n).index][0]; vm.set = (n, v) => { vm.values[sc.find(n).index][0] = v; };
    return { w, vm, sc, done, logs, state, he };
}

test("the tables of the dice and of tic-tac-toe, the bridge that falls", () => {
    const g = create();
    assert.equal(g.vm.call("DICE"), 1);
    assert.equal(g.vm.call("NOTHING"), 0);
    g.vm.call("MORPHMESH_STARTANIMATION", "BRIDGE", "S_FALL");
    g.vm.call("MORPHMESH_STOPANIMATION", "BRIDGE", "S_FALL");
    g.vm.call("MORPHMESH_STARTANIMATION", "MISSING", "S_FALL");
    g.vm.call("MORPHMESH_STARTANIMATION", "MISSING", "S_FALL");
    assert.deepEqual(g.done, [["DICETABLE_HERO", { play: "R_ROLL" }], ["BRIDGE", { play: "S_FALL" }], ["BRIDGE", { stop: "S_FALL" }]]);
    assert.equal(g.logs.length, 1);
});

test("the snow goes with the hero, the page is closed, the flute is quiet, the hero goes to a thing", () => {
    const g = create(), f = new DataView(new ArrayBuffer(4)), bits = v => { f.setFloat32(0, v); return f.getInt32(0); };
    g.vm.call("SNOW_START"); g.vm.call("SNOW_LOOP");
    assert.equal(g.vm.get("SNOWS"), 1);
    g.vm.call("SNOW_STOP");
    assert.equal(g.vm.get("SNOWS"), 0);
    assert.deepEqual(g.done.map(d => d[1]), [{ shown: true, at: { x: 1, y: 2, z: 3 } }, { at: { x: 1, y: 2, z: 3 } }, { shown: false }]);
    assert.equal(g.vm.call("ISDOCUMENTSHOWNONSCREEN"), 1);
    g.vm.call("FORCEEXITDOCUMENT");
    assert.equal(g.vm.call("ISDOCUMENTSHOWNONSCREEN"), 0);
    g.vm.call("TELEPORTHEROTOVOB", "BRIDGE");
    assert.deepEqual(["X", "Y", "Z"].map(n => g.vm.get(n) | 0), [bits(1.5), bits(-2), bits(100)]);
    g.vm.call("TELEPORTHEROTOVOB", "MISSING");
    assert.equal(g.vm.get("X") | 0, bits(1.5));
});

test("the rain of the scripts: how long, how strong, and the end at noon", () => {
    const r = rainOf(1000, 0, 10);
    assert.deepEqual(r, { from: 1000, to: 1600, end: 720 + 1440 });
    assert.deepEqual([999, 1000, 1060, 1120, 1300, 1540, 1600].map(t => Math.round(rainAt(r, t) * 10) / 10), [0, 0, 0.5, 1, 1, 0.5, 0]);
    assert.deepEqual(rainOf(2100, 0, 10), { from: 2100, to: 2160, end: 2160 });      // not over noon
    assert.equal(rainAt(rainOf(1000, 0, 0), 1000), 0);
    assert.deepEqual(rainOf(1000, 1, 99999), { from: 720, to: 2160, end: 2160 });     // the weather of Archolos: until noon

    const g = create();
    g.w.tick();
    assert.deepEqual(g.done, []);
    g.vm.call("STARTRAINNOW", 0, 5);
    g.w.newGame();                                      // the scripts of the new world came first
    g.state.hour = 16; g.w.tick();
    assert.deepEqual(g.done.pop(), ["rain", 1]);
    g.state.hour = 20; g.w.tick();
    assert.deepEqual(g.done.pop(), ["rain", 0]);
    g.state.day = 4; g.w.tick(); g.w.tick();
    assert.deepEqual(g.done, [["rain", null]]);
    g.vm.call("STARTRAINNOW", 0, 5); g.w.tick(); g.w.newGame(); g.done.length = 0; g.w.tick();
    assert.deepEqual(g.done, []);
});

test("the credits: both menus, then the session ends", () => {
    const g = create();
    g.vm.call("STARTCREDITS");
    assert.equal(g.state.menu, "MENU_CREDITS_MOTD");
    g.w.tick();
    assert.equal(g.state.ended, 0);
    g.state.menu = ""; g.w.tick();
    assert.equal(g.state.menu, "MENU_CREDITS_BASE");
    g.state.menu = ""; g.w.tick(); g.w.tick();
    assert.equal(g.state.ended, 1);
    const second = create({ menus: ["MENU_CREDITS_BASE"] });
    second.vm.call("STARTCREDITS");
    assert.equal(second.state.menu, "MENU_CREDITS_BASE");
    const none = create({ menus: [] });
    none.vm.call("STARTCREDITS");
    assert.equal(none.state.ended, 1);
});

test("the health over the limit lies on the end of the bar", () => {
    const bars = value => ({ bars: [{ id: "mana", value: 1, max: 1 }, { id: "health", value, max: 200, inner: { x: 100, y: 10, width: 400, height: 20 } }], items: [] });
    const symbols = { OVERHEALSPELL: 1, OVERHEALSPELL_COUNT: 50, COL_OVERHEAL: -33486 }, g = create({ symbols });
    const e = bars(170); g.w.bars(e);
    assert.deepEqual(e.items.map(i => [i.image, i.x, i.width, i.color]), [["BAR_OVERHEALBACK.TGA", 400, 100, 0xFFFF7D32], ["BAR_NOCOLOR.TGA", 400, 40, 0xFFFF7D32]]);
    const low = bars(100); g.w.bars(low);
    assert.equal(low.items.length, 1);
    symbols.OVERHEALSPELL_COUNT = 0;
    const without = bars(170); g.w.bars(without);
    assert.equal(without.items.length, 0);
});

test("an older program and another modification keep their scripts", () => {
    assert.equal(create({ app: { rain: undefined } }).vm.call("DICE"), 0);
    assert.deepEqual(create().w.scripts(new Script([], () => 0, new Uint8Array(0))), []);
    assert.equal(createScriptWorld({ world: null, screen: null, scripts: null, number: () => 0, hero: () => null }).able, false);
});
