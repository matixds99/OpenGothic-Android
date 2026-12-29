// A modification with LeGo (The Chronicles of Myrtana) does its scenes itself: what the module makes around the plugins is not for it (lib/lego.js),
// and its three plugins, which have nothing to do in OpenGothic, do not start the program of the game.
"use strict";

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { createLego } = require("../../mods/union/lib/lego.js");
const { nameLists } = require("../../mods/union/lib/journal.js");
const { createObjects } = require("../../mods/union/lib/objects.js");
const ROOT = path.join(__dirname, "../../mods/union");

test("LeGo is known by the scripts, and not before they are there", () => {
    const symbols = new Set();
    let ready = false, asked = 0;
    const lego = createLego({ find: n => { ++asked; return symbols.has(n) ? {} : null; }, ready: () => ready });
    assert.strictEqual(lego.has(), false);
    // the scripts came, their world is not ready yet
    symbols.add("LEGO_VERSION");
    assert.strictEqual(lego.has(), true);
    const other = createLego({ find: () => { ++asked; return null; }, ready: () => ready });
    ready = true;
    assert.strictEqual(other.has(), false);
    asked = 0;
    other.has();
    assert.strictEqual(asked, 0, "asked once");
});

test("the scripts that are being loaded tell it too", () => {
    const lego = createLego({ find: () => null, ready: () => false });
    assert.strictEqual(lego.scan({ find: () => null }), false);
    assert.strictEqual(lego.scan({ find: n => n === "LEGO_VERSION" ? {} : null }), true);
    assert.strictEqual(lego.has(), true);
});

test("the lists of the journal go back to the game", () => {
    const given = [];
    nameLists({ configure: o => given.push(o) });
    nameLists({ configure: o => given.push(o) }, false);
    assert.ok(Object.keys(given[0].journalLists).length > 0);
    assert.deepStrictEqual(given[1], { journalLists: {} });
});

test("with LeGo a character keeps its own pointer of Ikarus", () => {
    const words = new Map();
    let next = 0x20000000, apart = false;
    const at = (a, v) => v === undefined ? words.get(a) || 0 : words.set(a, v);
    const union = { u32: at, f32: at, alloc(n) { const a = next; next += (n + 15) & ~15; return a; }, free() { }, call() { throw new Error("no code here"); } };
    const objects = createObjects({ union, gothic: "G2", engine: { npc: { size: 0x9B0, aiVarCount: 100 } }, game: {}, makeText() { }, textOf: () => "", symbol: () => null,
        weaponMode: () => 0, log() { }, sound: null, nameOf: () => "" });
    objects.settings.apart = () => apart;
    const hero = { id: 1, serial: 1, valid: true, pointer: 0 };
    const p = objects.npcObject(hero);
    assert.strictEqual(hero.pointer, p);
    // the scripts are known now: it is given back
    apart = true;
    assert.strictEqual(objects.npcObject(hero), p);
    assert.strictEqual(hero.pointer, 0);
    // a pointer that is not of the plugins stays
    hero.pointer = 0x2000000;
    objects.npcObject(hero);
    assert.strictEqual(hero.pointer, 0x2000000);
});

/// index.js in a host with nothing but names: every function of the game gives undefined. `gone`: objects that the program does not have,
/// `more(seen, any)`: other ones, `instead`: the exports of a file of lib/ in the place of its own
function run(plugins, gone = [], more = () => ({}), instead = {}) {
    const seen = { open: 0, handlers: {}, places: {}, rules: [], errors: [] };
    const any = own => new Proxy(own, { get: (o, k) => k in o ? o[k] : typeof k === "string" ? () => undefined : undefined });
    const store = new Map(), say = () => { };
    const g = {
        GothicJS: { version: "test", api: 1, game: "G2", platform: "android", mod: { id: "union", version: "0" } },
        storage: { get: (k, d) => store.has(k) ? store.get(k) : d, set: (k, v) => store.set(k, v), save: say },
        events: { on: (n, f) => (seen.handlers[n] = seen.handlers[n] || []).push(f) },
        console: { registerCommand: say, log: say, info: say, debug: say, warn: t => seen.errors.push(t), error: t => seen.errors.push(t) },
        union: any({ version: 99, list: () => plugins.map(name => ({ name, where: "" })), patches: () => [], sources: () => [], open: () => { ++seen.open; return false; } }),
        world: any({ name: () => "" }), savegame: any({ game: () => ({ number: 0, loaded: true }) }), screen: any({ hasImage: () => false, size: () => ({ width: 1280, height: 720 }) }),
        scripts: any({ symbol: () => null }), npcs: any({}), items: any({}), focus: any({}), inventory: any({}), hud: any({}), effects: any({}), camera: any({}), touch: any({}), input: any({}),
        places: { list: () => [{ name: "oCVisualFX::CanThisCollideWith" }], wrap: (n, f) => { seen.places[n] = f; } }, rules: { configure: o => seen.rules.push(o) }
    };
    for (const [n, own] of Object.entries(more(seen))) g[n] = n in g ? Object.assign(g[n], own) : own;
    for (const n of gone) delete g[n];
    const context = vm.createContext(g), cache = new Map();
    const load = file => {
        if (cache.has(file)) return cache.get(file).exports;
        const m = { exports: instead[path.basename(file)] || {} };
        cache.set(file, m);
        if (path.basename(file) in instead) return m.exports;
        vm.runInContext(`(function(require,module,exports){${fs.readFileSync(file, "utf8")}\n})`, context, { filename: file })(r => load(path.resolve(path.dirname(file), r)), m, m.exports);
        return m.exports;
    };
    load(path.join(ROOT, "index.js"));
    for (let i = 0; i < 100; ++i) for (const f of seen.handlers.tick || []) f({ dt: 16 });
    return seen;
}

