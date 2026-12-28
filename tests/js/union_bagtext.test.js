// The search, the comparison, the history and the name at the slot in the inventory (mods/union/lib/inventory.js, lib/itemtext.js).
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const lib = name => require(path.join(__dirname, "..", "..", "mods", "union", "lib", name));
const { createInventory } = lib("inventory.js");
const { createTools } = lib("tools.js");
const { compare, plain } = lib("itemtext.js");

const W = 1280, H = 720, X = 8192 / W, Y = 8192 / H;
const screen = { size: () => ({ width: W, height: H, gap: null }), textSize: (t, font, k = 1) => ({ width: Math.floor(8 * k) * t.length * X, height: Math.floor(16 * k) * Y }) };
const rect = (x, y, w, h) => ({ x: x * X, y: y * Y, width: w * X, height: h * Y });
const px = i => [Math.floor(i.x / X), Math.floor(i.y / Y)];

function bag(settings = {}, old = false) {
    const said = [], on = {}, saved = {}, inventory = { configure: () => said.push("configure"), list() { }, marks() { }, button: (id, v) => { on[id] = v; }, message: t => said.push(`message ${t}`), refresh() { } };
    if (old) Object.assign(inventory, { search: () => said.push("search"), panel: p => said.push(p === null ? "no panel" : "panel") });
    else Object.assign(inventory, { typing: v => said.push(`typing ${v}`), find: v => said.push(`find ${v}`) });
    const bags = createInventory({ gothic: "G2", phone: true, language: () => "pl", seen() { }, value: (s, k) => k in settings ? settings[k] : null, game: { inventory, screen, savegame: { get: (k, d) => k in saved ? saved[k] : d, set: (k, v) => { saved[k] = v; } } }, keep: { get: (k, d) => d, set() { } } });
    said.length = 0;
    return { bags, said, on, saved, take: () => said.splice(0) };
}
const press = (s, ...keys) => { for (const k of keys) s.bags.key(k.length > 1 && /^[A-Z]/.test(k) ? { key: k, text: "" } : { key: "", text: k }); };
const finds = (s, name) => { const e = { instance: "X", name, found: true }; s.bags.find(e); return e.found; };

test("the player types a part of a name", () => {
    const s = bag();
    s.bags.button({ button: "search", instance: "" });
    assert.deepEqual([s.take(), s.on.search, finds(s, "Miecz")], [["typing true", "message Wpisz nazwę"], true, true]);
    press(s, "ż", "O", "Back", "o");
    assert.deepEqual(s.take(), ["find true", "message ż_", "find true", "message żO_", "find true", "message ż_", "find true", "message żo_"]);
    assert.deepEqual([finds(s, "Żółta kulka"), finds(s, "Zołnierz"), finds(s, "Miecz")], [true, true, false]);
    press(s, "Return");
    assert.deepEqual([s.take(), s.on.search], [["typing false", "message żo"], true]);          // what was found stays
    press(s, "x");
    assert.deepEqual(s.take(), []);
    s.bags.button({ button: "search", instance: "" });
    assert.deepEqual([s.take(), s.on.search], [["find false", "message "], false]);
});

test("Escape, another category and a closed bag are the end of the search", () => {
    for (const end of [s => press(s, "Escape"), s => s.bags.tab({ category: "FOOD", allowed: true }), s => s.bags.closed(), s => s.bags.newGame()]) {
        const s = bag();
        s.bags.button({ button: "search", instance: "" });
        press(s, "a");
        s.take(); end(s);
        assert.deepEqual([s.take().slice(0, 3), s.on.search], [["typing false", "find false", "message "], false]);
        s.bags.closed();
        assert.deepEqual(s.take(), []);
    }
});

test("a name is not longer than 32 letters, an empty one finds nothing out", () => {
    const s = bag();
    s.bags.button({ button: "search", instance: "" });
    for (let i = 0; i < 40; ++i) press(s, "ą");
    assert.equal(s.take().pop(), `message ${"ą".repeat(32)}_`);
    for (let i = 0; i < 40; ++i) press(s, "Back");
    assert.deepEqual([s.take().slice(-2), s.on.search], [["find false", "message Wpisz nazwę"], true]);
    assert.equal(plain("ŻÓŁĆ Größe"), "zolc grose");
});

const row = (text, value) => ({ text, value });
const sword = (instance, damage, strength, price) => ({ instance, name: instance.toLowerCase(), category: 2, damage, conditions: [strength, 0, 0], rows: [row("Obrażenia:", damage), row("Siła:", strength), row("", 0), row("", 0), row("", 0), row("Wartość:", price)] });

