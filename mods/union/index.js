// Union: loads the plugins (DLL) of System/Autorun and gives what they change to the game. See docs/UNION.md.
"use strict";

const engines = require("./lib/engines.js");
const { createRuntime } = require("./lib/runtime.js");

const engine = engines[GothicJS.game];
const { createPages } = require("./lib/pages.js");
const { createWisp, FILE: WISP, SECTION: WISP_SECTION } = require("./lib/wisp.js");
const { createXpBar, FILE: XP_BAR } = require("./lib/xpbar.js");
const { createInventory, translate: translateInventory, FILE: INVENTORY } = require("./lib/inventory.js");
const { createTools, translate, FILE: TOOLS, SECTION: TOOLS_SECTION } = require("./lib/tools.js");
const { createSettings, rowsOf, valueOf } = require("./lib/addons/common.js");
const ADDONS = ["rules", "hackchest", "quickloot", "markitems", "miscutils", "torch", "speech"].flatMap(n => require(`./lib/addons/${n}.js`));
let runtime = null, message = "", plugins = [];

// what the plugin repairs does not exist here, so there is nothing to load
const unneeded = {
    "ZBINKFIX.DLL": "OpenGothic plays the videos without binkw32.dll.",
    "ZVIEWEXTENDER.DLL": "A library of windows for other plugins, it does nothing by itself.",
    "ZUNIONUTILS.DLL": "It repairs the window of the original program, OpenGothic has its own.",
    "ZPARSEREXTENDER.DLL": "A library of the scripts for other plugins, it does nothing by itself.",
    "DMUSIC8.DLL": "It repairs the music of DirectX, OpenGothic plays the music by itself.",
    "FIXSOUNDMANAGER.DLL": "It repairs the sound driver of the original program, OpenGothic has its own.",
    "ZFASTSAVELOADGAME.DLL": "It makes the savegames of the original program faster, OpenGothic writes its own.",
    "UNION_TIMEDOVERLAYS.DLL": "OpenGothic keeps the timed overlays (the sprint of a potion) in its savegames.",
    "UNFUCKEDFLYINGCREATURES.DLL": "It repairs the flying monsters that sink into the ground in the original program.",
    "ENGINEFIXES.DLL": "It repairs errors of the original program (videos, trade, triggers).",
    "ZBUGFIXES.DLL": "It repairs errors of the original program.",
    "GOTHIC1_FIX.DLL": "It repairs the controls of the original Gothic 1, OpenGothic has its own.",
    "UNION_HOTBAR_1.0K.DLL": "The bar with the numbers at the bottom of the screen takes things from the inventory already.",
    "GOTHICRICHPRESENCE.DLL": "It shows the game in Discord on a computer."
};

const isOff = name => storage.get("off", []).includes(name);

function setOff(name, off) {
    const list = storage.get("off", []).filter(n => n !== name);
    if (off) list.push(name);
    storage.set("off", list);
    storage.save();
}

const hex = v => "0x" + v.toString(16).toUpperCase();

// what the plugins of Union 1.0 give to its core, the numbers are the places in the table of the core, see union.event
const GAME_ENTRY = 0, GAME_INIT = 1, GAME_LOOP = 3, LOAD_GAME_END = 9, LEVEL_END = 11, PRE_LOOP = 17, POST_LOOP = 18, APPLY_OPTIONS = 20;
let inWorld = "", initialised = false, optionsChanged = false;

/// the state of a plugin from the places of the engine that it has changed
function judge(p) {
    const missing = p.patches.filter(x => !runtime.isServed(x));
    const works = p.patches.length - missing.length;
    if (p.draws) { p.state = "works"; p.detail = "draws on the screen" + (p.error ? `\n${p.error}` : ""); return; }
    p.state = p.patches.length === 0 ? "idle" : missing.length === 0 ? "works" : works > 0 ? "part" : "loaded";
    p.detail = `${works}/${p.patches.length} hooks` + (missing.length > 0 ? ", missing: " + missing.slice(0, 8).map(x => hex(x[0])).join(" ") : "") +
        (p.error ? `\n${p.error}` : "");
}

