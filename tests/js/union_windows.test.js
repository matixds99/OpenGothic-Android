// The windows of the plugins that a key opens and a finger uses (mods/union/lib/windows.js), the menus of a new game (hooks.js) and the
// settings that the menu of the game changes too (options.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createWindows } = require("../../mods/union/lib/windows.js");
const { createHooks } = require("../../mods/union/lib/hooks.js");
const { createOptions } = require("../../mods/union/lib/options.js");
const SITES = require("../../mods/union/lib/sites.js");
const tables = require("../../mods/union/lib/tables.js");

/// a window with 5 pages and a text of 6000, as the plugin does it: the arrows, Shift is three times as fast
function plugin({ opens = true, keys = {}, has = true, phone = false } = {}) {
    const box = { back: "ASTMENU.TGA", x: 2000, y: 0, width: 4000, height: 8000 }, log = [];
    const p = { open: false, page: 0, at: 0, pressed: [], log, frames: 0 };
    let down = [];
    p.w = createWindows({
        setting: k => keys[k], press: k => { down = k; p.pressed.push(k); }, has: () => has, phone, log: t => log.push(t),
        drawn: () => p.open ? [{ back: "BLACK.TGA", x: 0, y: 0, width: 8192, height: 8192 }, box, { ...box, back: `ASTBACKINFO${p.page}.TGA` }] : []
    });
    p.frame = (n = 1) => {
        for (let i = 0; i < n; ++i) {
            down = [];
            p.w.before();
            ++p.frames;
            const is = k => down.includes(k), step = is(0x2A) ? 60 : 20;
            if (!p.open && opens && down.length > 0) p.open = true;
            else if (is(0xCD)) { p.page = (p.page + 1) % 5; p.at = 0; } else if (is(0xCB)) { p.page = (p.page + 4) % 5; p.at = 0; }
            else if (is(0xD0)) p.at = Math.min(6000, p.at + step); else if (is(0xC8)) p.at = Math.max(0, p.at - step);
            p.w.after(p.open ? [{ text: "39", y: 100 }, { text: "0", y: 3000 - p.at }, { text: "0", y: 3400 - p.at }, { text: "Zdrowie", y: 3000 - p.at }, { text: "Mana", y: 3400 - p.at }, { image: "X", y: 5 }] : []);
        }
        return p;
    };
    let now = 1000;
    p.finger = (points, ms = 100) => { points.forEach(([x, y], i) => p.w.touch({ x, y, phase: i === 0 ? "down" : "move" }, now += ms)); const [x, y] = points[points.length - 1]; p.w.touch({ x, y, phase: "up" }, now += 100); return p; };
    return p;
}

test("the button of the game opens the window of the plugin, with the key of the player", () => {
    const p = plugin();
    assert.equal(p.w.opens("MENU_LOG"), false);
    assert.equal(p.w.opens("menu_status"), true);
    p.frame();
    assert.deepEqual(p.pressed, [[0x30]]);
    assert.ok(p.w.isOpen());
    assert.equal(p.w.opens("MENU_STATUS"), false, "it is open already");
    p.open = false; p.frame();
    assert.ok(!p.w.isOpen());

    const own = plugin({ keys: { KEY_MAINSTATS: "LSHIFT + K" } });
    own.w.opens("MENU_STATUS"); own.frame();
    assert.deepEqual(own.pressed, [[0x2A, 0x25]]);
    const phone = plugin({ phone: true });
    phone.w.opens("MENU_STATUS"); phone.frame();
    assert.notEqual(phone.pressed[0][0], 0x30, "the letters of the buttons on the screen are other keys on a phone");
    assert.equal(plugin({ has: false }).w.opens("MENU_STATUS"), false, "another mod: the menu of the game");
    assert.equal(plugin({ keys: { KEY_MAINSTATS: "DISABLED" } }).w.opens("MENU_STATUS"), false);
});

test("a plugin that does not open its window: the next time the menu of the game comes", () => {
    const p = plugin({ opens: false });
    assert.equal(p.w.opens("MENU_STATUS"), true);
    p.frame(60);
    assert.ok(!p.w.isOpen());
    assert.equal(p.w.opens("MENU_STATUS"), false);
    assert.equal(p.w.opens("MENU_STATUS"), true, "then the plugin is asked again");
});

