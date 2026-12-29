// How often the plugins that run as DLL have a frame (mods/union/lib/rhythm.js): calm while nothing is going on, the whole pace for a fight,
// a key, a window and a picture that moves or fades
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createRhythm } = require("../../mods/union/lib/rhythm.js");

/// the frames of the plugins in `ms` of a game with a picture every `step` ms
function run(rhythm, { step = 16, ms = 1000, quick = false, cost = 2, saves = true, picture = () => [] }) {
    let owed = 0, n = 0;
    for (let t = 0; t < ms; t += step) { owed += step; if (rhythm.due(owed, cost, quick, saves)) { rhythm.done(picture(++n), owed); owed = 0; } }
    return n;
}
/// a world that has been there for a while
function calm() { const r = createRhythm(); for (let i = 0; i < 600; ++i) r.done([], 16); return r; }

test("a new world has the whole pace, then the calm one is half of it", () => {
    const r = createRhythm();
    assert.equal(run(r, {}), 63);
    for (let i = 0; i < 600; ++i) r.done([], 16);
    assert.equal(run(r, {}), 31);
    assert.equal(run(calm(), { step: 8 }), 31, "a screen with 120 Hz");
    assert.equal(run(calm(), { step: 33 }), 31, "a game with 30 frames has every one of them");
    r.newGame();
    assert.equal(run(r, {}), 63, "another world");
});

test("a fight, a key or a window has the whole pace, the setting too", () => {
    assert.equal(run(calm(), { quick: true }), 63);
    assert.equal(run(calm(), { saves: false }), 63);
    assert.equal(run(calm(), { quick: true, step: 8 }), 62, "never more than about 60");
});

test("a picture that fades or moves has the whole pace, a bar that grows has not", () => {
    assert.ok(run(calm(), { picture: n => [{ x: 1, y: 1, width: 10, color: ((255 - n) << 24) >>> 0 }] }) > 55);
    assert.ok(run(calm(), { picture: n => [{ x: n, y: 1, width: 10, color: 5 }] }) > 55);
    const bar = calm(), picture = n => [{ x: 1, y: 1, width: n, color: 5 }];
    run(bar, { picture, ms: 1200 });
    assert.equal(run(bar, { picture }), 31, "the bar is there since a second");
});

test("a slow phone keeps a third of its time for the plugins", () => {
    assert.equal(run(calm(), { quick: true, cost: 16 }), 21);
    assert.ok(run(calm(), { cost: 100 }) >= 12, "never more than 50 ms apart, and the next frame");
});
