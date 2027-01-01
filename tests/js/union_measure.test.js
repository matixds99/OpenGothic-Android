// The line in the log about what the plugins cost (mods/union/lib/measure.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createMeasure, functionNames } = require("../../mods/union/lib/measure.js");

test("one line after 60 frames, the next one a minute later, a fight has its own", () => {
    let now = 0, on = false, fight = false;
    const lines = [], union = { version: 7, measure(v) { const was = on; on = v; return was ? { instructions: 6000000, answers: 60000, ms: 240, by: [[0x75EAE0, 30000, 120], [0x1234, 60, 6]] } : null; } };
    const m = createMeasure({ union, nameOf: a => a === 0x75EAE0 ? "oCNpc::GetBodyState" : "", fights: () => fight, clock: () => now, log: t => lines.push(t) });
    const run = ms => { for (const end = now + ms; now < end; now += 20) { m.before(); now += 10; m.after(); } };
    run(19000);
    assert.deepEqual([lines.length, on], [0, false]);
    run(5000);
    assert.deepEqual(lines.slice(0, 1), ["[measure] a frame of the plugins: 10.0 ms, 100000 instructions, 1000 answers in 4.0 ms; the most: oCNpc::GetBodyState 500x 2.00 ms, 0x1234 1.00x 0.10 ms"]);
    assert.equal(on, false);
    run(25000); fight = true; run(5000);
    assert.equal(lines.length, 4);
    assert.match(lines[2], /in a fight/);
    run(1000); assert.equal(lines.length, 4);
    m.stop(); assert.equal(on, false);
});

test("an older app is not asked", () => {
    const m = createMeasure({ union: {}, nameOf: () => "", log() { throw new Error("nothing to tell"); } });
    for (let i = 0; i < 100; ++i) { m.before(); m.after(); }
    m.stop();
});

test("the names of both games", () => {
    assert.equal(functionNames("G2")(0x75EBF0), "oCNpc::HasBodyStateModifier");
    assert.equal(functionNames("G1")(0x6B8250), "oCNpc::HasBodyStateModifier");
    assert.equal(functionNames("G2")(1), "");
});

test("a slow picture is told at once, with what the scripts ask the plugins", () => {
    let now = 0, on = false;
    const lines = [], union = { version: 8, measure(v) { const was = on; on = v; return was ? { instructions: 0, answers: 0, ms: 0, by: [] } : null; } };
    const m = createMeasure({ union, nameOf: () => "", clock: () => now, log: t => lines.push(t) });
    const run = (n, dt) => { for (let i = 0; i < n; ++i) { now += dt; m.picture(dt); assert.equal(m.script("RX_ISNPC", () => { now += 2; return 7; }), 7); m.before(); m.after(); } };
    run(1300, 20);
    assert.equal(lines.length, 2);
    run(90, 55);
    assert.equal(lines.length, 4);
    assert.match(lines[3], /^\[measure\] a slow picture every 55 ms; the scripts ask the plugins 1 times in it, 2\.0 ms; the most: RX_ISNPC 1\.0x 2\.00 ms$/);
    run(200, 55);
    assert.equal(lines.length, 4);
});