test("a tap on a tab and a swipe to the side change the page", () => {
    const p = plugin(), tab = i => [[2000 + 4000 * (0.162 + 0.167 * i), 1500]];
    p.w.opens("MENU_STATUS"); p.frame();
    p.finger(tab(3)).frame(6); assert.equal(p.page, 3);
    p.finger(tab(3)).frame(6); assert.equal(p.page, 3);
    p.finger(tab(1)).frame(6); assert.equal(p.page, 1);
    p.finger([[5000, 4000], [4000, 4100]]).frame(6); assert.equal(p.page, 2, "the next one comes from the right");
    p.finger([[4000, 4000], [5000, 4100]]).frame(6); assert.equal(p.page, 1);
    p.finger([[4000, 4000], [4400, 4000]]).frame(6); assert.equal(p.page, 1, "too short");
    p.finger([[4000, 5000]]).frame(6); assert.equal(p.page, 1, "a tap on the text");
    p.finger([[500, 1500]]).frame(6); assert.equal(p.page, 1, "beside the window");
});

test("the text goes with the finger, a sixth of its way, and stops at its ends", () => {
    const p = plugin(), near = (a, b) => assert.ok(Math.abs(a - b) <= 80, `${a} is not about ${b}`);
    p.w.opens("MENU_STATUS"); p.frame();
    p.finger([[4000, 6000], [4000, 5400], [4000, 4800]], 1000).frame(60); near(p.at, 200);
    p.finger([[4000, 4000], [4000, 4600]], 1000).frame(60); near(p.at, 100);
    assert.equal(p.page, 0);
    // a quick finger: it goes on, and a finger that comes down stops it
    const at = p.at; p.finger([[4000, 6000], [4000, 5000]], 50).frame(5);
    p.w.touch({ x: 4000, y: 5000, phase: "down" }); const stop = p.at; p.frame(20);
    assert.ok(p.at === stop && stop > at);
    p.finger([[4000, 1000], [4000, 8000]], 1000).frame(300); assert.equal(p.at, 0);
    const pressed = p.pressed.length; p.frame(50);
    assert.equal(p.pressed.length, pressed, "no key is held at the end");
});

/// the hooks with a game: `call(address, self, ...args)` is a hook of a plugin
function hooksOf(gothic, call, objects = {}) {
    const text = new Map(), words = new Map(), log = [];
    const union = { version: 6, isPatched: () => true, alloc: () => 0x5000, free() { }, u32: (a, v) => v === undefined ? words.get(a) || 0 : void words.set(a, v), i32: () => 0, str: () => "", ints: () => [], define() { }, call };
    const h = createHooks({ union, gothic, objects: { engineObject: () => 0x1000, gamePtr: () => 0x2000, collectOf() { }, paint: () => 0, ...objects }, views: { hasWindow: () => false },
        makeText: (at, t) => text.set(at, t), setText: (at, t) => text.set(at, t), answers: new Map(), watch: () => true, wrap: () => true, guarded: (place, value, fn) => fn(), log: t => log.push(t), withKey: (k, fn) => fn() });
    h.define(); h.refresh();
    return { h, text, words, log };
}

for (const gothic of ["G2", "G1"]) test(`a menu opens: the hooks of zCMenu::HandleEvent find it by its name, ${gothic}`, () => {
    const seen = [], [address] = SITES[gothic].functions["zCMenu::HandleEvent"], layout = SITES[gothic].objects.zCMenu;
    const g = hooksOf(gothic, (a, self, key) => { seen.push([a, self, key, g.h.activeMenu(), g.text.get(g.h.activeMenu() + layout.name)]); return 0; });
    assert.equal(g.h.activeMenu(), 0);
    assert.equal(g.h.menu("menu_options_nightmare"), true);
    assert.deepEqual(seen, [[address, 0x5000, 0, 0x5000, "MENU_OPTIONS_NIGHTMARE"]]);
    assert.equal(g.words.get(0x5000), layout.vtable);
    assert.equal(g.h.activeMenu(), 0, "only while the hooks run");
    assert.equal(tables[gothic].functions["zCMenu::GetActive"].length, 1);
    assert.ok(g.log.some(t => /zCMenu::HandleEvent runs when the game opens a menu/.test(t)));
});

test("a key before there is a hero is not for the hooks", () => {
    let hero = false, calls = 0;
    const g = hooksOf("G2", () => { ++calls; return 0; }, { hasHero: () => hero });
    g.h.key(0x30); assert.equal(calls, 0);
    hero = true; g.h.key(0x30); assert.equal(calls, 2);
});

