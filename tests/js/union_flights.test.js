// The effects of a plugin that fly (mods/union/lib/flights.js, 0.9.73): the bolts of a boss
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createFlights } = require("../../mods/union/lib/flights.js");

function stage(more = {}) {
    const seen = [], hits = [], bangs = [], hero = { id: 1, ptr: 0x100, isPlayer: true, x: 1000, y: 0, z: 0 }, boss = { id: 2, ptr: 0x200, name: "B", x: 0, y: 0, z: 0, target: hero }, friend = { id: 3, ptr: 0x300, x: 500, y: 0, z: 0 };
    let now = 1000, next = 0;
    const people = [boss, friend, hero], objects = { character: p => people.find(c => c.ptr === p), npcObject: c => c.ptr, heightOf: () => 180 };
    const fx = { info: n => n === "SPELLFX_X" ? { particles: "MFX_X", speed: 1000, light: 100, sound: "", hit: "X_WALL", hitNpc: "X_MAN" } : null,
        add: (n, x, y, z) => { seen.push([n, x, y, z]); return ++next; }, move: (id, ...at) => { seen.push([id, ...at.map(Math.round)]); return true; }, remove: id => { seen.push(["gone", id]); return true; }, ...more.fx };
    const f = createFlights({ fx, ray: more.ray || null, near: () => people, objects, hurt: (...a) => hits.push(a), bang: (n, ...at) => bangs.push([n, ...at.map(Math.round)]), clock: () => now });
    f.frame();
    const run = ms => { for (let i = 0; i < ms; i += 20) { now += 20; f.frame(); } };
    return { f, run, seen, hits, bangs, hero, boss };
}

test("a bolt flies from the middle of the one to the middle of the other, passes a friend and hurts the hero once", () => {
    const g = stage();
    let done = 0;
    assert.equal(g.f.begin({ name: "SPELLFX_X", from: [0, 0, 0], to: [1000, 0, 0], owner: g.boss.ptr, damage: 50, kind: 8, done: () => ++done }), true);
    assert.deepEqual(g.seen[0], ["MFX_X", 0, 90, 0]);
    g.run(500);
    assert.deepEqual([g.hits.length, g.f.count()], [0, 1]);
    g.run(1000);
    assert.deepEqual(g.hits, [[g.hero.ptr, g.boss.ptr, 50, 8, 0]]);
    assert.deepEqual([g.bangs.length, g.bangs[0][0], g.f.count(), done], [1, "X_MAN", 0, 1]);
    assert.deepEqual(g.seen.at(-1), ["gone", 1]);
});

test("a fan of bolts at once, they end at a wall or at the end of their way", () => {
    const g = stage({ ray: (x, y, z, a) => a < -300 ? { x: -300, y, z, nx: 1, ny: 0, nz: 0 } : null });
    for (const [x, z] of [[-800, 0], [0, 800], [0, -800]]) assert.equal(g.f.begin({ name: "SPELLFX_X", from: [0, 90, 0], to: [x, 90, z], owner: g.boss.ptr, damage: 50, kind: 8 }), true);
    assert.equal(g.f.count(), 3);
    g.run(2000);
    assert.deepEqual([g.f.count(), g.hits.length, g.bangs], [0, 0, [["X_WALL", -300, 90, 0]]]);
});

test("what does not fly: no such effect, too near, an older app without particles; an app without effects.info guesses the names", () => {
    const g = stage(), way = { from: [0, 0, 0], to: [900, 0, 0], owner: 0x200 };
    assert.equal(g.f.begin({ name: "NO", ...way }), false);
    assert.equal(g.f.begin({ name: "SPELLFX_X", ...way, to: [10, 0, 0] }), false);
    assert.equal(createFlights({ objects: {} }).begin({ name: "SPELLFX_X", ...way }), false);
    const asked = [], old = stage({ fx: { info: undefined, add: n => { asked.push(n); return n === "MFX_BOLT" ? 5 : 0; } } });
    assert.equal(old.f.begin({ name: "SPELLFX_BOLT", ...way }), true);
    assert.deepEqual(asked, ["MFX_BOLT_CAST", "MFX_BOLT"]);
    old.f.clear();
    assert.equal(old.f.count(), 0);
});
