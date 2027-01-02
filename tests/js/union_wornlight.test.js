// The fire and the light of a torch and a lantern of a plugin (mods/union/lib/wornlight.js) in an app that does not play the effect of a thing itself
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createWornLight, isNative } = require("../../mods/union/lib/wornlight.js");

function game({ info = { particles: "FLAME", light: 0 }, known = ["FLAME", "UNION_NO_PARTICLES"] } = {}) {
    const g = { h: { x: 1000, y: 50, z: 2000, rotation: 90 }, there: new Map(), next: 0, effect: { TORCH: "SPELLFX_FIRE_TORCH", CROWN: "SPELLFX_AURA" }, asked: 0 };
    const effects = { info: () => { ++g.asked; return info; }, texture: () => true, particles: () => true,
        add: (p, x, y, z, o) => { if (!known.includes(p)) return 0; g.there.set(++g.next, { p, at: [x, y, z].map(Math.round), ...o }); return g.next; },
        move: (id, x, y, z) => { const e = g.there.get(id); if (e === undefined) return false; e.at = [x, y, z].map(Math.round); return true; }, remove: id => g.there.delete(id) };
    g.light = createWornLight({ hero: () => g.h, effects, effectOf: i => g.effect === null ? null : g.effect[i] || "" });
    g.all = () => [...g.there.values()];
    return g;
}

test("a torch in the left hand burns at the hand, goes with the hero and is gone with the torch", () => {
    const g = game();
    g.light.tick(); assert.equal(g.there.size, 0);
    g.light.set("BIP01 L HAND", "TORCH"); g.light.tick(); g.light.tick();
    assert.deepEqual(g.all(), [{ p: "FLAME", at: [958, 205, 2035], light: 1200, color: "#ffc080", loop: true }], "he looks along z, his left is -x");
    g.h.rotation = 0; g.light.tick(); assert.deepEqual(g.all()[0].at, [1035, 205, 2042]);
    g.light.set("BIP01 L HAND", "TORCH"); g.light.tick(); assert.deepEqual([g.next, g.asked], [1, 1], "the same torch again is no new fire");
    g.light.set("BIP01 L HAND", ""); assert.equal(g.there.size, 0);
});

test("the light is there without the particles, after another world, and when the scripts are read later", () => {
    const g = game({ info: { particles: "", light: 700 } }), effect = g.effect;
    g.effect = null; g.light.set("BIP01 L HAND", "TORCH"); g.light.tick(); assert.equal(g.there.size, 0);
    g.effect = effect; g.light.tick(); assert.deepEqual([g.all()[0].p, g.all()[0].light], ["UNION_NO_PARTICLES", 700]);
    g.there.clear(); g.light.tick(); assert.equal(g.there.size, 1);
    g.light.enter(); g.light.tick(); assert.equal(g.there.size, 0);
});

test("nothing for a thing that does not shine or that the game cannot show", () => {
    const g = game(); g.light.set("BIP01 L HAND", "CROWN"); g.light.set("BIP01 HEAD", "TORCH"); g.light.tick(); assert.equal(g.there.size, 0);
    const none = game({ known: [] }); none.light.set("BIP01 L HAND", "TORCH"); none.light.tick(); none.light.tick(); assert.equal(none.asked, 1);
    assert.deepEqual([isNative({ setDecor(a, b) { return a + b; } }), isNative({ setDecor(a, b, c) { return a + b + c; } }), isNative({})], [false, true, false]);
});