test("the settings: what the player chooses in the menu of the game comes after what a plugin has written", () => {
    const file = {}, chosen = { "AST.bTraps": "1" }, fns = new Map(), texts = { 1: "AST", 2: "bMainDiff", 3: "bTraps", 4: "VIDEO", 5: "zVidResFullscreenY", 6: "bLocal" };
    const id = (s, k) => `${s}.${k}`;
    const union = { setting: (s, k) => file[id(s, k)] ?? null, keepSettings: l => { for (const [s, k, v] of l) file[id(s, k)] = v; }, str: a => texts[a], define: (a, how, fn) => fns.set(a, fn) };
    const f = n => ({ bool: n, int: n + 1, dword: n + 2, float: n + 3, text: n + 4 });
    const store = { has: k => k in chosen, get: k => chosen[k], set: (k, v) => { chosen[k] = v; }, seen() { } };
    const o = createOptions({ union, option: { read: f(100), readNamed: f(110), write: f(120), writeNamed: f(130), exists: [], getDir: 140, rootDir: 9 }, text: a => texts[a], makeText() { }, store, size: () => ({ width: 2400, height: 1080 }) });
    o.define();
    const read = (s, k, normal = 0) => fns.get(101)(0, s, k, normal), write = (s, k, v, temporary = 0) => fns.get(121)(0, s, k, v, temporary);
    write(1, 2, 1);
    assert.equal(read(1, 2), 1);
    o.flush();
    assert.equal(file["AST.bMainDiff"], "1", "the menu shows it at once");
    file["AST.bMainDiff"] = "0";
    assert.equal(read(1, 2), 0, "the player has turned it off in the menu");
    // the same for a choice in the tab Union
    assert.equal(read(1, 3), 1); o.flush();
    assert.equal(file["AST.bTraps"], "1");
    file["AST.bTraps"] = "0";
    assert.equal(read(1, 3), 0);
    assert.equal(chosen["AST.bTraps"], "0");
    chosen["AST.bTraps"] = "1"; o.changed("AST.bTraps");
    assert.equal(read(1, 3), 1, "the tab again"); o.flush();
    assert.equal(file["AST.bTraps"], "1");
    // a value for this session only is not in the file
    write(1, 6, 5, 1); o.flush();
    assert.deepEqual([read(1, 6), "AST.bLocal" in file], [5, false]);
    // the screen is what it is
    file["VIDEO.zVidResFullscreenY"] = "600";
    assert.equal(read(4, 5, 1), 1080);
});

test("a new game: the start of a plugin does not take back what the player has chosen in the menu", () => {
    const file = { "AST.bOptionSNC": "3", "AST.bOptionLP": "10", "VIDEO.zVidResFullscreenY": "600" }, chosen = { "AST.bOptionLP": "15" }, fns = new Map(), said = [];
    const texts = { 1: "AST", 2: "bOptionSNC", 3: "bOptionLP", 4: "bOptionHealth", 5: "bLocal" }, id = (s, k) => `${s}.${k}`, f = n => ({ bool: n, int: n + 1, dword: n + 2, float: n + 3, text: n + 4 });
    const union = { setting: (s, k) => file[id(s, k)] ?? null, keepSettings: l => { for (const [s, k, v] of l) file[id(s, k)] = v; }, str: a => texts[a], define: (a, how, fn) => fns.set(a, fn) };
    const store = { has: k => k in chosen, get: k => chosen[k], set: (k, v) => { chosen[k] = v; }, seen() { } };
    const o = createOptions({ union, option: { read: f(100), readNamed: f(110), write: f(120), writeNamed: f(130), exists: [], getDir: 140, rootDir: 9 }, text: a => texts[a], makeText() { }, store, size: () => ({ width: 2400, height: 1080 }), log: t => said.push(t) });
    o.define();
    const read = (k, normal = 0) => fns.get(101)(0, 1, k, normal), write = (k, v, temporary = 0) => fns.get(121)(0, 1, k, v, temporary);
    o.changed("AST.bOptionLP");             // in the tab Union, not in the file yet
    o.starting(() => { write(2, 0); write(3, 10); write(4, 3); write(5, 7, 1); });
    o.flush();
    assert.deepEqual([read(2), read(3), read(4), read(5)], [3, 15, 3, 7], "what was not in the file is written");
    assert.deepEqual([file["AST.bOptionSNC"], file["AST.bOptionHealth"]], ["3", "3"]);
    assert.ok(said.some(t => t.includes("bOptionSNC=3")), said.join());
    // later the plugin writes as always
    write(2, 1); assert.equal(read(2), 1); o.flush();
    assert.equal(file["AST.bOptionSNC"], "1");
    // an error of the plugin ends it too
    assert.throws(() => o.starting(() => { throw new Error("x"); }));
    write(2, 0); assert.equal(read(2), 0);
});