test("the plugins of the Chronicles do not start the program of the game and change nothing", () => {
    const seen = run(["zCredits.dll", "zVideoSubtitles.dll", "zLocalizedLogEntries.dll", "GothicEngineImproveLoadSpeed.dll", "zGamepad.dll", "zMouseFix.dll"]);
    assert.strictEqual(seen.open, 0);
    assert.deepStrictEqual(seen.rules, []);
    assert.strictEqual(seen.handlers["menu:paint"], undefined, "the pages of the options are of the game");
    // a blast of a spell of an older program: nobody is spared without a plugin
    const npc = { aiVar: () => 1, attitude: () => 3, isPlayer: false };
    assert.strictEqual(seen.places["oCVisualFX::CanThisCollideWith"]({ isPlayer: true }, ["SPELLFX_FIRERAIN_SPREAD", npc, 0, 1]), undefined);
    assert.deepStrictEqual(seen.errors, []);
});

test("a plugin that works starts it as before", () => assert.strictEqual(run(["zCredits.dll", "UNION_ABI.DLL"]).open, 1));

test("Union is switched off and on in a game that runs: the hero of the guild 19 is no monster and has his bag", () => {
    const numbers = { GIL_SEPERATOR_HUM: 21, GIL_SEPERATOR_ORC: 61 };
    // the program of the game with the plugins: it starts, and every part of it does nothing
    const nothing = own => new Proxy(function () { }, { get: (o, k) => k in own ? own[k] : typeof k === "string" ? nothing({}) : undefined, apply: () => undefined });
    const start = lego => run(["UNION_ABI.DLL"], [], s => ({
        union: { open: () => { ++s.open; return true; } },
        world: { name: () => "NEWWORLD.ZEN", symbol: n => n in numbers ? { index: 1, value: numbers[n], text: null } : null },
        scripts: { symbol: n => lego && n === "LEGO_VERSION" ? { index: 2, name: n } : null },
        places: { list: () => [{ name: "oCNpc::IsMonster" }, { name: "oCNpc::IsHuman" }], wrap: (n, f) => { s.places[n] = f; } },
        player: { valid: false }
    }), { "camera.js": { createCamera: () => nothing({}) }, "runtime.js": { createRuntime: () => nothing({ matches: () => true, externals: nothing({ list: () => [] }), views: nothing({ end: () => [], drawn: () => [] }), pointer: nothing({ state: () => ({ big: false }), isOn: () => false }) }) } });
    const seen = start(false);
    assert.ok(seen.places["oCNpc::IsMonster"], `nobody asks the mod: ${seen.errors.slice(0, 3).join("; ")}`);
    assert.strictEqual(seen.places["oCNpc::IsMonster"]({ guild: 19 }, [], () => 1), 0);
    assert.strictEqual(seen.places["oCNpc::IsHuman"]({ guild: 19 }, [], () => 0), 1);
    assert.strictEqual(start(true).places["oCNpc::IsMonster"], undefined, "a modification with LeGo is left to the game");
});

test("a program without Union (the branch upstream-touch-ui): the module does nothing and does not stop", () => {
    const seen = run([], ["union", "scripts", "places", "rules", "hud", "focus", "effects", "camera", "inventory", "savegame"]);
    assert.deepStrictEqual([seen.open, seen.rules, seen.errors], [0, [], []]);
});

test("the music of New Balance plays in the whole module, by its scripts alone and without the program of the game", () => {
    const D = "META\n{\n  Parser = Music;\n  Engine = G2A;\n};\ninstance DSP_DAY_STD(C_MUSICTHEME_STANDARD) { file = \"A.mp3|B.mp3\"; vol = 0.3; };\n";
    const PLACE = "zCMusicSystem::PlayThemeByScript", played = [];
    const more = seen => ({
        union: { scripts: () => [{ name: "BASSMUSICCONTROLLER_NB.D", where: "AB_Scripts.vdf", path: "SYSTEM/AUTORUN/BASSMUSICCONTROLLER_NB.D" }], ninja: () => [], text: p => p.endsWith("_NB.D") ? D : null },
        places: { list: () => [{ name: PLACE, args: "text" }], wrap: (n, f) => { seen.places[n] = f; } },
        player: { valid: false },
        music: { has: () => true, state: () => played.length === 0 ? null : { index: 0, time: 0, over: false }, volume() { }, stop() { }, play: (list, o) => { played.push([[...list].sort(), o.volume]); return true; } }
    });
    const seen = run([], [], more);
    assert.strictEqual(seen.open, 0);
    assert.strictEqual(seen.places[PLACE](null, ["DSP_DAY_STD"], () => 0), 1);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(played)), [[["A.MP3", "B.MP3"], 0.3]]);
    assert.strictEqual(seen.places[PLACE](null, ["OWD_DAY_STD"], () => 1), 1);
    for (let i = 0; i < 100; ++i) for (const f of seen.handlers.tick) f({ dt: 16 });
    assert.deepStrictEqual(seen.errors, []);
    // an older program has no `music`: the zones are as they were
    const old = run([], ["music"], more);
    assert.strictEqual(old.places[PLACE], undefined);
    assert.deepStrictEqual(old.errors, []);
});
