// The Blink of the hero with two taps on the screen (mods/union/lib/blink.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createBlink } = require("../../mods/union/lib/blink.js");

function game() {
    const g = { now: 1000, said: [], effects: [], called: [], sounds: [], rays: [], vars: {}, ground: { x: 500, y: 20, z: 900, ny: 1 }, roof: null, scrolls: 2 };
    g.h = { x: 0, y: 0, z: 0, mana: 100, weaponState: 6, handItem: "ITRU_BLINK", setPosition(...p) { [this.x, this.y, this.z] = p; return true; }, setMana(v) { this.mana = v; },
        removeItem: (n, c) => { g.scrolls -= c; }, itemCount: () => g.scrolls };
    const b = createBlink({ hero: () => g.h, ray: (...a) => { g.rays.push(a); return a[1] === g.ground?.y + 40 ? g.roof : g.ground; }, effect: (...a) => g.effects.push(a), sound: (...a) => g.sounds.push(a), call: n => g.called.push(n),
        variable: n => g.vars[n] === undefined ? null : g.vars[n], say: t => g.said.push(t), language: () => "pl", clock: () => g.now });
    g.tap = (after = 200, x = 4000, y = 4000) => { g.now += after; b.tap({ x, y, fromX: 0, fromY: 200, fromZ: -300, dirX: 0, dirY: 0, dirZ: 1 }); };
    g.twice = () => { g.tap(5000); g.tap(); };
    g.at = () => [g.h.x, g.h.y, g.h.z, g.h.mana];
    return g;
}

test("two quick taps: the hero is there, 60 mana for the rune, 30 and the scroll itself for the scroll", () => {
    const g = game();
    g.tap(); assert.deepEqual(g.at(), [0, 0, 0, 100], "one tap is nothing");
    g.tap(); assert.deepEqual(g.at(), [500, 20, 900, 40]);
    assert.deepEqual(g.rays[0], [0, 200, -300, 0, 200, 2700], "30 m from the camera");
    assert.equal(g.effects.length, 2); assert.deepEqual(g.sounds, [[500, 20, 900]], "heard where he is now");
    g.tap(); assert.equal(g.h.mana, 40, "a third one begins anew");
    g.h.handItem = "ItSc_Blink"; g.twice();
    assert.deepEqual([g.h.mana, g.scrolls, g.called], [10, 1, []]);
    g.h.mana = 30; g.twice();
    assert.deepEqual([g.h.mana, g.scrolls, g.called], [0, 0, ["UNION_PUT_AWAY"]], "the last scroll: the hand goes down");
});

test("slow taps, taps far from each other, other spells and other weapons do nothing", () => {
    const g = game();
    g.tap(); g.tap(600); g.tap(200, 6000); g.tap(200, 6000, 6000);
    assert.equal(g.h.mana, 100);
    for (const change of [{ handItem: "ITRU_LIGHT" }, { weaponState: 3 }, { dead: true }, { talking: true }]) {
        const o = game(); Object.assign(o.h, change); o.twice();
        assert.deepEqual([o.at(), o.said], [[0, 0, 0, 100], []]);
    }
});

test("no mana, nothing in reach, a steep ground, a low roof, a place where the scripts forbid it: a line on the screen, and nothing is paid", () => {
    const no = (change, text) => { const g = game(); change(g); const mana = g.h.mana; g.twice(); assert.deepEqual([g.at(), g.said], [[0, 0, 0, mana], [text]]); };
    no(g => { g.h.mana = 59; }, "Za mało many.");
    no(g => { g.ground = null; }, "Za daleko.");
    no(g => { g.ground.ny = 0.5; }, "Nie można się tam przenieść.");
    no(g => { g.roof = {}; }, "Nie można się tam przenieść.");
    no(g => { g.vars.RX_BLOCKBLINK = 1; }, "Nie można się tam przenieść.");
});