test("a choice of the tab Union that is in the file already: the menu may change it", () => {
    const file = { "AST.bOptionSNC": "1" }, chosen = { "AST.bOptionSNC": "1" }, fns = new Map(), texts = { 1: "AST", 2: "bOptionSNC" }, f = n => ({ bool: n, int: n + 1, dword: n + 2, float: n + 3, text: n + 4 });
    const union = { setting: (s, k) => file[`${s}.${k}`] ?? null, keepSettings: l => { for (const [s, k, v] of l) file[`${s}.${k}`] = v; }, str: a => texts[a], define: (a, how, fn) => fns.set(a, fn) };
    const store = { has: k => k in chosen, get: k => chosen[k], set: (k, v) => { chosen[k] = v; }, seen() { } };
    const o = createOptions({ union, option: { read: f(100), readNamed: f(110), write: f(120), writeNamed: f(130), exists: [], getDir: 140, rootDir: 9 }, text: a => texts[a], makeText() { }, store, size: () => ({ width: 2400, height: 1080 }) });
    o.define();
    const read = () => fns.get(101)(0, 1, 2, 0);
    assert.equal(read(), 1); o.flush();
    file["AST.bOptionSNC"] = "3";
    assert.equal(read(), 3);
    assert.equal(chosen["AST.bOptionSNC"], "3");
});

test("the log tells once what is on a page", () => {
    const said = [], w = createWindows({ setting: () => "B", press() { }, has: () => true, log: t => said.push(t),
        drawn: () => [{ back: "ASTMENU.TGA", x: 2000, y: 200, width: 4000, height: 7000 }, { back: "ASTBACKINFO0.TGA", x: 2000, y: 200, width: 4000, height: 7000 }] });
    for (let i = 0; i < 60; ++i) w.after([{ text: "Poziom", x: 3000, y: 3000, color: 0xFFFFFFFF }, { text: " ", x: 3000, y: 3300, color: 0 }, { text: "FPS", x: 1, y: 1, color: 0 }]);
    const pages = said.filter(t => t.includes("texts"));
    assert.equal(pages.length, 1);
    assert.ok(pages[0].includes('page 0: 2 texts, "Poziom" ffffffff at 3000,3000'), pages[0]);
});

test("the picture of the loading: the plugin gives one with a number, else the one picture of the world instead of the empty LOADING.TGA", () => {
    const of = (given, e) => {
        const words = new Map(), made = createHooks({
            union: { version: 6, isPatched: () => true, alloc: () => 0x5000, free() { }, u32: (a, v) => v === undefined ? words.get(a) || 0 : words.set(a, v), i32: () => 0, str: () => "", ints: () => [], define() { },
                call(at, game) { words.set(game + SITES.G2.fields.oCGame_load_screen, 0x7000); } },
            gothic: "G2", objects: { engineObject: () => 0x1000, gamePtr: () => 0x2000, collectOf() { }, paint: () => 0 }, views: { hasWindow: () => false, backOf: () => given || String(e.picture).toUpperCase(), make: () => 0x7000 },
            makeText() { }, answers: new Map(), watch: () => true, wrap: () => true, guarded: (place, value, fn) => fn(), log() { }
        });
        if (given !== null) { made.define(); made.refresh(); }
        made.loading(e);
        return e.picture;
    };
    assert.equal(of("LOADING_OLDWORLD_03.TGA", { world: "OLDWORLD.ZEN", picture: "LOADING.TGA" }), "LOADING_OLDWORLD_03.TGA");
    assert.equal(of("", { world: "ORCCITY.ZEN", picture: "LOADING.TGA" }), "LOADING_ORCCITY.TGA");
    assert.equal(of("", { world: "ORCCITY.ZEN", picture: "LOADING_OWN.TGA" }), "LOADING_OWN.TGA", "the scripts have another one");
    assert.equal(of("", { world: "", picture: "LOADING.TGA" }), "LOADING.TGA");
    assert.equal(of(null, { world: "ORCCITY.ZEN", picture: "LOADING.TGA" }), "LOADING.TGA", "no plugin for it: the game as it is");
});
