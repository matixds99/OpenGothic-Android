// The page "Okno NB": the size of the window of the button NB (mods/union/lib/nbsize.js), and the icons of it (mods/union/lib/nbicons.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createNbSize } = require("../../mods/union/lib/nbsize.js");
const { createNbWindow } = require("../../mods/union/lib/nbwindow.js");
const { iconOf } = require("../../mods/union/lib/nbicons.js");

test("the size is kept in the settings, a strange value is the nearest one", () => {
    const kept = {}, s = createNbSize({ value: (section, key) => section === "Union" && kept[key] !== undefined ? kept[key] : null, set: v => Object.assign(kept, v) });
    const row = () => s.view("pl").rows[0];
    assert.deepEqual([s.factor(), row().items[row().value]], [1, "100%"]);
    s.change("size", 0); assert.deepEqual([s.factor(), kept.iNbWindowSize], [0.6, 60]);
    s.change("size", 99); assert.equal(s.factor(), 0.6);
    s.change("reset"); assert.deepEqual([s.factor(), kept.iNbWindowSize], [1, undefined]);
    kept.iNbWindowSize = "500"; s.change("size", 99); assert.equal(s.factor(), 1.4);
    assert.ok(s.view("en").rows[1].hint.includes("Edit HUD layout"));
});

test("a smaller and a larger window: around the middle, never larger than the screen, a tap on a tile finds it", () => {
    const sizes = [];
    for (const factor of [0.6, 1, 1.4]) for (const size of [{ width: 2400, height: 1080 }, { width: 1080, height: 2400 }]) {
        const calls = [], nb = createNbWindow({
            screen: { size: () => size, textSize: s => ({ width: s.length * 60, height: 230 }) }, language: () => "pl", hero: () => ({ valid: true }), bag: () => [], variable: () => null, text: () => null, call() { }, say() { }, factor: () => factor,
            keys: { hasAmmo: () => false, growth: { exists: () => true, can: () => true, open: () => calls.push("snc") }, gods: { exists: () => false }, summons: { exist: () => false } }, calm: { exists: () => true, get: () => false, set() { } }, uses: { tick() { }, used() { } },
            tools: { hasStyles: () => false, hasTools: () => false }, recipes: { exists: () => false }, wisp: { exists: () => false }
        });
        nb.tick(1000, true); nb.press();
        const all = nb.tick(400, true), panel = all.filter(e => e.color === 0xF014161B), left = Math.min(...panel.map(e => e.x)), right = Math.max(...panel.map(e => e.x + e.width));
        assert.ok(Math.abs(left + right - 8192) < 30 && left >= 0 && panel.every(e => e.y >= 0 && e.y + e.height <= 8200));
        sizes.push(right - left);
        const snc = all.find(e => e.text === "SnC"); for (const phase of ["down", "up"]) nb.touch({ x: snc.x + 2, y: snc.y + 2, phase });
        assert.deepEqual(calls, ["snc"]);
    }
    assert.ok(sizes[0] < sizes[2] && sizes[2] < sizes[4]);
});

test("every icon is there, in its square, and not of too many strips", () => {
    for (const name of ["snc", "ammo", "summons", "focus", "potions", "druid", "RABBIT", "KEILER", "DRAGONSNAPPER", "FIREWARAN", "SPIDER", "GOBLIN_SHAMAN", "HARPIE", "DRAKE", "SKELETON"]) {
        const all = iconOf(name);
        assert.ok(all.length > 20 && all.length < 260, `${name}: ${all.length}`);
        assert.ok(all.every(([x, y, w, h]) => x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 1.001 && y + h <= 1.001), name);
        assert.equal(iconOf(name), all);
    }
});
