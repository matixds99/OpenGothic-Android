// What the instance functions tell the plugins, for the characters of a savegame that does not have it (mods/union/lib/instancevars.js, lib/dryrun.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createInstanceVars } = require("../../mods/union/lib/instancevars.js");
const { createDeathTalk } = require("../../mods/union/lib/deathtalk.js");
const { Script, createCompiler, T, F } = require("../../mods/union/lib/compiler.js");

const SOURCE = `
class C_NPC { var int id; var string name; var int level; var int attribute[8]; var int aivar[100]; };
prototype Mst_Default(C_NPC) { level = 1; attribute[0] = 10; };
const int AIVRX_NPC_LP = 53; const int VAR_BIT_MASK = 71; var int Kapitel; var int Counter; const string NAME_WOLF = "Wilk"; const int LPS[3] = { 1, 2, 9 };
instance self(C_NPC); instance other(C_NPC);
func void B_Boss(var C_NPC npc, var int points) { if (Hlp_IsValidNpc(npc)) { RX_SetNpcVar(npc, AIVRX_NPC_LP, points); RX_SetNpcVarMaskTrue(npc, VAR_BIT_MASK, 16); }; };
func int B_Points(var int a) { if (a > 3) { return a * 2 + LPS[2]; }; return 1; };
instance KARTHUS(Mst_Default) { name = "Karthus"; level = 30; attribute[1] = level * 2; if (Kapitel >= 2) { B_Boss(self, 5); }; Counter += 1; RX_SetNpcVar(self, 35, attribute[1]); };
instance ONYKS(Mst_Default) { name = NAME_WOLF; B_Boss(self, B_Points(level + 3)); RX_IncNpcVar(self, 9, 2); RX_IncNpcVar(self, 9, 2); };
instance WOLF(Mst_Default) { name = NAME_WOLF; };
instance BROKEN(Mst_Default) { RX_SetNpcVar(self, 7, 1); while (1) { level += 1; }; };
func void Later() { RX_SetNpcVar(self, 53, 2); RX_SetNpcVar(other, 53, LPS[1]); RX_SetNpcVar(self, 54, 3); };
`;
function make(done) {
    const N = T.INSTANCE, I = T.INT, V = T.VOID;
    const external = (name, result, ...args) => [[name, T.FUNC, F.CONST | F.EXTERNAL | (result === V ? 0 : F.RETURN), args.length, -1, 0, result], ...args.map((t, i) => [`${name}.PAR${i}`, t, 0, 1, -1, 0, 0])];
    const sc = new Script([...external("RX_SETNPCVAR", V, N, I, I), ...external("RX_GETNPCVAR", I, N, I), ...external("RX_INCNPCVAR", V, N, I, I),
        ...external("RX_SETNPCVARMASKTRUE", V, N, I, I), ...external("HLP_ISVALIDNPC", I, N)], () => 0, new Uint8Array(0));
    const r = createCompiler(sc).compile([{ name: "GAME.D", text: SOURCE }], { merge: "error", nativeWhile: true });
    assert.ok(r.ok, r.error);
    const symbol = i => { const s = typeof i === "string" ? sc.find(i) : i < sc.size ? sc.sym(i) : null; return s === null ? null : { index: s.index, name: s.name, type: s.type, count: s.count, flags: s.flags, address: s.address, result: s.rtype }; };
    const w = { chapter: 2, log: [], vars: new Map(), people: [], saved: done === undefined ? {} : { "people born": done }, clock: 0, writes: 0 };
    const varsOf = c => { if (!w.vars.has(c)) w.vars.set(c, {}); return w.vars.get(c); };
    w.sc = sc;
    w.of = varsOf;
    w.iv = createInstanceVars({
        symbol, value: (s, at) => s.name === "KAPITEL" ? w.chapter : sc.sym(s.index).values ? sc.sym(s.index).values[at] : 0,
        run: (name, [c, i, v]) => { if (name === "RX_GETNPCVAR") return varsOf(c)[i] || 0; assert.equal(name, "RX_SETNPCVAR"); ++w.writes; varsOf(c)[i] = v; return 0; },
        savegame: { get: (k, normal) => k in w.saved ? w.saved[k] : normal, set: (k, v) => { w.saved[k] = v; } }, everyone: () => w.people.slice(), worldName: () => "NewWorld/NewWorld.zen", log: t => w.log.push(t)
    });
    w.iv.scan({ name: "GAME" }, sc);
    return w;
}
const plain = t => Object.fromEntries(t.values);

