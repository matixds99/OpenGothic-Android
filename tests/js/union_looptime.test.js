// The loops of the states of the characters (mods/union/lib/looptime.js): quick only in an APK where a new state does not wait behind them
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { quickLoops, QUICK_MS } = require("../../mods/union/lib/looptime.js");

function world(answers) {
    const w = { now: 0, setLoopTime(ms) { w.now = ms; return answers ? ms : undefined; } };
    return w;
}

test("an APK that starts the new state after one loop has the quick loops", () => {
    const w = world(true), said = [];
    assert.equal(quickLoops(w, true, t => said.push(t)), QUICK_MS);
    assert.equal(w.now, QUICK_MS);
    quickLoops(w, false, () => { });
    assert.equal(w.now, 0);
    assert.deepEqual(said, []);
});

test("in the APK of 0.9.67 to 0.9.69 the loops stay as without mods", () => {
    const w = world(false), said = [];
    assert.equal(quickLoops(w, true, t => said.push(t)), 0);
    assert.equal(w.now, 0);
    assert.equal(said.length, 1);
});

test("an older APK has no setLoopTime", () => assert.equal(quickLoops({}, true, () => { }), 0));
