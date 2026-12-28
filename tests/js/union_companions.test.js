// Who is in the focus and whom a companion attacks (mods/union/lib/companions.js).
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const lib = name => require(path.join(__dirname, "..", "..", "mods", "union", "lib", name));
const { createCompanions, KEEPS } = lib("companions.js");
const { createPlaces } = lib("places.js");

const PLACES = ["oCNpc::FocusCheck", "oCNpc::AssessEnemy_S"], NUMBERS = { AIV_PARTYMEMBER: 15, BS_SWIM: 5, BS_DIVE: 7, PERC_DIST_HEIGHT: 1000 };
let numbers = 0;
/// a character; `walls`: the ones that it does not see
function person(name, { x = 0, y = 0, z = 0, member = 0, state = "ZS_GUIDE_PLAYER", walls = [], hostile = true, ...more } = {}) {
    return { id: ++numbers, name, x, y, z, state, target: null, weaponState: 0, isPlayer: false, dead: false, unconscious: false, talking: false, body: 0,
        aiVar: i => i === 15 ? member : 0, animation() { return [["S_RUNL", 0, 0, this.body]]; }, sees: n => !walls.includes(n.name), isHostile: () => hostile, ...more };
}

function game({ functions = {}, near = [], lego = true, symbols = ["C_CANFOCUSNPC", "B_ASSESSENEMY"] } = {}) {
    const wrapped = new Map(), who = { self: null, other: null }, calls = [], lines = [], state = { lego, time: 1000 };
    const places = { list: () => PLACES.map(name => ({ name })), wrap: (name, fn) => { if (fn === null) wrapped.delete(name); else wrapped.set(name, fn); } };
    const scripts = {
        symbol: name => symbols.includes(name) ? { name } : null, instance: (name, npc) => { who[name] = npc; return true; },
        call: name => { calls.push([name, who.self && who.self.name, who.other && who.other.name]); return functions[name](who.self, who.other); }
    };
    const c = createCompanions({ scripts, npcs: { nearby: () => near }, at: createPlaces(places), number: n => n in NUMBERS ? NUMBERS[n] : null, lego: () => state.lego,
        now: () => state.time, log: t => lines.push(t) });
    c.tick();
    return { c, wrapped, who, calls, lines, state, go: (name, self, args, engine = () => 1) => { const fn = wrapped.get(name); const r = fn === undefined ? undefined : fn(self, args, engine); return r === undefined ? engine() : r; } };
}

const hero = { id: 1000, isPlayer: true, weaponState: 2 };
const canFocus = self => hero.weaponState !== 0 && self.aiVar(15) === 1 ? 0 : 1;

test("a companion is not in the focus of a hero who fights", () => {
    hero.weaponState = 2;
    const g = game({ functions: { C_CANFOCUSNPC: canFocus } }), jorn = person("Jorn", { member: 1 }), drowner = person("drowner");
    const focus = n => g.go("oCNpc::FocusCheck", hero, [n]);
    assert.deepEqual([focus(jorn), focus(drowner)], [0, 1]);
    assert.deepEqual(g.who, { self: null, other: null }, "nobody is left in the scripts");
    hero.weaponState = 0;
    assert.equal(focus(jorn), 1, "without a weapon he can be spoken to at once");
});

test("the scripts are asked a few times in a second, not in every frame", () => {
    hero.weaponState = 2;
    const g = game({ functions: { C_CANFOCUSNPC: canFocus } }), jorn = person("Jorn", { member: 1 });
    for (let i = 0; i < 10; ++i) g.go("oCNpc::FocusCheck", hero, [jorn]);
    assert.equal(g.calls.length, 1);
    g.state.time += KEEPS;
    g.go("oCNpc::FocusCheck", hero, [jorn]);
    assert.equal(g.calls.length, 2);
    g.c.newGame();
    g.go("oCNpc::FocusCheck", hero, [jorn]);
    assert.equal(g.calls.length, 3);
});

