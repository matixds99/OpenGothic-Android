// A guide waits for the hero who stays behind (mods/union/lib/guides.js)
"use strict";
const test = require("node:test"), assert = require("node:assert");
const { createGuides } = require("../../mods/union/lib/guides.js");
const { callScript } = require("../../mods/union/lib/scriptcalls.js");

function game() {
    const g = { time: 0, loop: null, calls: [], runs: true, log: [] };
    const hero = { id: 1, isPlayer: true, x: 0, y: 0, z: 0 }, guide = { id: 7, name: "Lares", state: "ZS_Guide_Player", x: 300, y: 0, z: 0 }, other = { id: 8, state: "ZS_TALK", x: 2000, y: 0, z: 0 };
    g.g = createGuides({
        npcs: { nearby: () => [hero, guide, other] }, world: { waypoint: n => n === "GOAL" ? { x: 10000, y: 0, z: 0 } : null }, hero: () => hero, ready: () => g.runs, now: () => g.time, log: t => g.log.push(t),
        first: (name, fn) => { assert.equal(name, "oCNpc_States::DoAIState"); g.loop = fn; return true; },
        call: (name, c) => { if (name === "UNION_GOAL") return c.goal ?? "GOAL"; g.calls.push([name, c.id]); return null; }
    });
    g.step = (ms = 300) => { g.time += ms; g.g.tick(); };
    return Object.assign(g, { hero, guide, other });
}

test("far behind him: he stops, looks at the hero and his loop rests; near again he goes on at once", () => {
    const g = game();
    g.step(1000);
    assert.equal(g.loop, null, "nobody waits: the states are not watched");
    g.guide.x = 1200; g.step();
    assert.deepEqual(g.calls, [["UNION_NEW_ORDERS", 7], ["UNION_LOOK_AT", 7]]);
    assert.deepEqual([g.loop(g.guide, [0]), g.loop(g.guide, [1]), g.loop(g.guide, [-1]), g.loop(g.other, [0])], [0, undefined, undefined, undefined]);
    g.hero.x = 400; g.step(); assert.ok(g.g.isWaiting(7), "8 m: he waits still");
    g.step(900); assert.equal(g.calls.length, 3, "he turns to him again");
    g.hero.x = 700; g.step();
    assert.deepEqual([g.g.isWaiting(7), g.loop], [false, null]);
});

test("the hero is ahead: nobody waits for him", () => {
    const g = game();
    g.hero.x = 3000; g.step(1000);
    assert.equal(g.g.isWaiting(7), false);
    g.guide.goal = ""; g.step();
    assert.equal(g.g.isWaiting(7), true, "a goal that nobody knows: the distance alone");
});

test("another state, a death, another world: his loop is free", () => {
    for (const end of [g => { g.guide.state = "ZS_TALK"; }, g => { g.guide.state = "ZS_Guide_PlayerWait"; }, g => { g.guide.dead = true; }, g => { g.runs = false; }]) {
        const g = game();
        g.guide.x = 1500; g.step(1000); assert.ok(g.g.isWaiting(7));
        end(g); g.step();
        assert.deepEqual([g.g.isWaiting(7), g.loop], [false, null]);
    }
    const g = game();
    g.guide.x = 1500; g.step(1000); g.g.newGame();
    assert.deepEqual([g.g.isWaiting(7), g.loop], [false, null]);
});

test("the functions of the scripts come only with what they need", () => {
    const has = names => callScript({ find: n => names.includes(n) ? { count: 1 } : null });
    const all = has(["C_NPC", "C_NPC.WP", "AI_TURNTONPC", "C_NPC.BODYSTATEINTERRUPTABLEOVERRIDE"]);
    for (const f of ["string UNION_GOAL", "void UNION_LOOK_AT", "int UNION_HOLDS"]) assert.ok(all.includes(`func ${f}(`), f);
    assert.equal(has(["C_NPC"]), "");
});
