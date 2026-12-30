// A character that gets another enemy in a fight begins its state again (mods/union/lib/newtarget.js), and what the scripts ask about one that the
// hero has killed, for the log (lib/deathtalk.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createNewTarget } = require("../../mods/union/lib/newtarget.js");
const { createDeathTalk } = require("../../mods/union/lib/deathtalk.js");
const { callScript } = require("../../mods/union/lib/scriptcalls.js");
const { Script, createCompiler, T, F } = require("../../mods/union/lib/compiler.js");
const { machine } = require("./daedalus_machine.js");

const NAMES = { 7: "ZS_ATTACK", 8: "ZS_MM_Attack", 9: "ZS_TALK" };
function make() {
    const s = { calls: [], log: [], on: true, watched: null };
    const t = createNewTarget({ watch: (n, fn) => { assert.equal(n, "AI_StartState"); s.watched = fn; return true; }, symbol: i => i in NAMES ? { name: NAMES[i] } : null,
        call: (...a) => { s.calls.push(a); return null; }, on: () => s.on, log: l => s.log.push(l) });
    assert.equal(t.start(), true);
    s.starts = (c, state, end) => s.watched([c, state, end, ""]);
    return s;
}

test("the state of the fight begins again for another enemy", () => {
    const s = make(), golem = { name: "Ognisty golem", state: "ZS_MM_ATTACK", target: { name: "player" } }, man = { name: "Im'Arah", state: "ZS_ATTACK" };
    assert.equal(s.starts(golem, 8, 0), undefined, "the answer of the game stays");
    s.starts(man, 7, 0);
    assert.deepEqual(s.calls, [["UNION_ATTACK_BEAST_AGAIN", golem], ["UNION_ATTACK_AGAIN", man]]);
    assert.match(s.log[0], /Ognisty golem begins ZS_MM_ATTACK again, target player/);
});

test("nothing for another state, with the end of the state, for the hero and without plugins", () => {
    const s = make(), c = { state: "ZS_MM_ATTACK" };
    s.starts(c, 8, 1);                                       // the game does it itself; it is also the order of this file
    s.starts(c, 7, 0); s.starts(c, 9, 0); s.starts(c, 99, 0); s.starts(null, 8, 0);
    s.starts({ state: "ZS_TALK" }, 9, 0);
    s.starts({ state: "ZS_MM_RTN_ROAM" }, 8, 0);             // a new state, the game begins it
    s.starts({ state: "ZS_ATTACK", isPlayer: true }, 7, 0);
    s.on = false; s.starts(c, 8, 0);
    assert.deepEqual(s.calls, []);
});

test("the functions of the scripts: the state with its beginning, the target", () => {
    const V = T.VOID, N = T.INSTANCE, I = T.INT, S = T.STRING, FN = T.FUNC;
    const external = (name, ...args) => [[name, FN, F.CONST | F.EXTERNAL, args.length, -1, 0, V], ...args.map((t, i) => [`${name}.PAR${i}`, t, 0, 1, -1, 0, 0])];
    const sc = new Script([...external("AI_STARTSTATE", N, FN, I, S), ...external("NPC_SETTARGET", N, N)], () => 0, new Uint8Array(0)), c = createCompiler(sc);
    assert.ok(c.compile([{ name: "GAME.D", text: "class C_NPC { var int id; }; func void ZS_Attack() {}; func void ZS_MM_Attack() {};" }], { merge: "error" }).ok);
    const text = callScript(sc), r = c.compile([{ name: "UNION.D", text }], { merge: "error" });
    assert.ok(r.ok, r.error);
    const got = [], m = machine(sc, { AI_STARTSTATE: (...a) => { got.push(a); }, NPC_SETTARGET: (...a) => { got.push(a); } }), a = { id: 1 }, b = { id: 2 };
    m.call("UNION_ATTACK_AGAIN", a); m.call("UNION_ATTACK_BEAST_AGAIN", a); m.call("UNION_SET_TARGET", a, b); m.call("UNION_SET_TARGET", a, null);
    assert.deepEqual(got.map(x => x.length), [4, 4, 2, 2]);
    assert.deepEqual([got[0][2], got[1][2], got[0][3]], [1, 1, ""]);
    assert.notEqual(got[0][1], got[1][1], "the state of the men and the one of the monsters");
    assert.deepEqual(got.slice(2).map(([x, y]) => [x, y || null]), [[a, b], [a, null]]);
});

test("the log tells what the scripts have asked about one that the hero has killed", () => {
    const log = [], boss = { id: 5, serial: 50, name: "Im'Arah", instance: "IMARAH", health: 100 }, wolf = { id: 6, serial: 60, name: "Wilk", health: 0 }, hero = { isPlayer: true, health: 5 };
    const d = createDeathTalk({ kept: c => c === boss ? { vars: "1h:5" } : null, log: t => log.push(t) });
    d.asked("RX_GETNPCVAR", [boss, 53], 5);                  // nobody has hit it
    d.hit({ attacker: hero, victim: boss }); d.hit({ attacker: boss, victim: hero }); d.hit({ attacker: boss, victim: wolf });
    d.asked("RX_GETNPCVAR", [boss, 53], 5);                  // it lives
    boss.health = 0;
    d.asked("RX_GETNPCVAR", [boss, 53], 5); d.asked("RX_GETNPCVAR", [boss, 53], 5); d.asked("RX_ISX", [boss, hero, "a"], 1); d.asked("RX_GETNPCVAR", [wolf, 53], 2); d.asked("NOTHING", [], 0);
    d.tick(1000); assert.equal(log.length, 0);
    d.tick(2500);
    assert.deepEqual(log, ['[death] Im\'Arah: the scripts have asked RX_GETNPCVAR(53)=5 RX_ISX(hero,"a")=1', '[death] Im\'Arah: the plugins keep {"vars":"1h:5"}']);
    d.asked("RX_GETNPCVAR", [boss, 53], 5); d.tick(5000);
    assert.equal(log.length, 2, "only once");
});