/// an event for all plugins; the ones without a function for it are not asked again
function send(id) {
    for (const p of plugins) {
        if (!p.loaded || p.broken || p.silent.has(id)) continue;
        try {
            const drawn = runtime.views.count;
            const patches = union.event(p.name, id);
            if (!p.draws && runtime.views.count > drawn) { p.draws = true; judge(p); report(); }
            if (patches === null) { p.silent.add(id); continue; }
            if (patches.length > 0) { p.patches.push(...patches); judge(p); }
        } catch (e) {
            p.silent.add(id);
            if (id === GAME_INIT) p.broken = true;      // it has not made its things: nothing more can work
            p.error = `event ${id}: ${e.message}`;
            judge(p);
            console.warn(`${p.name}: ${p.error}`);
        }
    }
}

// the settings of the plugins that the player has changed: {"SECTION.key": value}
const settings = () => storage.get("settings", {});

// the names of the settings are the same in upper and in lower case, the menus of the plugins write them as they like
const sameId = (all, id) => id in all ? id : Object.keys(all).find(k => k.toUpperCase() === id.toUpperCase());

function setSetting(id, value) {
    const all = { ...settings() };
    const old = sameId(all, id);
    if (old !== undefined) delete all[old];
    if (value !== undefined) all[id] = value;
    optionsChanged = true;
    storage.set("settings", all);
    storage.save();
    if (tools !== null) tools.apply();
    if (bar !== null) bar.apply();
    if (bags !== null) bags.apply();
    for (const a of addons) if (a.run.apply) a.run.apply();
}

/// what a plugin takes when nothing is set: the menu shows it also before the plugin has asked in this game
function seen(id, normal) {
    const all = storage.get("defaults", {});
    if (all[id] !== normal) storage.set("defaults", { ...all, [id]: normal });
}

/// the value of a setting for the menu, null: the plugin has never asked for it
function settingOf(section, key) {
    const id = `${section.toUpperCase()}.${key}`;
    for (const all of [settings(), storage.get("defaults", {})]) {
        const found = sameId(all, id);
        if (found !== undefined) return all[found];
    }
    return null;
}

// without the game (the tests) there is no screen
const display = {
    size: () => typeof screen === "undefined" ? { width: 800, height: 600, gap: null } : screen.size(),
    textSize: (text, font) => typeof screen === "undefined" ? { width: text.length * 90, height: 230 } : screen.textSize(text, font)
};

const sources = () => typeof union === "undefined" ? [] : union.scripts().map(s => ({ ...s, text: union.source(s.name) || "" }));

// the language of the options of the game, the plugins of the players of this mod are Polish until it is known
let language = "pl";

// The wisp of Union_Ognik: it is made here and not by the plugin, see lib/wisp.js. It needs neither the exe nor Shw32.dll.
let wisp = null;

// zUtilities: the same, see lib/tools.js
let tools = null;

// Union_XP_Bar: the same, see lib/xpbar.js
let bar = null;

// Union_Adv_Inventory: the same, see lib/inventory.js
let bags = null;

// the small plugins that are made here too, see lib/addons: {file, def, settings, run}
let addons = [];

const symbol = name => typeof world === "undefined" ? null : world.symbol(name);

function startWisp() {
    const p = plugins.find(x => x.name.toUpperCase() === WISP);
    if (p === undefined || isOff(p.name)) return;
    p.own = true;
    if (typeof effects === "undefined") { p.state = "old"; return; }        // a newer zip of the mod in an older program
    p.state = "works";
    p.detail = "made by this mod with the settings and the scripts of the plugin";
    wisp = createWisp({ game: { effects, items, screen, world, player }, value: settingOf, seen, sources, language: () => language, log: t => console.warn(t) });
}

function startTools() {
    const p = plugins.find(x => x.name.toUpperCase() === TOOLS);
    if (p === undefined || isOff(p.name)) return;
    p.own = true;
    if (typeof hud === "undefined") { p.state = "old"; return; }
    p.state = "works";
    p.detail = "made by this mod with the settings and the pictures of the plugin";
    tools = createTools({ game: { hud, savegame, screen, world, player, npcs, effects, touch }, gothic: GothicJS.game, value: settingOf, seen, language: () => language });
    events.on("hud:focus", tools.focus);
    events.on("hud:label", tools.label);
    events.on("combat:damage", tools.damage);
    events.on("player:use", e => tools.used(e.function));
    events.on("world:change", tools.newGame);
}

