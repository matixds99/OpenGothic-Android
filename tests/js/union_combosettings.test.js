// The page "Przycisk COMBO": the times of the button of the combo (mods/union/lib/combosettings.js) and what lib/hotkeys.js does with them
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createComboSettings, NORMAL } = require("../../mods/union/lib/combosettings.js");
const { createHotkeys } = require("../../mods/union/lib/hotkeys.js");
const { createGameSettings } = require("../../mods/union/lib/gamesettings.js");

function page(kept = {}) {
    const s = createComboSettings({ value: (section, key) => section === "Union" && kept[key] !== undefined ? kept[key] : null,
        set: values => { for (const [k, v] of Object.entries(values)) if (v === undefined) delete kept[k]; else kept[k] = v; } });
    const row = id => s.view("pl").rows.find(r => r.id === id);
    return { s, kept, row, choose: (id, ms) => { const i = row(id).items.indexOf(`${ms} ms`); assert.ok(i >= 0, `${id} ${ms}`); s.change(id, i); } };
}

test("the page shows the times, keeps a choice at once and brings the normal ones back", () => {
    const p = page();
    assert.deepEqual(p.s.times(), NORMAL);
    for (const id of ["left", "after", "blow", "pause"]) assert.equal(p.row(id).items[p.row(id).value], `${NORMAL[id]} ms`);
    assert.equal(p.row("").hint, "strzałka 0-300 ms, cios 200-300 ms");
    p.choose("left", 450); p.choose("after", 0); p.choose("blow", 250); p.choose("pause", 1000);
    assert.deepEqual(p.s.times(), { left: 450, after: 0, blow: 250, pause: 1000 });
    assert.deepEqual(p.kept, { iComboLeft: 450, iComboBlowAfter: 0, iComboBlow: 250, iComboPause: 1000 });
    p.choose("left", 0);
    assert.equal(p.row("").hint, "bez strzałki, cios 0-250 ms");
    p.s.change("left", 999); p.s.change("", 0); p.s.change("something", 1);
    assert.equal(p.s.times().left, 0);
    p.s.change("reset");
    assert.deepEqual([p.kept, p.s.times()], [{}, NORMAL]);
    assert.equal(p.s.title("en"), "The button COMBO");
    assert.equal(p.s.view("de").title, "The button COMBO");
    // written by hand
    assert.deepEqual(page({ iComboLeft: "333", iComboBlow: "0", iComboPause: "x", iComboBlowAfter: "99999" }).s.times(), { left: 325, after: 2000, blow: 25, pause: 0 });
});

/// what is pressed and let go after one tap (or more), [ms, +/-control]
function taps(times, { count = 1, step = 25, ms = 6000 } = {}) {
    const did = [], held = new Set(), hero = { valid: true, dead: false, weaponState: 2 };
    let at = 0;
    const h = createHotkeys({ setting: () => undefined, press: () => true, call() { }, has: () => false, variable: () => null, hero: () => hero, around: () => [], focus: () => null, attack() { }, screen: null,
        language: () => "pl", say() { }, combo: () => times, hold: (c, on) => { if (on === held.has(c)) return; on ? held.add(c) : held.delete(c); did.push([at, (on ? "+" : "-") + c]); } });
    const run = t => { for (let i = 0; i < t; i += step) { at += step; h.tick(step, true); } };
    run(400); at = 0;
    for (let i = 0; i < count; ++i) h.press("combo");
    run(ms);
    assert.equal(held.size, 0);
    return did;
}

test("the arrow and the blow are held as long as the player wants", () => {
    assert.deepEqual(taps({ left: 450, after: 0, blow: 250, pause: 0 }), [[0, "+stepLeft"], [0, "+action"], [250, "-action"], [450, "-stepLeft"]], "together, the blow is let go first");
    assert.deepEqual(taps({ left: 200, after: 500, blow: 100, pause: 0 }), [[0, "+stepLeft"], [200, "-stepLeft"], [500, "+action"], [600, "-action"]], "one after the other");
    assert.deepEqual(taps({ left: 200, after: 200, blow: 100, pause: 0 }).map(d => d[1]), ["+stepLeft", "+action", "-stepLeft", "-action"], "the blow comes before the arrow goes");
    assert.deepEqual(taps({ left: 0, after: 100, blow: 100, pause: 0 }), [[100, "+action"], [200, "-action"]], "without the arrow");
});

test("the pause is before the next one only", () => {
    const one = taps({ left: 300, after: 200, blow: 100, pause: 500 });
    assert.deepEqual(one.map(d => d[0]), [0, 200, 300, 300]);
    assert.deepEqual(taps({ left: 300, after: 200, blow: 100, pause: 500 }, { count: 3 }).map(d => d[0]), [0, 200, 300, 300, 800, 1000, 1100, 1100]);
});

test("a slow frame leaves nothing out, a short time lasts two frames", () => {
    const names = ["+stepLeft", "+action", "-stepLeft", "-action"];
    assert.deepEqual(taps({ left: 300, after: 200, blow: 100, pause: 0 }, { step: 700, ms: 9000 }).map(d => d[1]), names);
    assert.deepEqual(taps({ left: 300, after: 0, blow: 25, pause: 0 }), [[0, "+stepLeft"], [0, "+action"], [50, "-action"], [325, "-stepLeft"]]);
});

test("it is one of the categories of the settings of New Balance", () => {
    const p = page(), g = createGameSettings({ plugin: "UNION_ABI.DLL", text: () => null, value: () => null, set() { }, restart() { }, keep: { get: () => ({}), set() { } }, own: [{ id: "combo", after: "2", ...p.s }] });
    const rows = g.view("pl").rows.map(r => r.id);
    assert.equal(rows.indexOf("open combo"), rows.indexOf("open 2") + 1);
    g.change("open combo");
    const v = g.view("pl");
    assert.deepEqual([v.title, v.back, v.rows.length], ["Przycisk COMBO", true, 6]);
    g.change("left", 0);
    assert.equal(p.s.times().left, 0);
});
