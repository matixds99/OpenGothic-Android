// The settings that a plugin draws itself over an empty page of the options (mods/union/lib/gamesettings.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createGameSettings } = require("../../mods/union/lib/gamesettings.js");

function make(scripts, kept = {}, own, switches, buttons) {
    const values = new Map(), state = { kept, restarted: 0, values };
    state.page = createGameSettings({
        plugin: "UNION_ABI.DLL", text: name => scripts[name] || null, value: (s, k) => values.has(`${s}.${k}`) ? values.get(`${s}.${k}`) : null,
        set: (s, k, v) => values.set(`${s}.${k}`, v), restart: () => ++state.restarted, own, switches, buttons, keep: { get: () => state.kept, set: t => { state.kept = t; } }
    });
    return state;
}

const SCRIPTS = {
    RX_MENU_SETTINGS_TITLE: "Ustawienia", RX_MENU_TOGGLE_ON: "wł.", RX_MENU_TOGGLE_OFF: "wył.", RX_MENU_CAT_0: "Interfejs", RX_MENU_CAT_4: "Gniew Beliara",
    RX_MENU_TITLE_STR_SHOW_BUFFS: "Lista efektów", RX_MENU_DESC_STR_SHOW_BUFFS: "Lista działających efektów", RX_MENU_TITLE_STR_SHOW_SKIP_LOGO: "Pomiń logo",
    RX_MENU_TITLE_STR_BR_VISUAL_SHOW: "Pasek", RX_MENU_STR_DETAILS_BR_POS: "nie|z lewej|z prawej"
};

test("game settings: the names come from the scripts, the values are the ones of the plugin", () => {
    const s = make(SCRIPTS), top = s.page.view("pl");
    assert.equal(s.page.page, "MENU_OPT_CONTROLS_NEWOPTIONS");
    assert.equal(top.title, "Ustawienia");
    assert.deepEqual(top.rows.map(r => [r.id, r.type, r.label]), [["open 0", "button", "Interfejs"], ["open 4", "button", "Gniew Beliara"]], "only what this version of the scripts has");

    s.page.change("open 0");
    let page = s.page.view("pl");
    assert.equal(page.back, true);
    assert.deepEqual(page.rows.map(r => [r.label, r.value]), [["Lista efektów", true], ["Pomiń logo", false]], "what the plugin takes when nothing is set");
    assert.deepEqual(page.rows[0].items, ["wył.", "wł."]);

    s.values.set("AST.bSkipLogo", "1");             // a text of Gothic.ini
    assert.equal(s.page.view("pl").rows[1].value, true);
    s.page.change("set AST.bShowBuffInfo", false);
    assert.equal(s.values.get("AST.bShowBuffInfo"), 0);
    page = s.page.view("pl");
    assert.equal(page.rows[0].id, "restart");
    s.page.change("restart");
    assert.equal(s.restarted, 1);

    s.page.change("back");
    s.page.change("open 4");
    const choice = s.page.view("pl").rows[0];
    assert.deepEqual([choice.type, choice.value, choice.items], ["choice", 1, ["nie", "z lewej", "z prawej"]]);
});

test("game settings: before a game is loaded there are the names of the last time, or the ones of the plugin", () => {
    const first = make({}), rows = first.page.view("pl").rows;
    assert.equal(rows[0].type, "text");
    first.page.change("open 0");
    assert.ok(first.page.view("pl").rows.some(r => r.label === "Show buffs" && r.value === true));

    const seen = make(SCRIPTS);
    seen.page.learn();
    assert.equal(make({}, seen.kept).page.view("pl").rows[0].label, "Interfejs");
});

test("game settings: a plugin without an own window has no page", () => {
    assert.equal(createGameSettings({ plugin: "OTHER.DLL", text: () => null, value: () => null, set() { }, restart() { }, keep: { get: () => ({}), set() { } } }), null);
});

test("game settings: a page of the mod stands among the categories", () => {
    const got = [], own = [{ id: "size", after: "1", title: l => l === "pl" ? "Rozmiar" : "Size", view: () => ({ title: "Rozmiar", rows: [{ id: "columns", type: "choice", value: 0, items: ["3", "4"] }] }), change: (id, v) => got.push([id, v]) }];
    const all = { ...SCRIPTS, RX_MENU_CAT_1: "Ekwipunek", RX_MENU_TITLE_STR_INV_ITEM_NEW: "Nowe rzeczy" };
    const s = make(all, {}, own);
    assert.deepEqual(s.page.view("pl").rows.map(r => r.label), ["Interfejs", "Ekwipunek", "Rozmiar", "Gniew Beliara"]);
    assert.deepEqual(make(SCRIPTS, {}, own).page.view("en").rows.map(r => r.label), ["Interfejs", "Gniew Beliara", "Size"], "at the end without that category");
    s.page.change("open size");
    assert.deepEqual([s.page.view("pl").title, s.page.view("pl").back], ["Rozmiar", true]);
    s.page.change("columns", 1);
    assert.deepEqual(got, [["columns", 1]]);
    s.page.change("back");
    assert.deepEqual(s.page.view("pl").rows.map(r => r.id), ["open 0", "open 1", "open size", "open 4"], "used at once, nothing to restart");
});

test("game settings: a switch of the mod is the first row of its category and is used at once", () => {
    let on = true;
    const s = make({}, {}, undefined, [{ in: "2", id: "combo button", label: l => [l === "pl" ? "Przycisk" : "Button", "hint"], value: () => on, set: v => { on = v; } }]);
    s.page.change("open 1");
    assert.ok(!s.page.view("pl").rows.some(r => r.id === "own combo button"));
    s.page.change("back"); s.page.change("open 2");
    const rows = s.page.view("pl").rows;
    assert.deepEqual([rows[0].id, rows[0].type, rows[0].label, rows[0].value, rows[0].items.length], ["own combo button", "switch", "Przycisk", true, 2]);
    assert.ok(rows.length > 5, "the ones of the plugin are under it");
    s.page.change("own combo button", false);
    assert.equal(on, false);
    assert.deepEqual([s.page.view("en").rows[0].id, s.page.view("en").rows[0].value, s.page.view("en").rows[0].label], ["own combo button", false, "Button"], "no restart is asked for");
    s.page.change("own something", true);
    assert.equal(s.values.size, 0);
});

test("a button of the mod is the first row of its category and does something at once", () => {
    let pressed = 0;
    const s = make(SCRIPTS, {}, [], [], [{ in: "0", id: "bars", label: l => l === "pl" ? ["Paski", "opis"] : ["Bars", "text"], press: () => ++pressed }]);
    s.page.change("open 0");
    assert.deepEqual(s.page.view("pl").rows[0], { id: "press bars", type: "button", label: "Paski", hint: "opis" });
    s.page.change("press bars"); s.page.change("press nothing");
    assert.equal(pressed, 1);
    assert.ok(!s.page.view("pl").rows.some(r => r.id === "restart"), "the plugins do not start again for it");
    s.page.change("back"); s.page.change("open 4");
    assert.ok(!s.page.view("pl").rows.some(r => r.id === "press bars"));
});
