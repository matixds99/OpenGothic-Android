// A character without room at its bench or bed does not try it in every frame (mods/union/lib/mobtries.js), and the log names the slow places (lib/slowlog.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createMobTries } = require("../../mods/union/lib/mobtries.js");
const { createSlowLog, watchMemory } = require("../../mods/union/lib/slowlog.js");
const { createPlaces } = require("../../mods/union/lib/places.js");
const PLACE = "oCMobInter::StartInteraction";

function world(told) {
    const g = { time: 5000, log: [], work: 0, costs: 0 };
    const places = createPlaces({ list: () => [{ name: PLACE }], wrap: (n, f) => { g.wrapped = f; } }, { told: told ? told(g) : null, clock: () => g.time });
    g.places = places;
    assert.equal(createMobTries({ first: places.first, clock: () => g.time, log: t => g.log.push(t) }), true);
    // a place that gives undefined: the game does its work itself
    const engine = () => { ++g.work; g.time += g.costs; return 0; };
    g.ask = (who, scheme = "BENCH") => { const r = g.wrapped(who, ["", scheme, 0, 1], engine); return r === undefined ? engine() : r; };
    return g;
}
const man = more => ({ id: 7, name: "Obywatel", x: 100, y: 0, z: 0, ...more });

test("a character that has no room tries it after 1, 2, 4 and 8 s and not in every frame", () => {
    const g = world(), at = [], begin = g.time;
    for (let n = 0; g.time < begin + 30000; g.time += 20) { g.ask(man()); if (g.work > n) { n = g.work; at.push(g.time - begin); } }
    assert.deepEqual(at, [0, 1000, 3000, 7000, 15000, 23000]);
    assert.equal(g.log.length, 1);
    assert.match(g.log[0], /^\[mob\] Obywatel \(7\) has no room at a thing without a name \(BENCH\), 100 0 0/);
});

test("a far one is asked 4 times in a second: the same", () => {
    const g = world();
    for (let i = 0; i < 40; ++i, g.time += 250) g.ask(man());
    assert.equal(g.work, 4);
});

test("the hero, another thing, another place and a later time are left to the game", () => {
    const g = world();
    for (let i = 0; i < 5; ++i, g.time += 20) g.ask(man({ isPlayer: true }));
    assert.equal(g.work, 5);
    g.ask(man()); g.ask(man({ id: 8 })); g.ask(man(), "BED"); g.ask(man({ x: 200 }), "BED");
    assert.equal(g.work, 9);
    g.time += 1500;                 // it has sat there and sits down again
    g.ask(man({ x: 200 }), "BED");
    assert.equal(g.work, 10);
    assert.deepEqual(g.log, []);
});

test("an older program has no such place", () => {
    assert.equal(createMobTries({ first: createPlaces({ list: () => [], wrap() { } }).first }), false);
});

test("the log names the place that took long, a few times", () => {
    const g = world(g => createSlowLog({ log: t => g.log.push(t) }));
    g.places.around(PLACE, (self, args, original) => original());        // as lib/doors.js: the work of the game is in the time then
    g.costs = 13;
    for (let i = 0; i < 10; ++i) { g.time += 5000; g.ask(man()); }
    assert.deepEqual(g.log, Array(4).fill(`[slow] ${PLACE} of Obywatel (7) (BENCH) took 13 ms`));
    g.log.length = 0; g.costs = 3; g.ask(man({ id: 9 }));
    assert.deepEqual(g.log, []);
});

test("the result of a place is the same with the clock around it", () => {
    let f = null;
    const p = createPlaces({ list: () => [{ name: "A" }], wrap: (n, fn) => { f = fn; } }, { told() { } });
    p.around("A", (self, args) => args[0] === 1 ? 5 : undefined);
    assert.deepEqual([f(null, [1], () => 9), f(null, [2], () => 9)], [5, 9]);
});

test("the cleaning of the memory is a line in the log, and an engine without the registry is fine", () => {
    const log = [], held = []; let time = 0, gone = null;
    class Registry { constructor(fn) { gone = fn; } register(o) { held.push(o); } }
    assert.equal(watchMemory({ Registry, clock: () => time, log: t => log.push(t) }) instanceof Registry, true);
    time = 42000; gone(); time = 50000; gone();
    assert.deepEqual(log.map(t => t.match(/\d+ s/)[0]), ["42 s", "8 s"]);
    assert.equal(held.length, 3);
    assert.equal(watchMemory({ Registry: undefined }), null);
});
