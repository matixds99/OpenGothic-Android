// The mages at the ritual of the Eye of Innos (mods/union/lib/ritual.js), the ghosts that walk to Raven (ravenghosts.js) and the end of the credits
"use strict";
const test = require("node:test"), assert = require("node:assert");
const { createPlaces, PLAIN } = require("../../mods/union/lib/places.js");
const { createRitual } = require("../../mods/union/lib/ritual.js");
const { createRavenGhosts } = require("../../mods/union/lib/ravenghosts.js");
const { createHotkeys } = require("../../mods/union/lib/hotkeys.js");
const { callScript } = require("../../mods/union/lib/scriptcalls.js");
const { Script, createCompiler, T, F } = require("../../mods/union/lib/compiler.js");
const { endOfCredits } = require("../../mods/union/lib/runtime.js");
const { createObjects } = require("../../mods/union/lib/objects.js");
const engines = require("../../mods/union/lib/engines.js");
const { machine } = require("./daedalus_machine.js");

const SENSE = "oCNpc::CanSense", LOOP = "oCNpc_States::DoAIState";

function circle() {
    const wrapped = new Map(), s = { runs: true, log: [] };
    s.at = createPlaces({ list: () => [SENSE, LOOP].map(name => ({ name })), wrap: (n, fn) => void wrapped.set(n, fn) });
    s.ask = (name, self, args, engine = () => "game") => { const fn = wrapped.get(name), r = fn === null || fn === undefined ? undefined : fn(self, args, engine); return r === undefined ? engine(args) : r; };
    s.r = createRitual({ before: s.at.before, ready: () => s.runs, log: t => s.log.push(t) });
    const mage = (id, state) => { const v = { 36: 0 }; return { id, name: "Vatras", state, x: 0, y: 0, z: 0, aiVar: i => v[i], setAiVar(i, x) { v[i] = x; } }; };
    return Object.assign(s, { vatras: mage(5, "ZS_Circle"), other: mage(6, "ZS_TALK"), hero: { id: 1, isPlayer: true, x: 400, y: 0, z: 0 } });
}

test("a mage of the circle notices the hero beside him, also behind his back", () => {
    const s = circle();
    assert.deepEqual([s.ask(SENSE, s.vatras, [s.hero]), s.ask(SENSE, s.vatras, [s.hero])], [1, 1]);
    assert.equal(s.log.length, 1);
    assert.deepEqual([s.ask(SENSE, s.other, [s.hero]), s.ask(SENSE, s.vatras, [s.other]), s.ask(SENSE, s.hero, [s.vatras]), s.ask(SENSE, s.vatras, [null])], ["game", "game", "game", "game"]);
    s.hero.x = 600; assert.equal(s.ask(SENSE, s.vatras, [s.hero]), "game", "too far");
    s.hero.x = 100; s.runs = false; assert.equal(s.ask(SENSE, s.vatras, [s.hero]), "game", "no plugins: the game as it is");
});

test("the loop of the circle: no pause of the script, no hook that slows it down; a guide may wait at the same time", () => {
    const s = circle(), asked = [];
    s.at.hook(LOOP, self => { asked.push(self.id); return "slow"; });
    assert.equal(s.ask(LOOP, s.vatras, [-1]), "slow", "the begin and the end are the ones of the plugin");
    assert.equal(s.vatras.aiVar(36), 0);
    assert.equal(s.ask(LOOP, s.vatras, [0]), "game");
    assert.deepEqual([s.vatras.aiVar(36), asked], [1, [5]]);
    assert.equal(s.ask(LOOP, s.other, [0]), "slow");
    assert.equal(s.other.aiVar(36), 0);
    s.at.first(LOOP, self => self.id === 6 ? 0 : undefined);
    assert.deepEqual([s.ask(LOOP, s.other, [0]), s.ask(LOOP, s.vatras, [0])], [0, "game"]);
    s.at.first(LOOP, null);
    assert.deepEqual([s.ask(LOOP, s.other, [0]), s.ask(LOOP, s.vatras, [0])], ["slow", "game"], "the rule of the ritual stays");
});

test("PLAIN of `before` is the game alone, the one of `first` is not asked", () => {
    const s = circle(); let asked = 0;
    s.at.before(SENSE, () => PLAIN); s.at.first(SENSE, () => { ++asked; return 7; });
    assert.equal(s.ask(SENSE, s.vatras, [s.hero]), "game");
    s.at.before(SENSE, null);
    assert.equal(s.ask(SENSE, s.vatras, [s.hero]), 7);
    assert.equal(asked, 1);
});

function fight() {
    const s = { time: 1e6, runs: true, log: [], vars: { RX_AD_BOSS7_LASTSTAGE: 1, RX_AD_BOSS7_FINAL: 0 } };
    for (let i = 1; i <= 8; ++i) s.vars[`RX_AD_BOSS7_LAST_${i}`] = 0;
    const one = (id, instance, x) => ({ id, instance, name: "Duch Baldara", x, y: 0, z: 0, moved: 0, setPosition(a, b, c) { ++this.moved; this.x = a; this.y = b; this.z = c; } });
    s.raven = one(50, "BDT_50011_ADDON_RAVEN", 0); s.stuck = one(51, "AD_OLDGHOSTRIDDLE1AD_LAST", 2000); s.walks = one(52, "AD_OLDGHOSTRIDDLE2AD_LAST", -3000); s.early = one(53, "AD_OLDGHOSTRIDDLE2AD", 900);
    s.all = [s.raven, s.stuck, s.walks, s.early];
    s.g = createRavenGhosts({ npcs: { nearby: () => s.all }, number: n => s.vars[n] ?? null, ready: () => s.runs, now: () => s.time, log: t => s.log.push(t) });
    s.run = (seconds, each = () => { }) => { for (let i = 0; i < seconds * 4; ++i) { s.time += 250; each(); s.g.tick(); } };
    return s;
}

