// A savegame with plugins that ask first (New Balance): the hook of CGameManager::Write_Savegame, the entry of the menu, the types of the engine
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createHooks } = require("../../mods/union/lib/hooks.js");
const { createOptions } = require("../../mods/union/lib/options.js");
const { plainTypes } = require("../../mods/union/lib/types.js");

/// the hooks of a game whose plugins have changed Write_Savegame and HandleEvent. `hook(original)` is the one of the saving
function game(hook, strict = false) {
    const defined = new Map(), places = new Map(), log = [], told = [], keys = [];
    let held = 0;
    const union = {
        version: 6, isPatched: () => true, alloc: () => 0x5000, free() { }, u32: () => 0, i32: () => 0, str: () => "", ints: () => [],
        define: (a, how, fn) => defined.set(a, fn),
        call(address, self, ...args) {
            if (address === hooks.address("CGameManager::Write_Savegame")) return hook(() => defined.get(address)(self, ...args));
            keys.push([held, ...args]);
            return 1;
        }
    };
    const SITES = require("../../mods/union/lib/sites.js").G2.functions;
    const objects = { engineObject: () => 0x1000, gamePtr: () => 0x2000, collectOf() { }, paint: () => 0 };
    const made = createHooks({
        union, gothic: "G2", objects, views: { hasWindow: () => false }, makeText() { }, answers: new Map(), watch: () => true,
        wrap: (name, fn) => { places.set(name, fn); return true; }, guarded: (place, value, fn) => fn(), log: t => log.push(t), say: t => told.push(t),
        withKey(key, fn) { held = key; try { return fn(); } finally { held = 0; } }, strictSaves: () => strict
    });
    const hooks = { address: name => SITES[name][0] };
    made.define(); made.refresh();
    let saved = 0;
    const save = () => places.get("CGameManager::Write_Savegame")(null, [3], () => { ++saved; return 0; });
    return { save, log, told, keys, saved: () => saved };
}

test("the hook lets the game save", () => {
    const g = game(original => { original(); return 0; });
    g.save();
    assert.equal(g.saved(), 1);
    assert.deepEqual(g.keys[0], [1, 1], "the plugins have got the Escape of the menu before");
    assert.deepEqual(g.log.filter(t => t.includes("save")), []);
});

test("the hook refuses: the player gets the savegame all the same, unless the plugin has the last word", () => {
    const g = game(() => 0);
    g.save();
    assert.equal(g.saved(), 1);
    assert.ok(g.log.some(t => t.includes("saved all the same")));
    assert.deepEqual(g.told, []);
    const s = game(() => 0, true);
    s.save();
    assert.equal(s.saved(), 0);
    assert.equal(s.told.length, 1);
});

test("the entry of the menu that saves the game is never hidden", () => {
    const kept = [];
    const store = { has: () => false, get: () => undefined, set() { }, seen() { } };
    const file = { "AST.bCanSaveGame": "0" }, fns = new Map(), texts = { 1: "AST", 2: "bCanSaveGame" };
    const union = { setting: (s, k) => file[`${s}.${k}`] ?? null, keepSettings: l => kept.push(...l), str: a => texts[a], define: (a, how, fn) => fns.set(a, fn) };
    const f = n => ({ bool: n, int: n + 1, dword: n + 2, float: n + 3, text: n + 4 });
    const o = createOptions({ union, option: { read: f(100), readNamed: f(110), write: f(120), writeNamed: f(130), exists: [], getDir: 140, rootDir: 9 }, text: a => texts[a], makeText() { }, store });
    o.define();
    fns.get(121)(0, 1, 2, 0, 0);
    o.keep(1e9);
    assert.deepEqual(kept, [["AST", "bCanSaveGame", "1"]]);
    fns.get(121)(0, 1, 2, 1, 0);
    assert.equal(fns.get(101)(0, 1, 2, 0), 1);
    fns.get(121)(0, 1, 2, 0, 0);
    assert.equal(fns.get(101)(0, 1, 2, 1), 0, "the plugin reads what it has written");
    o.keep(2e9);
    assert.equal(kept.length, 1);
});

test("the types of the engine in a plugin have the names of the game", () => {
    const m = new Uint8Array(0x3000), v = new DataView(m.buffer), base = 0x10000000;
    const text = (a, s) => { [...s].forEach((c, i) => { m[a + i] = c.charCodeAt(0); }); m[a + s.length] = 0; };
    v.setUint16(0, 0x5A4D, true); v.setUint32(0x3C, 0x80, true); v.setUint16(0x86, 2, true); v.setUint16(0x94, 0xE0, true);
    const section = (i, at, size, flags) => { const s = 0x80 + 24 + 0xE0 + i * 40; [[8, size], [12, at], [16, size], [36, flags]].forEach(([o, x]) => v.setUint32(s + o, x, true)); };
    section(0, 0x1000, 0x1000, 0x40000040); section(1, 0x2000, 0x800, 0xC0000040);
    text(0x1008, ".?AVoCItem@Gothic_II_Addon@@");
    text(0x2008, ".?AVoCItem@Gothic_II_Addon@@"); text(0x2040, ".?AVMine@@"); text(0x2080, ".?AV?$less@VzSTRING@Gothic_II_Addon@@@std@@"); text(0x2100, ".?AVzSTRING@Gothic_I_Classic@@");
    const read = a => { let s = ""; for (a -= base; m[a]; ++a) s += String.fromCharCode(m[a]); return s; };
    const union = { u16: a => v.getUint16(a - base, true), u32: a => v.getUint32(a - base, true), str: (a, s) => s === undefined ? read(a) : text(a - base, s) };
    assert.equal(plainTypes(union, { base, size: 0x3000 }), 2);
    assert.deepEqual([0x1008, 0x2008, 0x2040, 0x2080, 0x2100].map(a => read(base + a)),
        [".?AVoCItem@Gothic_II_Addon@@", ".?AVoCItem@@", ".?AVMine@@", ".?AV?$less@VzSTRING@Gothic_II_Addon@@@std@@", ".?AVzSTRING@@"]);
    assert.equal(plainTypes(union, {}), 0);
});
