// AI_UseMob with a state that the mob does not have (mods/union/lib/mobstates.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createMobStates, stateToReach } = require("../../mods/union/lib/mobstates.js");
const { createPlaces } = require("../../mods/union/lib/places.js");

test("the last state of the mob is enough, as in the original engine; state 0 is the way back", () => {
    // state now, states of the mob, wanted
    assert.equal(stateToReach(1, 1, 5), 1);
    assert.equal(stateToReach(0, 1, 5), 1, "it is on its way");
    assert.equal(stateToReach(0, 1, 1), undefined);
    assert.equal(stateToReach(1, 3, 3), undefined);
    assert.equal(stateToReach(1, 1, 0), -1);
});

test("Brian at the grindstone does not work for ever, and the log says it once", () => {
    const wrapped = {}, log = [];
    const places = createPlaces({ list: () => [{ name: "oCMobInter::AI_UseMobToState" }], wrap: (n, f) => { wrapped[n] = f; } });
    assert.equal(createMobStates({ around: places.around, log: t => log.push(t) }), true);
    const ask = (...args) => wrapped["oCMobInter::AI_UseMobToState"]({ name: "Brian" }, args, () => args[3]);
    assert.equal(ask("BSSHARP", 1, 1, 5), 1);
    assert.equal(ask("BSSHARP", 1, 1, 5), 1);
    assert.equal(ask("BSSHARP", 0, 1, 1), 1, "the game itself");
    assert.equal(ask("BSSHARP", 1, 1, 0), -1);
    assert.deepEqual(log, ["[mob] Brian at BSSHARP: the scripts want the state 5, it has 1: 1 is enough", "[mob] Brian at BSSHARP: the scripts want the state 0, it has 1: the character leaves it"]);
});

test("an older program has no such place", () => {
    assert.equal(createMobStates({ around: createPlaces({ list: () => [], wrap() { } }).around }), false);
});
