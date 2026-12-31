// The language of the pages of the mod in the options (mods/union/lib/language.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createLanguage } = require("../../mods/union/lib/language.js");

const open = (...labels) => ({ categories: labels.map(label => ({ name: "MENU_OPT_X", label, hidden: false })) });

test("the options of the Chronicles of Myrtana are Polish though the game says en", () => {
    const log = [], l = createLanguage({ log: t => log.push(t) });
    assert.equal(l.of("en"), "en", "nothing is known yet");
    for (let i = 0; i < 2; ++i) l.hear(open("Gra", "Grafika", "Obraz", "Dźwięk", "Zaawansowane", "Mysz", "Klawiatura"));
    assert.equal(l.of("en"), "pl");
    assert.equal(l.of("pl"), "pl");
    assert.equal(l.of("de"), "de", "a language that the player has set stays");
    assert.equal(log.length, 1, "said once");
});

test("other languages stay as the game says", () => {
    for (const labels of [["Game settings", "Graphics", "Audio", "Controls"], ["Spiel", "Grafik", "Sound", "Tastatur"], ["Hra", "Grafika", "Obraz", "Zvuk", "Klávesnice"], ["Игра", "Графика", "Звук"], []]) {
        const l = createLanguage();
        l.hear(open(...labels));
        assert.equal(l.of("en"), "en", labels.join());
    }
});

test("every page of the mod is asked in this language", () => {
    const text = fs.readFileSync(path.join(__dirname, "..", "..", "mods/union/index.js"), "utf8");
    assert.match(text, /events\.on\("menu:categories", e => spoken\.hear\(e\)\)/);
    assert.deepEqual(text.match(/menu\.page\([^)]*/g), ["menu.page(id, title, { ...def, view: l => def.view(spoken.of(l"], "one call for all of them");
});

test("the game looks for Polish words in every menu that opens, the main menu has them", () => {
    const text = fs.readFileSync(path.join(__dirname, "..", "..", "common/ui/gamemenu.cpp"), "utf8");
    const init = text.indexOf("  initItems();\n  initLogSections();\n#ifdef OPENGOTHIC_TOUCH_UI"), scan = text.indexOf("  scanPolish();", init), saves = text.indexOf("saves.reset(new SaveScreen", init);
    assert.ok(init > 0 && init < scan && scan < saves);
});
