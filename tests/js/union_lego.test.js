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

test("The Chronicles of Myrtana: the plugins and the wheel are there, the rules of the game are left to the program", () => {
    const RULES = ["oCNpc::CanSee", "oCNpc::GetFightRange", "oCNpc::FindNextFightAction", "oCAniCtrl_Human::CanParade", "oCNpc::IsInFightRange", "oCMobInter::StartInteraction",
        "oCMobInter::AI_UseMobToState", "oCNpc::EV_AlignToFP", "zCMover::Unarchive", "zCMover::StartMovingToKey", "zCTrigger::OnTouch", "oCNpc::CanBeTalkedTo", "oCGame::EnterWorld"];
    const start = modification => run(["UNION_ABI.DLL", "UNION_QUICKLOOT.DLL"], [], s => ({
        GothicJS: { modification },
        union: { open: () => { ++s.open; return false; } },
        places: { list: () => [...RULES, "CGameManager::Write_Savegame"].map(name => ({ name })), wrap: (n, f) => { s.places[n] = f; } },
        world: { name: () => "ARCHOLOS_MAINLAND.ZEN", ray: () => null, vob: () => null, waypoint: () => null }, npcs: { nearby: () => [], byId: () => null }, player: { valid: false }
    }));
    for (const name of ["thechroniclesofmyrtana", "thechroniclesofmyrtanaen", "archolos"]) {
        const seen = start(name);
        assert.deepStrictEqual([seen.open, RULES.filter(r => seen.places[r]), [...seen.errors]], [1, [], []], name);
        assert.ok(seen.places["CGameManager::Write_Savegame"], "the module itself runs");
    }
    // everywhere else they are the ones of the module
    for (const name of ["newbalance", "", undefined]) assert.ok(RULES.filter(r => start(name).places[r]).length > 8, `${name}`);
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

test("the quick wheel: off at first, turned on in the list of the plugins, it works without any plugin", () => {
    let page = null, buttons = [], pointer = false;
    const drawn = [], used = [];
    const bag = [{ instance: "ITPO_HEALTH", name: "Potion", description: "", count: 2, category: 128, flags: 0, useFunction: "USE", gold: false, equipped: false }];
    const seen = run([], [], () => ({
        union: { scripts: () => [], ninja: () => [] },
        menu: { page: (id, title, p) => { if (id === "plugins") page = p; } },
        world: { name: () => "NEWWORLD.ZEN", isPaused: () => false },
        player: { valid: true, dead: false, itemCount: () => 2, useItem: n => { used.push(n); return true; }, compatibilityState: { mob: "" } },
        focus: { items: own => own ? bag : [], get: () => null },
        touch: { buttons: l => { buttons = l; }, places: 7, pointer: on => { pointer = on; } },
        screen: { textSize: t => ({ width: t.length * 60, height: 200 }), draw: l => { drawn.push(l); } }
    }));
    assert.deepStrictEqual([...seen.errors], []);
    const tick = (n = 5) => { for (let i = 0; i < n; ++i) for (const f of seen.handlers.tick) f({ dt: 16 }); };
    const send = (name, e) => { for (const f of seen.handlers[name] || []) f(e); };
    const row = () => page.view("pl").rows.find(r => r.id === "plugin Quick Wheel");
    assert.deepStrictEqual([buttons.length, row().label, row().hint], [0, "Koło szybkiego wyboru", "wyłączona"]);
    page.change("plugin Quick Wheel"); page.change("enable Quick Wheel", true);
    assert.ok(!page.view("pl").rows.some(r => r.id === "restart"), "it works at once");
    tick();
    assert.deepStrictEqual([buttons[6].id, buttons[6].text], ["WHEEL wheel", "KOŁO"]);
    send("touch:button", { id: "WHEEL wheel" }); tick();
    assert.strictEqual(pointer, true);
    const plus = () => drawn.at(-1).find(p => p.text === "+"), tap = p => { for (const phase of ["down", "up"]) send("touch:pointer", { x: p.x + 5, y: p.y + 5, phase }); tick(); };
    tap(plus()); tap(drawn.at(-1).find(p => /^Potion/.test(p.text))); tap(drawn.at(-1).find(p => p.text === "GOTOWE")); tap(drawn.at(-1).find(p => /^Potion/.test(p.text)));
    assert.deepStrictEqual([used, pointer], [["ITPO_HEALTH"], false]);
    page.change("enable Quick Wheel", false); tick();
    assert.strictEqual(buttons.filter(b => b).length, 0);
    assert.deepStrictEqual([...seen.errors], []);
});

test("the place of the bars: a row in the settings of New Balance, the menu goes away, the whole screen is for it, and the game keeps its bars out", () => {
    const nothing = own => new Proxy(function () { }, { get: (o, k) => k in own ? own[k] : typeof k === "string" ? nothing({}) : undefined, apply: () => undefined });
    let page = null, pointer = false, paused = true;
    const drawn = [], given = [], gap = { x: 3400, y: 6900, width: 1300, height: 280 };
    const seen = run(["UNION_ABI.DLL"], ["camera"], s => ({
        union: { open: () => { ++s.open; return true; }, setting: () => null },
        menu: { page: (id, title, p) => { if (id === "game settings") page = p; }, close: () => { paused = false; } },
        world: { name: () => "NEWWORLD.ZEN", isPaused: () => paused },
        hud: { configure: o => given.push(o) }, input: { isDown: k => k === "Shift" },
        player: { valid: true, dead: false, talking: false, health: 40, maxHealth: 80, mana: 5, maxMana: 10, compatibilityState: { mob: "" } },
        touch: { buttons() { }, places: 7, pointer: on => { pointer = on; } },
        screen: { size: () => ({ width: 2400, height: 1080, gap }), textSize: t => ({ width: t.length * 60, height: 200 }), draw: l => { drawn.push(l); } }
    }), { "camera.js": { createCamera: () => nothing({}) }, "runtime.js": { createRuntime: () => nothing({ matches: () => true, options: nothing({ current: () => 0, list: () => [], turned: () => false }), externals: nothing({ list: () => [] }), views: nothing({ end: () => [], drawn: () => [] }), pointer: nothing({ state: () => ({ big: false }), isOn: () => false }) }) } });
    const tick = (n = 5) => { for (let i = 0; i < n; ++i) for (const f of seen.handlers.tick) f({ dt: 16 }); }, send = (name, e) => { for (const f of seen.handlers[name] || []) f(e); };
    const hides = () => given.filter(o => o.hideBars !== undefined).at(-1);
    assert.ok(page !== null, seen.errors.slice(0, 3).join("; "));
    page.change("open 0");
    assert.strictEqual(page.view("pl").rows[0].label, "Ustawienie pasków");
    page.change("press bars"); tick();
    assert.deepStrictEqual([pointer, hides() && hides().hideBars], [true, true]);
    const life = () => { const i = drawn.at(-1).findIndex(p => p.image === "BAR_HEALTH.TGA"); return drawn.at(-1)[i - 1]; };
    assert.ok(drawn.at(-1).some(p => p.text === "GOTOWE"));
    const press = t => { const b = drawn.at(-1).filter(x => x.text === t).at(-1); for (const phase of ["down", "up"]) send("touch:pointer", { x: b.x + 5, y: b.y + 5, phase }); tick(); };
    press("POŁOŻENIE PASKA");
    const p = life();
    send("touch:pointer", { x: p.x + 9, y: p.y + 9, phase: "down" }); send("touch:pointer", { x: 1009, y: 1009, phase: "move" }); send("touch:pointer", { x: 1009, y: 1009, phase: "up" });
    send("key:down", { key: "Escape" }); tick();
    assert.deepStrictEqual([pointer, hides().hideBars, life().x, life().y], [false, true, 1000, 1000]);
    assert.ok(!drawn.at(-1).some(x => x.text === "GOTOWE"));
    send("key:down", { key: "V" }); tick();
    assert.strictEqual(pointer, true, "Shift+V of the plugin");
    press("WSZYSTKO DOMYŚLNE");
    send("key:down", { key: "V" }); tick();
    assert.deepStrictEqual([pointer, hides().hideBars], [false, false], "the game draws its bars again");
    assert.deepStrictEqual(seen.errors.filter(e => !/the loops of the characters/.test(e)), []);
});

test("the Chronicles: a character under the floor of a house is put at his point, without a plugin", () => {
    const points = { BED: { x: 0, y: 270, z: 0 } }, kurt = { id: 7, name: "Kurt", state: "ZS_CORPSEPLUNDER", target: null, x: 0, y: -900, z: 0, setPosition(x, y, z) { Object.assign(kurt, { x, y, z }); } };
    let time = Date.now();
    class Clock extends Date { static now() { return time; } }          // the module has a clock of its own
    const seen = run([], [], () => ({
        Date: Clock, camera: { state: () => null }, npcs: { nearby: () => [kurt] }, player: { valid: true, x: 200, y: 282, z: 0, isPlayer: true },
        world: { name: () => "ARCHOLOS_MAINLAND.ZEN", waypoint: n => points[n] || null, ray: (x, y, z, x2, y2) => y >= 282 && y2 <= 282 ? { x, y: 282, z } : null },
        scripts: { symbol: n => /^(LEGO_VERSION|UNION_WP_GOAL)$/.test(n) ? { index: 2, name: n } : null, call: n => n === "UNION_WP_GOAL" ? "BED" : 0 }
    }));
    for (let i = 0; i < 600; ++i) { time += 16; for (const f of seen.handlers.tick) f({ dt: 16 }); }
    assert.deepStrictEqual([kurt.x, kurt.y, kurt.z], [0, 287, 0]);
    assert.deepStrictEqual(seen.errors, []);
});

test("the reach of a blow is counted as in the original without a plugin, and left to the plugins when they run", () => {
    const nothing = own => new Proxy(function () { }, { get: (o, k) => k in own ? own[k] : typeof k === "string" ? nothing({}) : undefined, apply: () => undefined });
    const REACH = "oCNpc::GetFightRange", places = seen => ({ list: () => [{ name: REACH }], wrap: (n, f) => { seen.places[n] = f; } });
    const body = { scale: [1, 1, 1], box: [-20, -50, -40, 20, 50, 40], fightRange: [60, 50, 100], weaponRange: 80 };
    const hero = { isPlayer: true, name: "Marvin", weaponState: 2, weaponItem: "SWORD", x: 0, y: 0, z: 0, rotation: 90, body }, animal = z => ({ name: "Bird", x: 0, y: 0, z, rotation: 270, body });
    const alone = run([], [], seen => ({ places: places(seen) })), ask = (seen, z) => seen.places[REACH](hero, [animal(z), 240, 0], () => 240);
    assert.deepStrictEqual([ask(alone, 175), ask(alone, 185)], [10000, 1]);
    assert.deepStrictEqual(alone.errors, []);
    const nb = run(["UNION_ABI.DLL"], ["camera"], seen => ({ places: places(seen), union: { open: () => true, setting: () => null }, world: { name: () => "NEWWORLD.ZEN" } }),
        { "camera.js": { createCamera: () => nothing({}) }, "runtime.js": { createRuntime: () => nothing({ matches: () => true, options: nothing({ current: () => 0, list: () => [], turned: () => false }), externals: nothing({ list: () => [] }), views: nothing({ end: () => [], drawn: () => [] }), pointer: nothing({ state: () => ({ big: false }), isOn: () => false }) }) } });
    assert.deepStrictEqual(nb.errors.filter(e => /do not start|have stopped/.test(e)), []);
    assert.strictEqual(ask(nb, 175), undefined, "New Balance has the reach of its own memory");
});
