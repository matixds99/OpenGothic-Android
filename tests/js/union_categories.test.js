// The categories of the options that are hidden on a phone (mods/union/lib/categories.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createCategories } = require("../../mods/union/lib/categories.js");

const list = () => ({ categories: [["MENU_OPT_CONTROLS_NEWOPTIONS", "Ustawienia gry"], ["MENU_OPT_GAME", "Ustawienia gry i sterowania"], ["MENU_OPT_AUDIO", "Dźwięk"],
    ["menu_opt_controls", "Sterowanie podstawowe"], ["MENU_OPT_CONTROLS_EXTKEYS", "Sterowanie dodatkowe"]].map(([name, label]) => ({ name, label, hidden: false })) });
const hidden = e => e.categories.filter(c => c.hidden).map(c => c.label);

test("categories: the two pages of the keys are hidden on a phone only", () => {
    const log = [], c = createCategories({ phone: true, log: t => log.push(t) });
    for (let i = 0; i < 2; ++i) { const e = list(); c.choose(e); assert.deepEqual(hidden(e), ["Sterowanie podstawowe", "Sterowanie dodatkowe"]); }
    assert.equal(log.length, 1, "said once");
    assert.match(log[0], /Dźwięk MENU_OPT_AUDIO, .*Sterowanie dodatkowe MENU_OPT_CONTROLS_EXTKEYS \(hidden/);
    const e = list();
    createCategories({ phone: false }).choose(e);
    assert.deepEqual(hidden(e), []);
});

test("categories: the bridge of the game and the module", () => {
    const read = f => fs.readFileSync(path.join(__dirname, "..", "..", f), "utf8");
    assert.match(read("common/scripting/game/game_union.cpp"), /filter\("menu:categories"/);
    assert.match(read("common/ui/gamemenu_options.cpp"), /menuCategories\(list\)/);
    assert.match(read("mods/union/index.js"), /events\.on\("menu:categories", e => \{ if \(runtime !== null\) categories\.choose\(e\); \}\)/);
});
