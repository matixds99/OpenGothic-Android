// The characters far from the hero (mods/union/lib/farnpcs.js): less often in a modification with many of them, in every frame while a scene looks elsewhere
"use strict";
const test = require("node:test"), assert = require("node:assert");
const { createFarNpcs, RANGE, STEP } = require("../../mods/union/lib/farnpcs.js");

function game() {
    const g = { given: [], settings: {}, cam: { x: 0, y: 200, z: 400, free: false }, asked: 0 };
    g.far = createFarNpcs({ world: { setFarTicks: (...a) => g.given.push(a) }, camera: { state: () => { ++g.asked; return g.cam; } }, hero: () => ({ x: 0, y: 0, z: 0 }),
        value: (section, key) => g.settings[`${section}.${key}`] ?? null });
    return g;
}

test("only in a modification that wants it, and told once", () => {
    const g = game();
    g.far.want(false);
    assert.deepStrictEqual(g.given, [[0, 0]]);
    g.far.want(true);
    for (let i = 0; i < 100; ++i) { g.far.want(true); g.far.tick(30); }
    assert.deepStrictEqual(g.given, [[0, 0], [RANGE, STEP]]);
    assert.ok(g.asked < 40, "the camera is not asked in every frame");
    g.far.want(false);
    assert.deepStrictEqual(g.given.at(-1), [0, 0]);
});

test("a scene far from the hero has all of them in every frame", () => {
    const g = game();
    g.far.want(true);
    g.cam = { x: 9000, y: 0, z: 0, free: false };
    g.far.tick(100);
    assert.strictEqual(g.far.isOn(), false);
    g.cam = { x: 0, y: 200, z: 400, free: true };
    g.far.tick(100);
    assert.strictEqual(g.far.isOn(), false);
    g.cam.free = false;
    g.far.tick(100);
    assert.strictEqual(g.far.isOn(), true);
});

test("with a player of another game all of them are in every frame", () => {
    const g = game();
    g.far.want(true);
    g.far.player(1);
    assert.strictEqual(g.far.isOn(), false);
    g.far.player(-1);
    assert.strictEqual(g.far.isOn(), true);
});

test("the player turns it off", () => {
    const g = game();
    g.far.want(true);
    g.settings["Union.bFarCharacters"] = 0;
    g.far.changed();
    assert.strictEqual(g.far.isOn(), false);
    assert.strictEqual(g.far.row("pl").value, false);
    g.settings["Union.bFarCharacters"] = 1;
    g.far.changed();
    assert.strictEqual(g.far.isOn(), true);
});

test("an older APK has neither setFarTicks nor the camera", () => {
    const far = createFarNpcs({ world: {}, camera: null, hero: () => null });
    far.want(true); far.tick(1000);
    assert.doesNotThrow(() => far.changed());
});