test("a function of the scripts that fails is asked three times", () => {
    const g = game({ functions: { C_CANFOCUSNPC: () => { throw new Error("no"); } } });
    for (let i = 0; i < 6; ++i) assert.equal(g.go("oCNpc::FocusCheck", hero, [person("someone")]), 1);
    assert.equal(g.calls.length, 3);
    assert.equal(g.lines.length, 1);
    assert.deepEqual(g.who, { self: null, other: null });
});

/// the scripts attack the one that does not swim
const assess = (self, other) => { if ((other.body & 127) === 5) return 0; self.target = other; return 1; };
const meets = (g, npc, enemy) => g.go("oCNpc::AssessEnemy_S", npc, [enemy], () => { assess(npc, enemy); return 1; });

test("a companion that leaves the nearest enemy attacks the next one", () => {
    const wet = person("wet", { x: 200, body: 5 | 0x8000 }), dry = person("dry", { x: 600 }), far = person("far", { x: 1600 }), dead = person("dead", { x: 100, dead: true });
    const jorn = person("Jorn", { member: 1 }), g = game({ functions: { B_ASSESSENEMY: assess }, near: [far, dry, wet, dead, jorn, { ...hero }] });
    assert.equal(meets(g, jorn, wet), 1);
    assert.equal(jorn.target, dry);
    assert.deepEqual(g.calls, [["B_ASSESSENEMY", "Jorn", "dry"]]);
    assert.deepEqual(g.who, { self: null, other: null });
    assert.match(g.lines[0], /Jorn leaves wet \(\d+\) at 200 cm: it swims, attacks dry/);
});

test("an enemy that is attacked is the only one", () => {
    const near = person("near", { x: 200 }), other = person("other", { x: 300 }), jorn = person("Jorn", { member: 1 });
    const g = game({ functions: { B_ASSESSENEMY: assess }, near: [near, other] });
    meets(g, jorn, near);
    assert.equal(jorn.target, near);
    assert.deepEqual([g.calls, g.lines], [[], []]);
    // far away, and attacked all the same: the story wants it
    const away = person("away", { x: 1900 });
    meets(g, jorn, away);
    assert.deepEqual([jorn.target, g.calls], [away, []]);
});

test("nobody behind a wall, no friend, and the reason is written once in a while", () => {
    const wet = person("wet", { x: 200, body: 5 }), hidden = person("hidden", { x: 400 });
    const jorn = person("Jorn", { member: 1, walls: ["hidden"] }), g = game({ functions: { B_ASSESSENEMY: assess }, near: [wet, hidden] });
    meets(g, jorn, wet); meets(g, jorn, wet);
    assert.deepEqual([g.calls.length, g.lines.length, jorn.target], [0, 1, null]);
    g.state.time += 20000;
    meets(g, jorn, wet);
    assert.equal(g.lines.length, 2);
});

test("the others are left to the game", () => {
    const wet = person("wet", { x: 200, body: 5 }), dry = person("dry", { x: 600 }), g = game({ functions: { B_ASSESSENEMY: assess }, near: [wet, dry] });
    for (const who of [person("a guard"), person("a wolf of the hero", { member: 1, state: "ZS_MM_RTN_SUMMONED" }), person("Jorn", { member: 1, state: "ZS_ATTACK" }), person("Jorn", { member: 1, talking: true })]) {
        meets(g, who, wet);
        assert.equal(who.target, null, who.name);
    }
    assert.deepEqual([g.calls, g.lines], [[], []]);
});

test("the places are taken only while the scripts of such a modification are there", () => {
    const g = game({ functions: {} });
    assert.equal(g.wrapped.size, 2);
    g.state.lego = false; g.c.tick();
    assert.equal(g.wrapped.size, 0);
    assert.equal(game({ lego: false }).wrapped.size, 0);
    assert.equal(game({ symbols: [] }).wrapped.size, 0);
    const none = createCompanions({ scripts: null, npcs: null, at: createPlaces(null), number: () => null, lego: () => true });
    none.tick();
    assert.equal(none.active(), false);
});