test("the instance function is run without the game", () => {
    const { iv, sc } = make();
    assert.deepEqual(plain(iv.told("Karthus")), { 53: 5, 71: 16, 35: 60 });
    assert.deepEqual(plain(iv.told("ONYKS")), { 53: 17, 71: 16, 9: 4 });
    assert.deepEqual(plain(iv.told("WOLF")), {});
    assert.equal(iv.told("NOBODY"), null);
    assert.equal(sc.find("COUNTER").values === undefined ? 0 : sc.find("COUNTER").values[0], 0, "the variables of the game stay");
    const broken = iv.told("BROKEN");
    assert.deepEqual([plain(broken), broken.error], [{ 7: 1 }, "too long"]);
    assert.equal(iv.about({ instance: "KARTHUS" }), "53=5 71=16 35=60");
});

test("the characters of an old savegame get what is missing, once for every world", () => {
    const w = make(), boss = { name: "Karthus", instance: "KARTHUS", health: 100 }, used = { name: "Onyks", instance: "ONYKS", health: 5 };
    const dead = { instance: "KARTHUS", health: 0, dead: true }, hero = { instance: "KARTHUS", health: 5, isPlayer: true };
    w.people = [boss, used, dead, hero, { name: "Wilk", instance: "WOLF", health: 9 }];
    Object.assign(w.of(used), { 53: 3, 71: 512 });
    w.iv.enter(); w.iv.tick(() => 0);
    assert.deepEqual(w.of(boss), { 53: 5, 71: 16, 35: 60 });
    assert.deepEqual(w.of(used), { 53: 3, 71: 528, 9: 4 }, "what it has stays, the bits come together");
    assert.ok(!w.vars.has(dead) && !w.vars.has(hero));
    assert.equal(w.log.length, 1);
    assert.match(w.log[0], /^2 characters of NEWWORLD\.ZEN .*Karthus 53=5 71=16 35=60/);
    assert.deepEqual(w.saved["people born"], ["NEWWORLD.ZEN"]);
    w.of(boss)[53] = 0;
    const n = w.writes;
    w.iv.enter(); w.iv.tick(() => 0);
    assert.equal(w.writes, n, "not again");
});

test("a few in a frame, nothing without the functions of the plugin", () => {
    const w = make(["ADDONWORLD.ZEN"]);
    w.people = Array.from({ length: 5 }, () => ({ instance: "KARTHUS", health: 1 }));
    let t = 0;
    w.iv.enter(); w.iv.tick(() => t += 2);
    assert.ok(w.vars.size < 5 && w.saved["people born"].length === 1);
    for (let i = 0; i < 5; ++i) w.iv.tick(() => t += 2);
    assert.equal(w.vars.size, 5);
    assert.deepEqual(w.saved["people born"], ["ADDONWORLD.ZEN", "NEWWORLD.ZEN"]);
    const other = make();
    other.iv.scan({ name: "GAME" }, { find: () => null, code: null });
    other.people = [{ instance: "KARTHUS", health: 1 }];
    other.iv.enter(); other.iv.tick(() => 0);
    assert.equal(other.iv.told("KARTHUS"), null);
    assert.equal(other.vars.size, 0);
});

test("for the log: where the scripts give a value", () => {
    const { iv } = make();
    assert.equal(iv.places(53), "B_BOSS=B_BOSS.POINTS LATER=2");
    assert.equal(iv.places(54), "LATER=3");
    const log = [], boss = { id: 5, name: "Karthus", instance: "KARTHUS", health: 0 };
    const d = createDeathTalk({ kept: () => null, born: c => iv.about(c), reward: () => "more", log: t => log.push(t) });
    for (const id of [5, 6]) { const c = { ...boss, id }; d.hit({ attacker: { isPlayer: true }, victim: c }); d.asked("RX_GETNPCVAR", [c, 53], 0); d.tick(9999); }
    assert.equal(log[2], "[death] Karthus: its instance KARTHUS gives 53=5 71=16 35=60");
    assert.equal(log.filter(t => t === "[death] more").length, 1, "once");
});