test("a weapon is compared with the one that is worn", () => {
    const s = bag(), look = (e, melee) => { const o = { own: true, melee, ranged: null, ...e }; s.bags.item(o); return [o.note, ...o.rows.slice(0, 2).map(r => [r.mark, r.color]), o.rows[5].mark]; };
    const worn = sword("ITMW_OLD", 30, 20, 100);
    assert.deepEqual(look(sword("ITMW_NEW", 45, 40, 900), worn), ["Noszona: itmw_old", [" (+15)", 0x73FF73], [" (+20)", 0xFF7359], undefined]);
    assert.deepEqual(look(sword("ITMW_BAD", 25, 10, 9), worn), ["Noszona: itmw_old", [" (-5)", 0xFF7359], [" (-10)", 0x73FF73], undefined]);
    assert.deepEqual(look(sword("ITMW_OLD", 30, 20, 100), worn), [undefined, [undefined, undefined], [undefined, undefined], undefined]);
    assert.equal(look(sword("ITMW_NEW", 45, 40, 900), null)[0], undefined);
    assert.equal(compare({ ...sword("ITFO", 1, 1, 1), category: 32, melee: worn, ranged: null }), null);
    const off = bag({ bNeedShowComparePage: 0 }), e = { ...sword("ITMW_NEW", 45, 40, 900), melee: worn, ranged: null };
    off.bags.item(e);
    assert.equal(e.note, undefined);
});

const ask = (front, more = {}) => ({ front, textScale: 1, name: "Jabłko", info: rect(400, 100, 480, 480), slot: rect(1000, 600, 100, 100), items: [], instead: false, ...more });

test("the history stands in the place of the description", () => {
    const s = bag();
    let e = ask(false); s.bags.paint(e);
    assert.deepEqual([e.items, e.instead], [[], false]);
    s.bags.changed({ items: [{ instance: "ITFO_APPLE", name: "Jabłko", count: 3, gold: false }] });
    s.bags.button({ button: "history", instance: "" });
    e = ask(false); s.bags.paint(e);
    assert.deepEqual([e.instead, e.items[0].fill, e.items.slice(1).map(i => i.text)], [true, true, ["Dodano", "Jabłko x3", "Usunięto / wydano", "Na razie nic"]]);
    // the place has 20 pixels at the sides, the rows are 20 high
    assert.deepEqual(e.items.slice(1).map(px), [[420, 120], [420, 140], [650, 120], [650, 140]]);
    e = ask(false, { info: null }); s.bags.paint(e);
    assert.equal(e.instead, false);
    s.bags.button({ button: "history", instance: "" });
    e = ask(false); s.bags.paint(e);
    assert.equal(e.instead, false);
});

test("the name at the slot", () => {
    const s = bag({ needShowActiveItemTips: 1, activeItemTipsColor: "255,0,1" });
    let e = ask(true); s.bags.paint(e);
    // under the slot there is no place: over it
    assert.deepEqual([e.items.map(px), e.items[1].text, e.items[1].color, e.instead], [[[1022, 576], [1026, 580]], "Jabłko", 0xFFFF0001, false]);
    e = ask(true, { slot: null }); s.bags.paint(e);
    assert.deepEqual(e.items, []);
    e = ask(true); bag().bags.paint(e);
    assert.deepEqual(e.items, []);
});

test("an older program searches and draws the history itself", () => {
    const s = bag({}, true);
    s.bags.button({ button: "search", instance: "" });
    s.bags.button({ button: "history", instance: "" });
    s.bags.tab({ category: "FOOD", allowed: true });
    s.bags.closed();
    s.bags.newGame();
    assert.deepEqual(s.take().slice(0, 2), ["search", "panel"]);
});

test("the ammunition of the worn bow is marked", () => {
    const used = [], hero = { valid: true, dead: true, ammo: null }, settings = {};
    const tools = createTools({ gothic: "G2", language: () => "pl", seen() { }, value: (s, k) => k in settings ? settings[k] : null, game: { player: hero, inventory: { used: l => used.push(l) }, hud: { configure() { } }, npcs: {}, effects: {}, touch: {}, savegame: {}, screen: { size: () => ({ width: W, height: H }), textSize: screen.textSize }, world: { isPaused: () => true, symbol: () => null } } });
    tools.tick(16);
    hero.ammo = { instance: "ITRW_ARROW", count: 3 }; for (let i = 0; i < 20; ++i) tools.tick(16);
    hero.ammo = { instance: "ITRW_BOLT", count: 3 }; tools.tick(200);
    settings.ActivateUsedMunition = 0; tools.tick(200);
    assert.deepEqual(used, [["ITRW_ARROW"], ["ITRW_BOLT"], []]);
});
