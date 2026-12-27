// The button and the key of Union_QuickLoot (mods/union/lib/addons/quickloot.js): what the game cannot take at once is used as always
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const [QUICKLOOT] = require("../../mods/union/lib/addons/quickloot.js");

function game({ focus, loot, weapon = 0, input = true }) {
    const holds = [], asked = [], player = { valid: true, dead: false, weaponState: weapon };
    const run = QUICKLOOT.create({
        game: { player, focus: { get: () => focus, loot: o => { asked.push(o); return loot; } }, world: { isPaused: () => false }, screen: { textSize: () => ({ width: 100, height: 100 }), size: () => ({}) },
            input: input ? { hold: (name, on) => { holds.push([name, on]); return true; } } : undefined },
        settings: { on: () => true, get: () => "255|255|255|255" }, language: () => "pl", say() { } });
    return { run, holds, asked };
}
const chest = (more = {}) => ({ kind: "mob", name: "Stara skrzynia", container: true, empty: false, locked: false, hasKey: false, lock: 0, key: "", scheme: "CHESTSMALL", ...more });

test("a chest is taken, also one with a function of the scripts", () => {
    const g = game({ focus: chest(), loot: [{ name: "Miecz", count: 1 }, { name: "Strzała", count: 20 }] });
    g.run.tick(200);
    assert.equal(g.run.buttons()[0].text, "ZBIERZ");
    g.run.press("loot");
    assert.equal(g.asked[0].functions, true);
    assert.deepEqual(g.run.tick(100).map(l => l.text), ["+ Miecz x1", "+ Strzała x20"]);
    assert.deepEqual(g.holds, []);
});

test("a chest that the game does not give at once is opened as always, the button is let go", () => {
    const g = game({ focus: chest({ key: "ITKE_X" }), loot: null });
    g.run.press("loot");
    assert.deepEqual(g.holds, [["action", true]]);
    g.run.tick(100);
    assert.equal(g.holds.length, 1);
    g.run.tick(30); g.run.tick(500);
    assert.deepEqual(g.holds, [["action", true], ["action", false]]);
    g.run.press("loot"); g.run.newGame(); g.run.tick(500);
    assert.deepEqual(g.holds.slice(2), [["action", true], ["action", false]], "also when another game begins");
});

test("no blow with a weapon, nothing for a body, nothing without input.hold", () => {
    for (const more of [{ focus: chest(), weapon: 3 }, { focus: { kind: "npc", name: "Wilk", down: true, empty: false } }]) {
        const g = game({ loot: null, ...more });
        g.run.press("loot");
        assert.deepEqual(g.holds, []);
    }
    game({ focus: chest(), loot: null, input: false }).run.press("loot");
    const locked = game({ focus: chest({ locked: true, lock: 4 }), loot: null });
    locked.run.press("loot");
    assert.deepEqual([locked.asked, locked.holds], [[], []], "a locked one is not for it");
});
