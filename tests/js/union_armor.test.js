// The armor of the hero after Mdl_SetVisualBody with NO_ARMOR (mods/union/lib/armor.js), and the settings that a touch screen needs
// (mods/union/lib/options.js).
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createArmor } = require("../../mods/union/lib/armor.js");
const { createOptions } = require("../../mods/union/lib/options.js");

const hero = armor => ({ armor, bag: ["OLD", "HER"], useItem(n) { if (!this.bag.includes(n)) return false; this.armor = n; return true; } });

test("armor: a plugin puts on another armor and changes the head in the same frame", () => {
    const h = hero(""), a = createArmor();
    a.nextFrame();                          // the old one was taken off in the frame before
    a.seen(h);                              // oCNpc::EquipArmor
    h.armor = "HER"; a.seen(h);             // the game has put it on
    a.seen(h);                              // Mdl_SetVisualBody: oCNpc::UnequipItem
    h.armor = ""; a.seen(h);                // oCNpc::RemoveItemEffects inside it: the place is empty
    assert.equal(a.back(h, ""), "HER");
    assert.equal(h.armor, "HER");
});

test("armor: without a hook the one of the start of the frame, nothing for a hero without an armor", () => {
    const a = createArmor(), h = hero("");
    assert.equal(a.back(h, "OLD"), "OLD");
    h.armor = "";
    assert.equal(a.back(h, ""), "");
    h.armor = "HER"; a.seen(h);
    assert.equal(a.back(h, ""), "", "he wears one: nothing to do");
    a.nextFrame(); h.armor = "";
    assert.equal(a.back(h, ""), "", "taken off in an earlier frame: it stays off");
});

function options(touch, file, chosen = {}) {
    const kept = [], reads = {}, strings = ["", "AST", "bToggleCraftMouse", "bOther"];
    const f = { bool: "bool", int: "int", dword: "dword", float: "float", text: "text" }, named = { bool: "nb", int: "ni", dword: "nd", float: "nf", text: "nt" };
    const union = { setting: (s, k) => file[`${s}.${k}`] ?? null, str: i => strings[i], define: (at, how, fn) => { reads[at] = fn; }, keepSettings: v => kept.push(...v), alloc: () => 1, u32: () => 0 };
    const o = createOptions({ union, touch, text: i => strings[i], makeText() {}, option: { read: f, readNamed: named, write: { bool: 1, int: 2, dword: 3, float: 4, text: 5 }, writeNamed: { bool: 6, int: 7, dword: 8, float: 9, text: 10 }, exists: [], getDir: 11 },
        store: { has: id => id in chosen, get: id => chosen[id], set() {}, seen() {} } });
    o.define();
    return { read: key => reads.int(0, 1, key, 1), keep: () => { o.keep(1e6); return kept; } };
}

test("options: the cursor of a window that takes only clicks is on for a touch screen, the choice of the player comes first", () => {
    const file = { "AST.bToggleCraftMouse": "0", "AST.bOther": "0" };
    assert.equal(options(false, file).read(2), 0, "a mouse: the file");
    const phone = options(true, file);
    assert.equal(phone.read(2), 1);
    assert.equal(phone.read(3), 0, "the others are of the file");
    assert.deepEqual(phone.keep(), [["AST", "bToggleCraftMouse", "1"]], "the menu of the game shows the same");
    assert.equal(options(true, file, { "AST.bToggleCraftMouse": 0 }).read(2), 0);
});