test("a ghost that comes no nearer is put beside Raven, one that walks is left alone", () => {
    const s = fight();
    s.run(11, () => { s.walks.x += 40; });
    assert.deepEqual([s.stuck.moved, s.walks.moved], [0, 0]);
    s.run(4, () => { s.walks.x += 40; });
    assert.deepEqual([s.stuck.moved, s.stuck.x, s.walks.moved, s.early.moved, s.raven.moved], [1, 180, 0, 0, 0]);
    assert.match(s.log[0], /^\[raven\] Duch Baldara \(1\)/);
    s.vars.RX_AD_BOSS7_LAST_1 = 1; s.stuck.x = 2000;
    s.run(30, () => { s.walks.x = -100; s.vars.RX_AD_BOSS7_LAST_2 = 1; });
    assert.deepEqual([s.stuck.moved, s.walks.moved], [1, 0], "who has been there is done");
});

test("nothing outside of the last phase, without plugins, in a stopped game and without Raven", () => {
    for (const change of [s => { s.vars.RX_AD_BOSS7_LASTSTAGE = 0; }, s => { s.vars.RX_AD_BOSS7_FINAL = 1; }, s => { s.vars = {}; }, s => { s.runs = false; }, s => { s.raven.dead = true; }, s => { s.all = s.all.slice(1); }]) {
        const s = fight(); change(s); s.run(40);
        assert.equal(s.stuck.moved, 0);
    }
    // the app was away for an hour: that is not the patience of a ghost
    const s = fight(); s.run(3); s.time += 3600000; s.run(3);
    assert.equal(s.stuck.moved, 0);
    createRavenGhosts({ npcs: null, number: () => 1, ready: () => true }).tick();
});

test("ExitSession of the plugin: the credits are over, back to the main menu; not for a second new game", () => {
    const V = T.VOID, sc = new Script([["EXITSESSION", T.FUNC, F.CONST | F.EXTERNAL, 0, -1, 0, V]], () => 0, new Uint8Array(0)), c = createCompiler(sc);
    assert.ok(c.compile([{ name: "GAME.D", text: "class C_NPC { var int id; };" }], { merge: "error" }).ok);
    const r = c.compile([{ name: "UNION.D", text: callScript(sc) }], { merge: "error" });
    assert.ok(r.ok, r.error);
    let exits = 0, titles = null; const m = machine(sc, { EXITSESSION: () => { ++exits; } }), log = [];
    const exit = endOfCredits({ symbol: n => n === "RX_TITLESSTARTED" ? titles : assert.fail(n), call: n => m.call(n), log: t => log.push(t) });
    exit(); titles = { value: 0 }; exit();
    assert.deepEqual([exits, log], [0, []]);
    titles = { value: 1 }; exit();
    assert.deepEqual([exits, log.length], [1, 1]);
    // the address of the original is answered by objects.js, after the list of what is not done here
    const at = new Map(), union = new Proxy({ version: 5, u32: () => 0, i32: () => 0, ints: () => [], f32: () => 0, alloc: () => 0x20000000, free() { }, define: (a, how, fn) => at.set(a, [how, fn]) }, { get: (o, k) => k in o ? o[k] : () => 0 });
    const objects = createObjects({ union, gothic: "G2", engine: engines.G2, game: {}, makeText() { }, textOf: () => "", symbol: () => null, weaponMode: () => 0, log() { } });
    objects.define();
    let told = 0; const [how, fn] = at.get(0x425790);
    fn(1); objects.settings.exit = () => { ++told; };
    assert.deepEqual([how.args, fn(1), told], [0, 0, 1]);
});

test("the credits have the button that leaves them out: Escape for the loop of the plugins", () => {
    let titles = 0; const keys = [], calls = [], off = new Set(), hero = { valid: true, dead: false, unconscious: false, rangedItem: "" };
    const h = createHotkeys({ setting: () => undefined, press: () => assert.fail("the scripts do not get the key"), quiet: k => void keys.push(k), call: n => { calls.push(n); return 0; }, has: () => false, variable: n => n === "RX_TITLESSTARTED" ? titles : null,
        hero: () => hero, around: () => [], focus: () => null, attack() { }, screen: null, language: () => "pl", say() { }, wanted: n => !off.has(n) });
    h.tick(400, true); assert.deepEqual(h.buttons(), []);
    h.press("skip"); assert.deepEqual(keys, []);
    titles = 1; h.tick(400, true);
    assert.deepEqual(h.buttons().map(b => [b.id, b.text]), [["skip", "POMIŃ"]]);
    h.press("skip"); assert.deepEqual([keys, calls], [[[1]], []]);
    off.add("skip"); h.tick(400, true); assert.deepEqual(h.buttons(), []);
});
