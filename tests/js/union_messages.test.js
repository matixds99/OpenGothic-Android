// The messages of the plugins on the screen (mods/union/lib/views.js) and the colors of the engine that they are written with (colors.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { setColors, COLORS } = require("../../mods/union/lib/colors.js");
const { createViews } = require("../../mods/union/lib/views.js");
const engines = require("../../mods/union/lib/engines.js");

const ROOT = path.join(__dirname, "../..");

test("the named colors of the engine are there before a plugin writes with them", () => {
    for (const [gothic, white, red] of [["G2", 0xAB4070, 0xAB39E0], ["G1", 0x8DCDB8, 0x8DC728]]) {
        const memory = new Map([[red, 0xFF123456]]);
        const set = setColors({ gothic, read: at => memory.get(at) || 0, write: (at, v) => memory.set(at, v) });
        assert.equal(memory.get(white), 0xFFFFFFFF, "white, and not a text that nobody sees");
        assert.equal(memory.get(red), 0xFF123456, "a color that a plugin has changed stays");
        assert.equal(set, Object.keys(COLORS).length - 1);
        for (const v of memory.values()) assert.equal(v >>> 24, 0xFF, "none of them is transparent");
    }
    for (const i of [0, 1]) assert.equal(new Set(Object.values(COLORS).map(c => c[i])).size, Object.keys(COLORS).length, "each has a place of its own");
});

for (const gothic of ["G2", "G1"]) test(`Printwin is a message of the game, ${gothic}`, () => {
    const view = engines[gothic].view, answers = new Map(), said = [], texts = new Map([[1, "Brak strzał!"], [2, "  "]]);
    const union = { version: 5, u32: () => 0, i32: () => 0, f32() { }, alloc: () => 0x5000, free() { }, define: (a, how, fn) => answers.set(a, { how, fn }), call: () => 0, allow() { } };
    createViews({ union, view, text: at => texts.get(at), makeText() { }, display: { size: () => ({}), textSize: () => ({}), print: t => said.push(t) }, textures: null }).define();
    const { how, fn } = answers.get(view.functions.printwin);
    assert.equal(how.args, 1);
    fn(0x7000, 1); fn(0x7000, 2);
    assert.deepEqual(said, ["Brak strzał!"]);
});

test("what the plugins draw is seen in a conversation too, the rest of the mod is not", () => {
    const index = fs.readFileSync(path.join(ROOT, "mods/union/index.js"), "utf8");
    assert.match(index, /for \(const i of lastPicture\) i\.talk = true;/);
    assert.match(fs.readFileSync(path.join(ROOT, "common/scripting/game/game_screen.cpp"), "utf8"), /"talk",it\.talk/);
});