function startXpBar() {
    const p = plugins.find(x => x.name.toUpperCase() === XP_BAR);
    if (p === undefined || isOff(p.name)) return;
    p.own = true;
    p.state = "works";
    p.detail = "made by this mod with the settings and the pictures of the plugin";
    bar = createXpBar({
        display, seen,
        player: () => typeof player !== "undefined" && player.valid !== false ? player : null,
        chosen: (section, key) => { const id = sameId(settings(), `${section.toUpperCase()}.${key}`); return id === undefined ? undefined : settings()[id]; }
    });
    events.on("world:change", bar.newGame);
}

function startInventory() {
    const p = plugins.find(x => x.name.toUpperCase() === INVENTORY);
    if (p === undefined || isOff(p.name)) return;
    p.own = true;
    if (typeof inventory === "undefined") { p.state = "old"; return; }
    p.state = "works";
    p.detail = "made by this mod with the settings and the pictures of the plugin";
    bags = createInventory({
        game: { inventory, savegame, screen }, gothic: GothicJS.game, value: settingOf, seen, language: () => language, phone: GothicJS.platform === "android",
        keep: { get: (k, normal) => storage.get(k, normal), set: (k, v) => { storage.set(k, v); storage.save(); } }
    });
    events.on("inventory:category", bags.category);
    events.on("inventory:select", bags.select);
    events.on("inventory:button", bags.button);
    events.on("inventory:tab", bags.tab);
    events.on("inventory:change", bags.changed);
    events.on("world:change", bags.newGame);
}

/// the objects that came with a newer program than the first ones
const has = { rules: typeof rules !== "undefined", focus: typeof focus !== "undefined", tts: typeof tts !== "undefined" };

function startAddons() {
    for (const def of ADDONS) {
        const p = plugins.find(x => x.name.toUpperCase() === def.file);
        if (p === undefined || isOff(p.name)) continue;
        p.own = true;
        if (!has[def.needs] || !has.rules) { p.state = "old"; continue; }
        try {
            const settings = createSettings({ defaults: def.defaults, value: settingOf, seen });
            const game = { rules, focus, tts, effects, inventory, items, savegame, screen, world, player, input, touch };
            const run = def.create({ game, gothic: GothicJS.game, settings, language: () => language, say: t => screen.print(t) });
            addons.push({ file: def.file, def, settings, run });
            p.state = "works";
            p.detail = "made by this mod with the settings of the plugin";
        } catch (e) { p.state = "failed"; p.detail = e.message; }
    }
    if (addons.length === 0) return;
    const each = (event, method, value) => { for (const { run } of addons) if (run[method]) events.on(event, e => run[method](value(e))); };
    each("hud:focus", "focus", e => e);
    each("player:use", "used", e => e.function);
    each("inventory:close", "closed", e => e);
    each("dialog:line", "line", e => e);
    each("world:change", "newGame", e => e);
    if (typeof touch !== "undefined" && touch.buttons) events.on("touch:button", e => {
        const at = e.id.indexOf(" "), a = addons.find(x => x.file === e.id.slice(0, at));
        if (a !== undefined) a.run.press(e.id.slice(at + 1));
    });
}

let shown = "[]";
/// The buttons on the screen of a phone. Every one has a place of its own, the first plugin that wants it has it
function showButtons() {
    if (!addons.some(a => a.run.buttons) || !touch.buttons) return;
    const places = [];
    for (const { file, run } of addons) for (const b of run.buttons ? run.buttons() : [])
        if (!places[b.slot]) places[b.slot] = { id: `${file} ${b.id}`, text: b.text, image: b.image && screen.hasImage(b.image) ? b.image : "", on: b.on };
    const list = Array.from(places, b => b || null), now = JSON.stringify(list);
    if (now === shown) return;
    shown = now;
    touch.buttons(list);
}

function start() {
    runtime = null;
    message = "";
    if (typeof union === "undefined") { message = "This build of the game has no Union: build the APK from the branch Onion. New Balance has an engine of its own, without Union."; return; }
    plugins = union.list().map(p => ({ ...p, state: "off", detail: "", patches: [], loaded: false, silent: new Set(), error: "" }));
    startWisp();
    startTools();
    startXpBar();
    startInventory();
    startAddons();
    if (plugins.length === 0) { message = "No plugins in System/Autorun or in the VDF files."; return; }
    for (const p of plugins) if (!isOff(p.name) && p.name.toUpperCase() in unneeded) { p.own = true; p.state = "unneeded"; p.detail = unneeded[p.name.toUpperCase()]; }
    // the program of the game and the core of Union are big: they are read only for a plugin that runs in them
    if (plugins.every(p => p.own || isOff(p.name))) return;
    try {
        if (!union.open()) {
            message = GothicJS.game === "G1" ? "GothicMod.exe is missing in the System folder." : "Gothic2.exe is missing in the System folder.";
            return;
        }
        const r = createRuntime({
            union, engine, symbol, display, log: t => console.warn(t),
            store: { has: id => sameId(settings(), id) !== undefined, get: id => settings()[sameId(settings(), id)], seen }
        });
        if (!r.matches()) { message = "This version of the program of the game is not the one that the plugins are made for."; return; }
        r.define();
        runtime = r;
    } catch (e) {
        message = e.message;
        return;
    }
    for (const p of plugins) {
        if (isOff(p.name) || p.own) continue;
        try {
            p.patches = union.load(p.name).patches;
            p.loaded = true;
            judge(p);
        } catch (e) {
            p.state = "failed";
            p.detail = e.message;
        }
    }
    send(GAME_ENTRY);
}

function report() {
    if (message) console.log(message);
    for (const p of plugins) console.log(`${p.name}: ${p.state}${p.detail ? " (" + p.detail + ")" : ""}`);
}

start();
report();

/// the player is in a world: a new one, or a savegame
function enter() {
    const hero = typeof player !== "undefined" && player.valid !== false ? player : null;
    runtime.updatePlayer(hero);
}

let drawn = false;

/// what the plugins draw in this frame
function frame() {
    if (runtime === null || typeof world === "undefined") return [];
    const name = world.name();
    if (name !== inWorld) {
        const first = inWorld === "";
        inWorld = name;
        runtime.forget();
        runtime.setGame(name !== "");
        if (name !== "") {
            enter();
            // the plugins ask for the scripts of the game in Game_Init, so it waits for them
            if (!initialised) { initialised = true; send(GAME_INIT); report(); }
            send(first ? LOAD_GAME_END : LEVEL_END);
        }
    }
    if (name === "") return [];
    runtime.updatePlayer(typeof player !== "undefined" && player.valid !== false ? player : null);
    runtime.views.begin();
    if (optionsChanged) { optionsChanged = false; send(APPLY_OPTIONS); }
    for (const id of [PRE_LOOP, GAME_LOOP, POST_LOOP]) send(id);
    return runtime.views.end();
}

events.on("tick", e => {
    const picture = frame();
    if (bar !== null) picture.push(...bar.tick(e && e.dt || 0));
    if (wisp !== null) picture.push(...wisp.tick(e && e.dt || 0));
    if (tools !== null) picture.push(...tools.tick(e && e.dt || 0));
    for (const { run } of addons) if (run.tick) picture.push(...run.tick(e && e.dt || 0));
    showButtons();
    if (typeof screen !== "undefined" && (picture.length > 0 || drawn)) screen.draw(picture);
    drawn = picture.length > 0;
});

events.on("key:down", ({ key }) => {
    if (wisp !== null && key === "F5" && input.isDown("Shift")) wisp.key();
    if (bar !== null && key === "H" && input.isDown("Shift")) bar.key();
    if (tools !== null) tools.key(key);
    for (const { run } of addons) if (run.key) run.key(key);
});

// a hit with a weapon: the plugins may change how much of the strength and of the dexterity is added
events.on("combat:attributes", e => {
    if (runtime === null) return;
    const bonus = runtime.attributeBonus(e);
    if (bonus !== null) e.bonus = bonus;
});

// a hit before it hurts: the plugins may stop it (friendly fire)
events.on("combat:hit", e => {
    if (runtime === null || !e.allowed) return;
    e.allowed = runtime.isHitAllowed(e, typeof player === "undefined" ? null : player);
});

if (wisp !== null) {
    console.registerCommand("ognik", ({ args }) => {
        const a = String(args[0] || "").toLowerCase();
        wisp.call(a === "on" || a === "1" ? true : a === "off" || a === "0" ? false : !wisp.isCalled());
    }, "ognik [on|off] - the wisp of Union_Ognik");
}

console.registerCommand("union", () => report(), "the plugins of Union and what works of them");

/// the settings of a small plugin in its page
function addonRows(name) {
    const a = addons.find(x => x.file === name.toUpperCase());
    return a === undefined ? [] : rowsOf(a.def.table, a.settings, language, a.file);
}

/// all settings of the small plugins, for the tab Union
const addonOptions = () => addons.flatMap(a => Object.entries(a.def.defaults).flatMap(([section, keys]) => Object.entries(keys).map(([key, normal]) => (
    { id: `${section.toUpperCase()}.${key}`, section, key, kind: typeof normal === "number" ? "float" : "text", normal }))));

// the page in the options of the game (Ustawienia -> Pluginy)
if (typeof menu !== "undefined") {
    const pages = createPages({
        plugins: () => plugins,
        sources,
        game: GothicJS.game,
        message: () => message,
        isOff, setOff,
        value: settingOf,
        set: (section, key, value) => setSetting(`${section.toUpperCase()}.${key}`, value),
        extra: name => wisp !== null && name.toUpperCase() === WISP ? wisp.rows() : tools !== null && name.toUpperCase() === TOOLS ? tools.rows() : addonRows(name),
        translate: (row, l) => {
            const small = ADDONS.reduce((r, d) => r === null || !d.translate ? r : d.translate(r, l), row), r = small === null ? null : translateInventory(small, l);
            return r === null ? null : translate(r, l);
        },
        changeExtra: (id, now) => {
            if (id.startsWith("addon ")) {
                const [file, section, key] = id.slice(6).split("|"), a = addons.find(x => x.file === file);
                if (a !== undefined) setSetting(`${section.toUpperCase()}.${key}`, valueOf(a.def.table, section, key, now));
            }
            else if (id === "wisp call") wisp.call(!!now);
            else if (id === "tools reminder") setSetting(`${TOOLS_SECTION.toUpperCase()}.SaveReminder`, tools.reminder(now));
            else if (id === "wisp light") setSetting(`${WISP_SECTION.toUpperCase()}.Light`, now ? 1 : 0);
        },
        restart: () => GothicJS.restart(),
        log: t => console.warn(t)
    });
    menu.page("plugins", "Pluginy", { view: l => { if (l !== language) { language = l; if (bags !== null) bags.apply(); } return pages.view(l); }, change: pages.change });
}

if (typeof ui !== "undefined") {
    const colors = { works: "#7CD67C", part: "#E8C95A", loaded: "#E8945A", failed: "#E86A5A", idle: "#A0A0A0", off: "#808080", unneeded: "#A0A0A0", old: "#E8945A" };
    const names = { works: "works", part: "works in part", loaded: "loaded, the game does not ask its hooks yet", failed: "not supported", idle: "loaded, changes nothing", off: "off", unneeded: "not needed", old: "needs a newer APK of the branch Onion" };
    let changed = false;
    ui.tab("Union", () => {
        if (message) ui.textWrapped(message);
        for (const p of plugins) {
            const on = !isOff(p.name);
            if (ui.checkbox(p.name, on) !== on) { setOff(p.name, on); changed = true; }
            ui.textColored(colors[p.state], names[p.state]);
            if (p.detail) ui.textWrapped(p.detail);
            if (wisp !== null && p.name.toUpperCase() === WISP && ui.checkbox(wisp.rows()[0].label, wisp.isCalled()) !== wisp.isCalled()) wisp.call(!wisp.isCalled());
            ui.separator();
        }
        const list = [...(runtime === null ? [] : runtime.options.list()), ...(bar === null ? [] : bar.options()), ...(bags === null ? [] : bags.options()), ...addonOptions()];
        if (list.length > 0) ui.text("Settings of the plugins");
        for (const o of list) ui.withId(o.id, () => {
            const label = `${o.key}  (${o.section})`;
            const changedId = sameId(settings(), o.id);
            const kept = changedId !== undefined ? settings()[changedId] : o.normal;
            const now = o.kind === "bool" ? Number(kept) !== 0 : kept;
            let next = now;
            if (o.kind === "bool") next = ui.checkbox(label, now);
            else {
                ui.setNextWidth(ui.fontSize() * 8);
                const typed = ui.inputText(label, String(now));
                if (typed !== String(now)) next = o.kind === "text" ? typed : typed.trim() === "" ? o.normal : Number(typed);
            }
            if (next !== now && !Number.isNaN(next)) { setSetting(o.id, next === o.normal ? undefined : next); changed = true; }
        });
        if (changed) ui.textWrapped("Reset the mod Union in the tab Mods to use the change.");
    });
}
