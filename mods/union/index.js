// Union: loads the plugins (DLL) of System/Autorun and gives what they change to the game. See docs/UNION.md.
"use strict";

const engines = require("./lib/engines.js");
const { createRuntime } = require("./lib/runtime.js");
const { dikOf } = require("./lib/pointer.js");
const { plainTypes } = require("./lib/types.js");
const { createStopwatches } = require("./lib/stopwatches.js");
const { createEngineAddresses, KEY: ADDRESSES } = require("./lib/engineaddresses.js");

const engine = engines[GothicJS.game];
const { createPages } = require("./lib/pages.js");
const { createTab } = require("./lib/tab.js");
const { createWisp, FILE: WISP, SECTION: WISP_SECTION } = require("./lib/wisp.js");
const { placeOfMap } = require("./lib/maps.js");
const { createXpBar, placeOfSetting, FILE: XP_BAR } = require("./lib/xpbar.js");
const { createStatusBars } = require("./lib/statusbars.js");
const { createGameSettings } = require("./lib/gamesettings.js");
const { createGains } = require("./lib/gains.js");
const { createDeathTalk } = require("./lib/deathtalk.js");
const { createInstanceVars } = require("./lib/instancevars.js");
const { createNewTarget } = require("./lib/newtarget.js");
const { createInventory, translate: translateInventory, FILE: INVENTORY } = require("./lib/inventory.js");
const { createTools, translate, FILE: TOOLS, SECTION: TOOLS_SECTION } = require("./lib/tools.js");
const { createSettings, rowsOf, valueOf } = require("./lib/addons/common.js");
const { createCategories } = require("./lib/categories.js");
const { createLanguage } = require("./lib/language.js");
const { createAutorun } = require("./lib/autorun.js");
const { itemScript } = require("./lib/itemdata.js");
const { effectScript } = require("./lib/scriptfx.js");
const { callScript, createScriptCalls } = require("./lib/scriptcalls.js");
const { createAttitudes } = require("./lib/attitudes.js");
const { createHeroName } = require("./lib/heroname.js");
const { createHumans } = require("./lib/humans.js");
const { createWayPoints, wayScript } = require("./lib/waypoints.js");
const { createFalls } = require("./lib/falls.js");
const { createAimWalk } = require("./lib/aimwalk.js");
const { createFocusInfo, NPC_VAR } = require("./lib/focusinfo.js");
const { createSideSteps } = require("./lib/sidesteps.js");
const { createItemSigns } = require("./lib/itemsigns.js");
const { createBars } = require("./lib/bars.js");
const { createPlaces, PLAIN } = require("./lib/places.js");
const { createSlowLog, watchMemory } = require("./lib/slowlog.js");
const { createWorn, nakedScript } = require("./lib/worn.js");
const { createWornLight } = require("./lib/wornlight.js");
const { createNpcHelmets } = require("./lib/npchelmets.js");
const { createMeasure, functionNames } = require("./lib/measure.js");
const { hookLines } = require("./lib/hooklist.js");
const { createWorldVobs } = require("./lib/worldvobs.js");
const { createMovers } = require("./lib/movers.js");
const { createMoverParts } = require("./lib/moverparts.js");
const { createEngineWays } = require("./lib/engineways.js");
const { createGuides } = require("./lib/guides.js");
const { createRitual } = require("./lib/ritual.js");
const { createRavenGhosts } = require("./lib/ravenghosts.js");
const { createUsedJewels } = require("./lib/usedjewels.js");
const { createHitRules } = require("./lib/hitrules.js");
const { createSight } = require("./lib/sight.js");
const { createFightReach } = require("./lib/fightreach.js");
const { createFightMoves } = require("./lib/fightmoves.js");
const { createSummonedWisp } = require("./lib/summonedwisp.js");
const { createSummons, summonScript, isChanged } = require("./lib/summons.js");
const { createBlasts } = require("./lib/blasts.js");
const { createBlink } = require("./lib/blink.js");
const { createSpellSounds } = require("./lib/spellsounds.js");
const { applyPatches } = require("./lib/unionpatch.js");
const { createPatchRules } = require("./lib/patchrules.js");
const { followJournal, nameLists } = require("./lib/journal.js");
const { createLego } = require("./lib/lego.js");
const { createCamera } = require("./lib/camera.js");
const { quickLoops } = require("./lib/looptime.js");
const { createFarNpcs } = require("./lib/farnpcs.js");
const { createDrawDistance } = require("./lib/drawdistance.js");
const { createPicture } = require("./lib/picture.js");
const { createTrails } = require("./lib/trails.js");
const { createPartialFocus } = require("./lib/partialfocus.js");
const { giveKeys } = require("./lib/keysfile.js");
const { createSureHits } = require("./lib/surehits.js");
const { createHotkeys, NORMAL: HOTKEY_KEYS } = require("./lib/hotkeys.js");
const { createWheel, wheelScript } = require("./lib/wheel.js");
const { createItemUse } = require("./lib/itemuse.js");
const { createNbWindow, nbScript } = require("./lib/nbwindow.js");
const { createWispSight, shownNames } = require("./lib/wispsight.js");
const { createNbTools, toolScript } = require("./lib/nbtools.js");
const { createNbSize } = require("./lib/nbsize.js");
const { createFollowers } = require("./lib/followers.js");
const { createBarPlaces } = require("./lib/barplace.js");
const { createLocks, lockScript, NORMAL: LOCK_KEYS } = require("./lib/locks.js");
const { createMobStates } = require("./lib/mobstates.js");
const { createMobTries } = require("./lib/mobtries.js");
const { createDoors } = require("./lib/doors.js");
const { createRhythm, SHORTEST } = require("./lib/rhythm.js");
const { createInventorySize } = require("./lib/inventorysize.js");
const { createStatWindow } = require("./lib/statwindow.js");
const { placeButtons } = require("./lib/buttons.js");
const { combinationOf, nameOfKey } = require("./lib/keynames.js");
const { createWindows, WINDOWS } = require("./lib/windows.js");
const { createHelpWindow, NORMAL: HELP_KEYS } = require("./lib/helpwindow.js");
const { createMenuPage } = require("./lib/menupage.js");
const { createSaveSymbols } = require("./lib/savesymbols.js");
const ADDONS = ["rules", "hackchest", "quickloot", "markitems", "miscutils", "torch", "speech", "bassmusic"].flatMap(n => require(`./lib/addons/${n}.js`));

/// how deep a guild falls without harm (lib/falls.js)
const falls = typeof scripts === "undefined" ? null : createFalls({ call: createScriptCalls({ scripts, log: t => console.warn(t) }) });
let runtime = null, message = "", plugins = [];

// what the plugin repairs does not exist here, so there is nothing to load
const unneeded = {
    "ZMOUSEFIX.DLL": "It repairs the mouse of a computer.",
    "GOTHICENGINEIMPROVER.DLL": "It makes the engine of the original program faster, OpenGothic has another one.",
    "GOTHICENGINEIMPROVELOADSPEED.DLL": "It makes the loading of the original program faster, OpenGothic loads the worlds in its own way.",
    "ZSEARCHVOBFIX_SAIYANSKING.DLL": "It makes a search of the original program faster.",
    "UNION_DX11_WINDPLUGIN.DLL": "A part of the renderer GD3D11, OpenGothic has its own renderer.",
    "ZBINKFIX.DLL": "OpenGothic plays the videos without binkw32.dll.",
    "ZVIEWEXTENDER.DLL": "A library of windows for other plugins, it does nothing by itself.",
    "ZUNIONUTILS.DLL": "It repairs the window of the original program, OpenGothic has its own.",
    "ZPARSEREXTENDER.DLL": "The mod compiles the scripts of System/Autorun itself, see the row Scripts.",
    "DMUSIC8.DLL": "It repairs the music of DirectX, OpenGothic plays the music by itself.",
    "FIXSOUNDMANAGER.DLL": "It repairs the sound driver of the original program, OpenGothic has its own.",
    "ZFASTSAVELOADGAME.DLL": "It makes the savegames of the original program faster, OpenGothic writes its own.",
    "UNION_TIMEDOVERLAYS.DLL": "OpenGothic keeps the timed overlays (the sprint of a potion) in its savegames.",
    "UNFUCKEDFLYINGCREATURES.DLL": "It repairs the flying monsters that sink into the ground in the original program.",
    "ENGINEFIXES.DLL": "It repairs errors of the original program (videos, trade, triggers).",
    "ZBUGFIXES.DLL": "It repairs errors of the original program.",
    "GOTHIC1_FIX.DLL": "It repairs the controls of the original Gothic 1, OpenGothic has its own.",
    "UNION_HOTBAR_1.0K.DLL": "The bar with the numbers at the bottom of the screen takes things from the inventory already.",
    "UNION_HOTBAR_K.DLL": "The bar with the numbers at the bottom of the screen takes things from the inventory already.",
    "ZCREDITS.DLL": "Its places are in functions of the original program that do not run here, or the game shows the credits itself.",
    "ZVIDEOSUBTITLES.DLL": "Its places are in the video player of the original program, OpenGothic has another one.",
    "ZLOCALIZEDLOGENTRIES.DLL": "Its places are in functions of the original program that do not run here.",
    "ZGAMEPAD.DLL": "OpenGothic has its own gamepad.",
    "JOYSHOCKLIBRARY.DLL": "A library of the gamepads of Windows, OpenGothic has its own gamepad.",
    "GOTHICRICHPRESENCE.DLL": "It shows the game in Discord on a computer."
};

// The plugins that run as DLL and have changed nothing in the last game: {name: why}. To load them takes seconds (their code runs in an
// interpreter, and some build big tables), and without them neither the program of the game nor Shw32.dll is read. The list belongs to
// one version of this mod and of the program: a newer one may know more, so everything is tried again.
const VERSION = `${GothicJS.version} ${GothicJS.mod.version} ${typeof union === "undefined" ? 0 : union.version} ${GothicJS.game}`;
const useless = () => { const all = storage.get("useless", {}); return all.version === VERSION ? all.plugins : {}; };

function setUseless(name, why) {
    const all = { ...useless() };
    if (why === null) delete all[name]; else all[name] = why;
    storage.set("useless", { version: VERSION, plugins: all });
    storage.save();
}

/// A plugin does something when the game asks one of its hooks, or when it works in every frame. One that has drawn nothing in `long`
/// time, and changed nothing of the hero or of the others, does nothing in its frames either.
const doesNothing = (p, long) => p.loaded && runtime.externals.count(p.name) === 0 && !p.patches.some(x => runtime.isServed(x)) &&
    (p.broken || [PRE_LOOP, GAME_LOOP, POST_LOOP].every(id => p.silent.has(id)) || (long && !p.draws && !p.acts));
const SOON = 100, LONG = 3 * 60 * 60, ASKED = 5 * 60 * 60;       // frames

const isOff = name => name === WHEEL ? !wheelWanted() : storage.get("off", []).includes(name);

function setOff(name, off) {
    if (name === WHEEL) { turnWheel(!off); return true; }
    const list = storage.get("off", []).filter(n => n !== name);
    if (off) list.push(name);
    storage.set("off", list);
    if (name in useless()) setUseless(name, null);        // off and on again: it is tried once more
    storage.save();
    if (name !== SPEED) return false;
    speedButton();
    return true;                // it works at once, the mod does not have to start again
}

// The button that makes the game faster, what the mod Fast Forward of Quple does. It is not a plugin, but it stands in the list with them.
// zUtilities has a setting for the same button. How fast it is (1.0x to 3.0x) is in the settings of the touch interface.
const SPEED = "Fast Forward";
const wantsSpeed = () => !isOff(SPEED) || (tools !== null && Number(settingOf(TOOLS_SECTION, "UseTimeMultiplier")) === 1);
// The quick wheel (lib/wheel.js): in the list as well, off until the player turns it on. One setting for this row and for the switch in the settings of New Balance
const WHEEL = "Quick Wheel", WHEEL_SETTING = "bButtonWheel", WHEEL_TITLE = { pl: ["Koło szybkiego wyboru", "przycisk na ekranie i 9 miejsc na rzeczy z ekwipunku"], en: ["Quick wheel", "a button on the screen and 9 places for things of the bag"] };
let wheelOn = null;                     // the search goes through all the settings of the plugins: once, until one of them changes
const wheelWanted = () => { if (wheelOn === null) wheelOn = Number(settingOf("Union", WHEEL_SETTING)) === 1; return wheelOn; };
const turnWheel = on => setSetting(`UNION.${WHEEL_SETTING}`, on ? 1 : 0);
const speedButton = () => { if (typeof touch !== "undefined") touch.fastForward(wantsSpeed()); };

const hex = v => "0x" + v.toString(16).toUpperCase();

/// scripts.watch of the game (lib/hooks.js); false in an older APK
const watchScripts = (name, fn) => typeof scripts !== "undefined" && typeof scripts.watch === "function" ? (scripts.watch(name, fn), true) : false;
/// places.wrap(name, fn): the game asks around a place of the original engine (an older APK has none, or not this one: false)
/// The hooks of the plugins and what the mod itself has to say there share a place (lib/places.js)
const atPlace = createPlaces(typeof places === "undefined" ? null : places, { told: createSlowLog({ log: t => console.log(t) }) });
/// The Chronicles of Myrtana: the program itself repairs their fights, walks, doors and talks. The rules of this module for them stay out there (they
/// get no places, no world and no characters), or two would do the same. The plugins, their hooks, the wheel, the bars and the settings work as everywhere
const RULED = /^(thechroniclesofmyrtana|archolos)/.test(GothicJS.modification || "");
const rulesAt = RULED ? createPlaces(null) : atPlace, ruledWorld = RULED || typeof world === "undefined" ? null : world, ruledNpcs = RULED || typeof npcs === "undefined" ? null : npcs;
// tells from a log which program it is: a new hook may need a place that only a newer one has
if (typeof places !== "undefined") console.log(`the game has ${places.list().length} places for mods`);
if (RULED) console.log("The Chronicles of Myrtana: the rules of the game are left to the program, the plugins work");
globalThis.unionMemory = watchMemory({ Registry: typeof FinalizationRegistry === "undefined" ? undefined : FinalizationRegistry, log: t => console.log(t) });
/// the name of a function of the engine at the address, for the log
const placeName = address => (runtime !== null && runtime.nameOf(address)) || hex(address);

// what the plugins of Union 1.0 give to its core, the numbers are the places in the table of the core, see union.event
const GAME_ENTRY = 0, GAME_INIT = 1, GAME_LOOP = 3, NEW_GAME_BEGIN = 6, NEW_GAME_END = 7, LOAD_GAME_BEGIN = 8, LOAD_GAME_END = 9, LEVEL_BEGIN = 10, LEVEL_END = 11, DEFINE_EXTERNALS = 16, PRE_LOOP = 17, POST_LOOP = 18, APPLY_OPTIONS = 20;
let inWorld = "", initialised = false, optionsChanged = false, menuSeen = false, gameSettings = null;

// which plugin has asked for a setting: {"SECTION.key": name}, `asking` is the one that runs now
const askedBy = new Map();
let asking = "";

/// the state of a plugin from the places of the engine that it has changed
function judge(p) {
    const missing = p.patches.filter(x => !runtime.isServed(x));
    const works = p.patches.length - missing.length;
    const gives = runtime.externals.count(p.name), asked = runtime.externals.used(p.name);
    const off = p.parts ? `\n${p.parts} of its parts are off, the log tells which` : "";
    const functions = gives === 0 ? "" : `, ${gives} functions for the scripts of the game, ${asked} of them were called`;
    if (p.draws || p.acts) { p.state = p.error || p.parts ? "part" : "works"; p.detail = (p.draws ? "draws on the screen" : "changes the game") + functions + off + (p.error ? `\n${p.error}` : ""); return; }
    p.state = p.patches.length === 0 ? "idle" : missing.length === 0 ? "works" : works > 0 || asked > 0 ? "part" : "loaded";
    p.detail = `${works}/${p.patches.length} hooks` + functions + (missing.length > 0 ? ", missing: " + missing.slice(0, 8).map(x => placeName(x[0])).join(", ") : "") +
        off + (p.error ? `\n${p.error}` : "");
}

/// All the hooks of the plugins in the log, once and in the world: before it not every place of the game is known. The state shows only the
/// first ones. tools/union/missing.py makes the list of what is missing of it
function listHooks() {
    for (const p of plugins) {
        if (!p.loaded || p.patches.length === 0 || p.listed === p.patches.length) continue;
        p.listed = p.patches.length;
        const missing = p.patches.filter(x => !runtime.isServed(x)).length;
        console.info(`${p.name}: the game reaches ${p.patches.length - missing} of the ${p.patches.length} hooks`);
        for (const line of hookLines(p.name, p.patches, x => runtime.isServed(x))) console.info(line);
    }
}

/// The functions inside of a plugin that have failed: it goes on without them. The log tells every one once
let failures = 0;
function lookForFailures() {
    if (!union.failures) return;
    for (const f of union.failures(failures)) {
        ++failures;
        const p = plugins.find(x => x.name === f.plugin);
        console.warn(`${f.plugin}: a part of it is off, ${f.place}: ${f.why}`);
        if (p === undefined) continue;
        p.parts = (p.parts || 0) + 1;
        if (runtime !== null) runtime.views.partOff(p.name);
        judge(p);
    }
}

// what the plugins count for the characters (the attacks of the bosses) goes on between their turns, see lib/stopwatches.js
const stopwatches = createStopwatches({ union: typeof union === "undefined" ? null : union, log: t => console.warn(t) });
const addresses = createEngineAddresses({ union: typeof union === "undefined" ? null : union, gothic: GothicJS.game, keep: { get: () => storage.get(ADDRESSES, null), set: all => { storage.set(ADDRESSES, all); storage.save(); } }, log: t => console.log(t) });

/// an event for all plugins; the ones without a function for it are not asked again
function send(id, people = true) {
    for (const p of plugins) {
        if (!p.loaded || p.broken || p.silent.has(id)) continue;
        try {
            const drawn = runtime.views.count, acts = runtime.acts();
            asking = p.name;
            runtime.views.by(p.name);
            runtime.symbols.pull(people);
            const patches = union.event(p.name, id);
            runtime.symbols.push();
            lookForFailures();
            if (!p.draws && runtime.views.count > drawn) { p.draws = true; judge(p); report(); }
            if (!p.acts && runtime.acts() > acts) { p.acts = true; judge(p); report(); }
            if (patches === null) { p.silent.add(id); continue; }
            if (patches.length > 0) { p.patches.push(...patches); runtime.hooks.refresh(); judge(p); }
        } catch (e) {
            runtime.symbols.restore();
            p.silent.add(id);
            if (id === GAME_INIT) p.broken = true;      // it has not made its things: nothing more can work
            if (id === GAME_INIT || id === GAME_LOOP) runtime.views.hide(p.name);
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
    wantedKeys.clear();
    wheelOn = null;
    if (runtime !== null) runtime.options.changed(id);
    storage.set("settings", all);
    storage.save();
    const placed = placeOfSetting(id);
    if (placed !== null) barPlaces.forget(...placed);
    if (tools !== null) { tools.apply(); speedButton(); }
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
    print: line => screen.print(line),
    size: () => typeof screen === "undefined" ? { width: 800, height: 600, gap: null } : screen.size(),
    textSize: (text, font) => typeof screen === "undefined" ? { width: text.length * 90, height: 230 } : screen.textSize(text, font),
    /// the pictures that are drawn soon are read in the background
    get preload() { return typeof screen !== "undefined" && typeof screen.preload === "function" ? names => screen.preload(names) : undefined; },
    /// the app draws a thing as the bag shows it (`model` of screen.draw)
    get models() { return typeof screen !== "undefined" && screen.models === true; }
};

// the .d of System/Autorun, once each (the file in the folder wins over the one in a volume)
const sources = () => {
    if (typeof union === "undefined") return [];
    const seen = new Set();
    return union.scripts().filter(s => s.name.toUpperCase().endsWith(".D") && !seen.has(s.name.toUpperCase()) && seen.add(s.name.toUpperCase()))
        .map(s => ({ ...s, text: (typeof union.text === "function" && s.path ? union.text(s.path) : union.source(s.name)) || "" }));
};

// The scripts of zParserExtender (System/Autorun) and the patches of Ninja: compiled into the parsers of the game when it loads
// them, as Union does on the PC (lib/autorun.js). They stand in the list of the plugins as one row, off: the scripts of the game
// stay as they are.
// The .patch files of Union go into the program of the game in the memory of the DLL plugins (lib/unionpatch.js), in the same row.
const SCRIPTS = "Scripts";
let autorun = null, patched = [];
let wispNames = [];                                      // where the scripts have the names of the rare plants (lib/wispsight.js)
// the rules of the game of the .patch files (DAM_DEX_OwnerGuild, STR_CROSSBOW of New Balance), see lib/patchrules.js
const patchRules = createPatchRules({ log: t => console.log(t) });

/// the .patch files: read at the start, their data written when the program of the game is there for the DLL plugins
const patchFiles = ready => {
    if (!isOff(SCRIPTS)) { patched = applyPatches({ union, game: GothicJS.game, ready, log: t => console.log(t) }); patchRules.set(patched.rules); }
    scriptsState();
};

function startScripts() {
    if (typeof union === "undefined" || typeof parser === "undefined" || typeof union.ninja !== "function") return;
    autorun = createAutorun({ union, log: t => console.log(t), onScript: (e, sc) => { patchRules.scan(e, sc); instanceVars.scan(e, sc); if (e.name === "GAME") wispNames = shownNames(sc); }, own: (e, sc) => { if (e.name !== "GAME") return ""; if (lego.scan(sc)) return RULED ? [wheelScript(sc)] : [wheelScript(sc), wayScript(sc)]; watchAttitudes(); return [wheelScript(sc), itemScript(sc), effectScript(sc), callScript(sc), summonScript(sc), nbScript(sc), toolScript(sc), nakedScript(sc), lockScript(sc), humanGuilds(sc), wayScript(sc), falls === null ? "" : falls.script(sc)]; } });
    // the patches in System/ of a volume are found by the mod too (the program of 0.9.8 does not list them)
    if (!autorun.any() && union.patches().length === 0 && applyPatches({ union, game: GothicJS.game, ready: false }).length === 0) autorun = null;
    if (autorun !== null) plugins.push({ name: SCRIPTS, where: "", state: "loaded", detail: "zParserExtender and Ninja: they are compiled into the scripts when a game starts or is loaded.", own: true, patches: [], loaded: false, silent: new Set(), error: "" });
    if (autorun !== null) patchFiles(false);
    // the wheel works without plugins too, and with the row Scripts off
    const wheelOnly = createAutorun({ union: { scripts: () => [], ninja: () => [], setting: () => null }, log: t => console.log(t), own: (e, sc) => e.name === "GAME" ? wheelScript(sc) : "" });
    events.on("parser", e => {
        if (autorun === null || isOff(SCRIPTS)) {
            try { if (e.name === "GAME" && wheelWanted()) wheelOnly.onParser(e, parser); }
            catch (err) { console.warn(`the wheel is not in the scripts: ${err === null ? "the memory of the mods is full" : err.message || err}`); }
            return;
        }
        // nothing of a handler that stops goes in: the scripts of the game stay as they are
        try { autorun.onParser(e, parser); }
        catch (err) { autorun.failed(e, err); }
        finally { scriptsState(); }
    });
}

/// the row of the scripts in the list of the plugins: what was compiled and what not
function scriptsState() {
    const row = plugins.find(p => p.name === SCRIPTS);
    if (row === undefined || autorun === null) return;
    const all = autorun.results(), count = s => all.filter(r => r.state === s).length + patched.filter(r => r.state === s).length;
    // a patch in part has done something: the row is "failed" only when nothing has
    const compiled = count("compiled") + count("applied"), part = count("part"), failed = count("failed");
    if (all.length === 0 && patched.every(r => r.state === "waiting" || r.state === "skipped")) return;
    row.state = failed + part === 0 && compiled > 0 ? "works" : compiled + part > 0 ? "part" : failed > 0 ? "failed" : "idle";
    row.detail = [autorun.summary(), ...all.map(r => `${r.kind} ${r.name} (${r.parser}): ${r.state}${r.detail ? ", " + r.detail : ""}`),
        ...patched.map(r => `patch ${r.name}: ${r.state}${r.detail ? ", " + r.detail : ""}`)].filter(x => x).join("\n");
}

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

/// the player, null: there is no world
const hero = () => typeof player !== "undefined" && player.valid !== false ? player : null;

/// The pictures in the slots of the bags: the game keeps one list of a mod, here several parts of it have their own (inventory.icons)
const bagPictures = new Map();
const picturesFor = part => list => { bagPictures.set(part, list || []); inventory.icons([...bagPictures.values()].flat()); };
const bagsFor = part => typeof inventory === "undefined" ? undefined : Object.create(inventory, { icons: { value: picturesFor(part) } });

/// What the mod takes for the hero itself (a wisp brings it) is not the hero who bends down for a thing: the hooks of oCNpc::DoTakeVob are not asked
let fetching = false, fetchPlace = false;
function fetched(fn) {
    if (!fetchPlace) { fetchPlace = true; atPlace.first("oCNpc::DoTakeVob", () => fetching ? PLAIN : undefined); }
    const before = fetching;
    fetching = true;
    try { return fn(); } finally { fetching = before; }
}
const firstCreature = () => { const n = number("GIL_SEPERATOR_HUM"); return n === null ? 16 : n; };

/// the helmet and the trophy of the hero (lib/worn.js), only with the plugins that run as DLL: the places of the game are as they were without them
const worn = typeof scripts === "undefined" || typeof savegame === "undefined" ? null : createWorn({
    hero, scripts, savegame, call: createScriptCalls({ scripts, log: t => console.warn(t) }), itemData: () => runtime === null ? null : runtime.itemData,
    pictures: typeof inventory === "undefined" || typeof inventory.icons !== "function" ? undefined : picturesFor("worn"),
    exists: name => typeof screen !== "undefined" && typeof screen.hasImage === "function" && screen.hasImage(name), trophy: () => number("ITEM_TROPHY"), settled: () => !isGameMade(),
    creature: h => isChanged(h, firstCreature()), variable: name => number(name), log: t => console.log(t),
    light: createWornLight({ hero, effects: typeof effects === "undefined" || typeof effects.info !== "function" ? null : effects, log: t => console.log(t), effectOf(instance) {
        const data = runtime === null ? null : runtime.itemData, s = scripts.symbol(instance), read = data && s ? data.of(s.index) : null, field = read ? read.fields.find(f => f.field === "EFFECT") : undefined;
        return read === null ? null : field === undefined ? "" : field.text;
    } })
});
/// what the plugins cost, for the log (lib/measure.js)
const measure = createMeasure({ union: typeof union === "undefined" ? null : union, log: t => console.log(t),
    fights: () => { const h = hero(); return h !== null && h.weaponState !== 0; }, nameOf: functionNames(GothicJS.game) });
/// the helmets of the others (lib/npchelmets.js): a helmet does not take the armor of a skeleton or a paladin off
const npcHelmets = worn === null || typeof npcs === "undefined" ? null : createNpcHelmets({
    npcs, call: createScriptCalls({ scripts, log: t => console.warn(t) }), scripts, savegame, itemData: () => runtime === null ? null : runtime.itemData, world: () => inWorld, log: t => console.log(t)
});
let asksWorn = false;
function keepsPlaces() {
    if (asksWorn || worn === null) return;
    asksWorn = true;
    const ask = method => (self, args) => {
        if (runtime === null) return undefined;
        try { return !isGameMade() ? worn[method](self, args) : method === "equipItem" ? worn.making(self, args) : undefined; } catch (e) { console.warn(`what the hero wears: ${e.message}`); return undefined; }
    };
    atPlace.first("oCNpc::Equip", ask("equip"));
    const askHero = ask("equipItem");
    atPlace.first("oCNpc::EquipItem", (self, args) => {
        if (runtime !== null && npcHelmets !== null) try { if (npcHelmets.equipItem(self, args) === 1) return 1; } catch (e) { console.warn(`the helmet of a character: ${e.message}`); }
        return askHero(self, args);
    });
    atPlace.first("oCNpc::CopyTransformSpellInvariantValuesTo", self => {
        if (runtime !== null && self !== null && self.isPlayer === true) try { worn.turns(); } catch (e) { console.warn(`what the hero wears: ${e.message}`); }
        return undefined;
    });
}

/// what the hooks of the plugins do in the model and the views of the old engine, made here for this game (`made` of lib/hooks.js)
const optionOf = (section, key, normal = 0) => runtime === null ? normal : Number(runtime.options.own(section, key, normal)) || 0;
const picturesOfGame = name => typeof screen !== "undefined" && typeof screen.hasImage === "function" && screen.hasImage(name);
/// the numbers of the bars, the health over the name and the middle of the screen of the one who aims, for all plugins that ask for them
const bars = createBars({ screen: typeof screen === "undefined" ? null : screen, symbol: name => typeof world === "undefined" ? null : world.symbol(name),
    aiming: () => typeof focus !== "undefined" && typeof focus.aiming === "function" && focus.aiming() });
/// the bars of the hero at the places that the player gives them (lib/barplace.js), the text over a bar as in the plugin
const STAMINA_NAME = { pl: "Wytrzymałość", en: "Stamina" };
function staminaText({ value, max }) {
    if (!isOn(BAR_SETTINGS.digits) || askedOption("AST", "bHideBarsTextValues")) return "";
    return `${askedOption("AST", "bHideBarsText") ? "" : `${STAMINA_NAME[language] || STAMINA_NAME.en}: `}${value}/${max}`;
}
const barPlaces = createBarPlaces({
    screen: typeof screen === "undefined" ? { size: () => display.size(), textSize: (t, f) => display.textSize(t, f), hasImage: () => false } : screen, hero: () => hero(), language: () => language, log: t => console.log(t),
    keep: { get: () => storage.get("bars", {}), set: all => { storage.set("bars", all); storage.save(); if (bar !== null) bar.apply(); } }, xp: { place: () => bar === null ? null : bar.place(), parts: () => bar === null ? null : bar.parts() }, stamina: { first: () => runtime === null ? null : statusBars.first(), place: () => statusBars.place() },
    caption: b => b.id === "stamina" ? staminaText(b) : bars.caption(b), scale: bars.scale,
    off: () => !!askedOption("AST", "bHideStatusBars"), able: () => movesBars(), close: typeof menu !== "undefined" && typeof menu.close === "function" ? () => menu.close() : null
});
const barHud = typeof hud === "undefined" ? null : bars.hud(barPlaces.hud(hud)), aimRules = typeof rules === "undefined" ? null : bars.rules(rules);
const made = { aim: createAimWalk({ hero, rules: aimRules, setting: optionOf, exists: picturesOfGame, tint: bars.tint, log: t => console.warn(t) }),
    steps: createSideSteps({ hero, log: t => console.warn(t) }),
    hits: createSureHits({ rules: aimRules, word: at => union.u32(at), game: GothicJS.game, log: t => console.log(t) }) };
if (typeof hud !== "undefined" && typeof inventory !== "undefined" && typeof focus !== "undefined")
    made.signs = createItemSigns({ game: { hud, inventory: bagsFor("signs"), savegame, screen, focus, get player() { return hero(); } }, setting: optionOf, others: () => ({ labels: tools !== null, frames: addons.some(a => a.file === "ZMARKITEMS.DLL") }), log: t => console.warn(t) });
/// what a plugin shows with the one in the focus and with the bars of the hero. A setting that no plugin has asked for is null
const askedOption = (section, key) => runtime === null ? null : runtime.options.current(section, key);
if (typeof hud !== "undefined") {
    made.focus = createFocusInfo({ game: { hud: barHud, rules: typeof rules === "undefined" ? null : rules, get player() { return hero(); } }, setting: askedOption, drawn: () => tools !== null, hasImage: picturesOfGame,
        npcVar: (who, index) => runtime === null ? 0 : Number(runtime.externals.run(NPC_VAR, [who, index])) || 0, language: () => language, log: t => console.log(t) });
    events.on("hud:focus", made.focus.focus);
}
if (made.signs !== undefined) {
    events.on("hud:label", made.signs.label);
    events.on("player:use", e => made.signs.used(e.function));
    events.on("inventory:change", made.signs.changed);
    events.on("inventory:select", made.signs.selected);
}

const symbol = name => typeof world === "undefined" ? null : world.symbol(name);

function startWisp() {
    const p = plugins.find(x => x.name.toUpperCase() === WISP);
    if (p === undefined || isOff(p.name)) return;
    p.own = true;
    if (typeof effects === "undefined") { p.state = "old"; return; }        // a newer zip of the mod in an older program
    p.state = "works";
    p.detail = "made by this mod with the settings and the scripts of the plugin";
    wisp = createWisp({ game: { effects, items, screen, world, player }, value: settingOf, seen, sources, language: () => language, log: t => console.warn(t), humans: firstCreature, fetch: fetched });
}

function startTools() {
    const p = plugins.find(x => x.name.toUpperCase() === TOOLS);
    if (p === undefined || isOff(p.name)) return;
    p.own = true;
    if (typeof hud === "undefined") { p.state = "old"; return; }
    p.state = "works";
    p.detail = "made by this mod with the settings and the pictures of the plugin";
    tools = createTools({ game: { hits: fn => atPlace.first("oCNpc::OnDamage", self => { fn(self); return undefined; }), hud: barHud, savegame, screen, world, player, npcs, effects, touch, inventory: typeof inventory === "undefined" ? undefined : inventory }, gothic: GothicJS.game, value: settingOf, seen, language: () => language, log: t => console.warn(t) });
    events.on("hud:focus", tools.focus);
    events.on("hud:label", tools.label);
    events.on("combat:damage", tools.damage);
    events.on("player:use", e => tools.used(e.function));
    events.on("save:quick", tools.quickSave);
    events.on("load:quick", tools.quickLoad);
    events.on("world:change", tools.newGame);
}

/// Before 0.7.3 the level and the points stood over the bar on a phone, and the players moved them onto it by hand. They are there
/// now by themselves, so the old places are forgotten once.
function forgetOldPlaces() {
    if (GothicJS.platform !== "android" || storage.get("xpbar places", 0) === 1) return;
    const moved = /^UNION_XP_BAR\.(LEVELPOSX|LEVELPOSY|LEVELPOINTSPOSX|LEVELPOINTSPOSY)$/i;
    storage.set("settings", Object.fromEntries(Object.entries(settings()).filter(([id]) => !moved.test(id))));
    storage.set("xpbar places", 1);
    storage.save();
}

function startXpBar() {
    const p = plugins.find(x => x.name.toUpperCase() === XP_BAR);
    if (p === undefined || isOff(p.name)) return;
    p.own = true;
    p.state = "works";
    p.detail = "made by this mod with the settings and the pictures of the plugin";
    forgetOldPlaces();
    bar = createXpBar({
        display, seen, own: barPlaces.own,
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
    events.on("inventory:close", bags.closed);
    events.on("inventory:key", bags.key);
    events.on("inventory:find", bags.find);
    events.on("inventory:item", bags.item);
    events.on("inventory:paint", bags.paint);
    events.on("world:change", bags.newGame);
}

/// the objects that came with a newer program than the first ones
const has = { rules: typeof rules !== "undefined", focus: typeof focus !== "undefined", tts: typeof tts !== "undefined", music: typeof music !== "undefined" && typeof places !== "undefined" };

function startAddons() {
    for (const def of ADDONS) {
        const p = plugins.find(x => x.name.toUpperCase() === def.file);
        if (p === undefined || isOff(p.name)) continue;
        p.own = true;
        if (!has[def.needs] || !has.rules) { p.state = "old"; continue; }
        try {
            const settings = createSettings({ defaults: def.defaults, value: settingOf, seen });
            const game = { rules: aimRules, around: atPlace.around, npcs: typeof npcs === "undefined" ? null : npcs, focus, tts: has.tts ? tts : null, effects, inventory: bagsFor(def.file), items, savegame, screen, world, player, input, touch,
                music: has.music ? music : null, camera: typeof camera === "undefined" ? null : camera, scripts: sources };
            const run = def.create({ game, gothic: GothicJS.game, settings, language: () => language, say: t => screen.print(t), log: t => console.log(t) });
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
}

/// the bars that the scripts show with the functions of a plugin (the stamina), see lib/statusbars.js
const BAR_SETTINGS = { bar: "bStaminaBar", digits: "bStaminaDigits" };
const isOn = key => { const v = settingOf("Union", key); return v === null || v === undefined || Number(v) !== 0; };
const statusBars = createStatusBars({ display, player: () => hero(), under: () => bar !== null, wanted: () => isOn(BAR_SETTINGS.bar) && !askedOption("AST", "bHideStatusBars"), own: barPlaces.stamina.own, write: barPlaces.stamina.write });
const BAR_LABELS = {
    pl: { bar: ["Pasek wytrzymałości", "pasek, który pokazują skrypty moda"], digits: ["Podpis paska wytrzymałości", "ile zostało i ile jest najwięcej"] },
    en: { bar: ["Bar of the stamina", "the bar that the scripts of the mod show"], digits: ["Text of the bar of the stamina", "what is left and the most of it"] }
};
const barRows = name => name.toUpperCase() !== "UNION_ABI.DLL" ? [] : Object.entries(BAR_LABELS[language] || BAR_LABELS.en).map(([id, [label, hint]]) => (
    { id: `status ${id}`, type: "switch", label, hint, value: isOn(BAR_SETTINGS[id]), items: language === "pl" ? ["nie", "tak"] : ["no", "yes"] }));
events.on("world:change", () => { statusBars.newGame(); barPlaces.newGame(); });
/// the window of the bars needs a finger. The plugin with "Ustawienia gry" has the row for it, and its key
const movesBars = () => gameSettings !== null && typeof touch !== "undefined" && typeof touch.pointer === "function";
const gameGoes = () => typeof world !== "undefined" && world.name() !== "" && !(world.isPaused && world.isPaused());
// the objects of the world and the dialogs that the functions of a plugin change (lib/worldvobs.js)
const worldVobs = createWorldVobs({
    world: typeof world === "undefined" ? null : world, scripts: typeof scripts === "undefined" ? null : scripts,
    savegame: typeof savegame === "undefined" ? { get: (k, normal) => normal, set() { } } : savegame, hero, number: name => number(name), log: t => console.warn(t)
});
// who goes with a boat or a lift (lib/movers.js), and what the original engine does at a trigger, a point and another world (lib/engineways.js)
const movers = createMovers({
    world: ruledWorld, npcs: ruledNpcs, around: rulesAt.around, hero, number: name => number(name), log: t => console.log(t)
});
createEngineWays({ around: rulesAt.around, world: ruledWorld, number: name => number(name), log: t => console.log(t) });
// a guide that waits for the hero (lib/guides.js), the bosses that no blow throws, the traps and the focus of a fight (lib/hitrules.js)
const pluginsRun = () => runtime !== null && inWorld !== "", ruleCall = typeof scripts === "undefined" ? () => undefined : createScriptCalls({ scripts, log: t => console.warn(t) });
const guides = createGuides({
    npcs: ruledNpcs, world: ruledWorld, first: rulesAt.first, hero, call: ruleCall, ready: () => pluginsRun() && !lego.has(), log: t => console.log(t)
});
// the mages at the ritual of the Eye of Innos (lib/ritual.js), the ghosts that walk to Raven at the end of his fight (lib/ravenghosts.js)
const ritual = createRitual({ before: rulesAt.before, ready: () => pluginsRun() && !lego.has(), log: t => console.log(t) });
const ravenGhosts = createRavenGhosts({ npcs: ruledNpcs, number: name => number(name), ready: () => pluginsRun() && !lego.has() && gameGoes(), log: t => console.log(t) });
// the rings of teleportation and the sleeping bag: used, not put on (lib/usedjewels.js)
createUsedJewels({ before: rulesAt.before, around: rulesAt.around, call: ruleCall, symbol: name => symbol(name), ready: () => pluginsRun() && !lego.has(), log: t => console.log(t) });
createHitRules({ around: rulesAt.around, own: rulesAt.own, number: name => number(name), call: ruleCall, ready: pluginsRun, gothic: GothicJS.game, log: t => console.log(t) });
// a low animal sees the hero from the top of its body, not from the head at the ground (lib/sight.js)
createSight({ around: rulesAt.around, first: rulesAt.first, ray: typeof world === "undefined" || typeof world.ray !== "function" ? null : (...a) => world.ray(...a), log: t => console.log(t) });
// a blow reaches the body of the other one, as in the original (lib/fightreach.js); the hooks of the plugins have their own answer
createFightReach({ own: rulesAt.own, gothic: GothicJS.game, ready: () => runtime === null, log: t => console.log(t) });
// the characters at their way points (lib/waypoints.js): on the floor of the house, and turned as the point says
const wayPoints = createWayPoints({ npcs: ruledNpcs, world: ruledWorld, around: rulesAt.around, hero, call: ruleCall, log: t => console.log(t) });
events.on("world:change", wayPoints.newGame);
// between its blows an animal stands or turns, it does not jump away every time (lib/fightmoves.js)
createFightMoves({ around: rulesAt.around, gothic: GothicJS.game, log: t => console.log(t) });
/// a character in a fight that gets another enemy begins its state again (lib/newtarget.js); not where the scripts have hooks of their own (LeGo)
const newTarget = createNewTarget({ watch: watchScripts, symbol: i => scripts.symbol(i), call: ruleCall, on: () => pluginsRun() && !lego.has(), log: t => console.log(t) });
events.on("world:change", newTarget.newGame);
/// what the instance functions tell the plugins, for the characters of a savegame that does not have it (lib/instancevars.js)
const instanceVars = createInstanceVars({
    symbol: i => scripts.symbol(i), value: (s, at) => { if (s.type === 3) return scripts.text(s.index, at); const v = world.symbol(s.name, at); return v === null ? 0 : v.value; },
    run: (name, args) => runtime.externals.run(name, args), savegame: typeof savegame === "undefined" ? { get: (k, normal) => normal, set() { } } : savegame, everyone: () => npcs.nearby(1e9), worldName: () => world.name(), log: t => console.log(t)
});
/// The hero goes to another world, the old one is there for the last time: the plugins tell their scripts so (RX_OnChangeLevel_Begin of New Balance
/// takes the pirates out of the West Coast here). An older program does not say it, then they get it when the new world is there
let toldLeave = false;
atPlace.own("oCGame::ChangeLevel", (self, [zen, point]) => {
    if (runtime === null || inWorld === "" || !initialised || !refresh(0)) return undefined;
    toldLeave = true;
    console.log(`${inWorld} -> ${zen} ${point}: the plugins are told`);
    send(LEVEL_BEGIN);
    runtime.remembered.keep();
    return undefined;
});
/// what the plugins keep with the characters (lib/remembered.js) goes into the savegame with the rest of the mod
atPlace.first("CGameManager::Write_Savegame", () => { if (runtime !== null && inWorld !== "" && initialised) runtime.remembered.keep(); return undefined; });

/// how large the window of the statistics is (lib/statwindow.js)
const statWindow = createStatWindow({ value: settingOf, set: values => { for (const [key, v] of Object.entries(values)) setSetting(`UNION.${key}`, v); } });

/// the buttons for the keys of the plugins (lib/hotkeys.js); the player may turn each of them off
const HOTKEYS = "KEYS", NB = "NB", HOTKEY_SETTINGS = { sprint: "bButtonSprint", nb: "bButtonNB", summons: "bButtonSummons", combo: "bButtonCombo", skip: "bButtonSkip" };
const wantedKeys = new Map();           // the search goes through all the settings of the plugins: once, until one of them changes
const hotkeyWanted = name => {
    if (!wantedKeys.has(name)) { const v = settingOf("Union", HOTKEY_SETTINGS[name]); wantedKeys.set(name, v === null || v === undefined || Number(v) !== 0); }
    return wantedKeys.get(name);
};
/// a modification that does the scenes itself with LeGo (lib/lego.js): the rules that the mod makes around the plugins are not for it
const lego = createLego({ find: name => scriptsOf().symbol(name), ready: () => typeof world !== "undefined" && world.name() !== "", log: t => console.log(t) });
/// the camera and the pace of the characters with the plugins
function pluginRules(on) { quicker(on); cameraOn(on); }
/// the characters far from the hero (lib/farnpcs.js), also in a modification with LeGo and without a plugin that runs
const farNpcs = createFarNpcs({ world: typeof world === "undefined" ? null : world, camera: typeof camera === "undefined" ? null : camera, hero, value: settingOf, log: t => console.log(t) });
/// how far the world and the characters are drawn (lib/drawdistance.js), in every game
const drawDistance = createDrawDistance({ world: typeof world === "undefined" ? null : world, value: settingOf, set: (id, v) => setSetting(id, v), log: t => console.log(t) });
drawDistance.apply();
/// the brightness of the picture (lib/picture.js), the trails of the weapons (lib/trails.js) and the steps in a fight (lib/partialfocus.js)
const look = createPicture({ world: typeof world === "undefined" ? null : world, value: settingOf, set: (id, v) => setSetting(id, v), trails: () => trails.able });
look.apply();
const trails = createTrails({
    effects: typeof effects === "undefined" ? null : effects, own: atPlace.own, hero, wanted: look.hasTrails, ready: () => inWorld !== "" && (runtime !== null || lego.has()), log: t => console.log(t)
});
const partialFocus = createPartialFocus({
    rules: typeof rules === "undefined" ? null : rules, value: settingOf, set: (id, v) => setSetting(id, v), able: typeof world !== "undefined" && typeof world.setBrightness === "function"
});
partialFocus.apply();
events.on("net:connect", () => farNpcs.player(1));
events.on("net:disconnect", () => farNpcs.player(-1));

const number = name => { const s = typeof world === "undefined" ? null : world.symbol(name); return s === null || s === undefined || s.value === undefined ? null : s.value; };
/// for the log: what the plugins look at before they open a window with a key, and who has asked for the key
function whyClosed() {
    const r = runtime === null ? null : runtime.pointer.report(), h = hero();
    const key = r === null ? "" : `the loop asked for it ${r.asked} times and got it ${r.seen} times${r.used ? ", it was used up" : ""}${r.hidden.length > 0 ? `; kept from ${r.hidden.join(", ")}` : ""}; the loop asked for ${r.keys.length === 0 ? "no key" : r.keys.map(nameOfKey).join(", ")}`;
    const game = runtime === null || !runtime.gameState ? "" : runtime.gameState();
    return [key, ["RX_FMODE", "ISOLDSNC", "ISFULLSNC"].map(n => `${n} ${number(n)}`).join(", "), game, h === null ? "no hero" : `${h.instance}${h.talking ? ", talks" : ""}, state ${h.state}, ${(h.animation ? h.animation() || [] : []).map(a => a[0]).join(" + ")}`].filter(t => t !== "").join("; ");
}
const hotkeys = typeof touch === "undefined" || !touch.buttons ? null : createHotkeys({
    setting: key => runtime === null ? undefined : runtime.options.find(HOTKEYS, key),
    press: keys => runtime.pointer.press(keys, key => runtime.hooks.key(key)), quiet: keys => runtime.pointer.press(keys, () => { }, true),
    hasWindow: () => runtime !== null && runtime.views.hasWindow(), why: () => whyClosed(),
    bound: () => runtime === null ? [] : runtime.options.list().filter(o => o.section.toUpperCase() === HOTKEYS).map(o => [o.key, runtime.options.find(HOTKEYS, o.key) ?? o.normal]),
    call: (name, ...args) => { try { return scriptsOf().call(name, ...args); } catch (e) { console.warn(`${name}: ${e.message}`); return undefined; } },
    has: name => scriptsOf().symbol(name) !== null,
    variable: number, hero, around: radius => typeof npcs === "undefined" ? [] : npcs.nearby(radius),
    focus: () => { const f = typeof focus === "undefined" ? null : focus.get(); return f && f.kind === "npc" && f.npc && !f.npc.dead ? f.npc : null; },
    attack(c, target) {
        const s = scriptsOf(), other = s.instance("OTHER"), humans = number("GIL_SEPERATOR_HUM");
        try { s.call(c.guild < (humans === null ? 16 : humans) ? "UNION_ATTACK" : "UNION_ATTACK_BEAST", c, target); }
        catch (e) { console.warn(`the attack of ${c.name}: ${e.message}`); }
        if (other) s.instance("OTHER", other);
    },
    hold: typeof input !== "undefined" && typeof input.hold === "function" ? (control, on) => input.hold(control, on) : null,
    language: () => language, say: t => screen.print(t), phone: GothicJS.platform === "android", wanted: hotkeyWanted, log: t => console.log(t)
});
/// the locks that the hero opens with his strength, a rune or many lockpicks: the action at a chest presses the key of the plugin (lib/locks.js)
const locks = typeof focus === "undefined" || typeof scripts === "undefined" ? null : createLocks({
    setting: key => runtime === null ? undefined : runtime.options.find(HOTKEYS, key), press: keys => runtime.pointer.press(keys, key => runtime.hooks.key(key)),
    isAsked: key => runtime.pointer.isAsked(key), keysOf: text => combinationOf(text, GothicJS.platform === "android"), focus, hero, variable: number, has: name => scriptsOf().symbol(name) !== null,
    call: (name, ...args) => { try { return scriptsOf().call(name, ...args); } catch (e) { console.warn(`${name}: ${e.message}`); return undefined; } }, log: t => console.log(t)
});
if (locks !== null) atPlace.own("oCMobLockable::Interact", () => runtime !== null && inWorld !== "" && locks.action() ? 1 : undefined);
/// AI_UseMob with a state that the mob does not have (lib/mobstates.js)
createMobStates({ around: rulesAt.around, log: t => console.log(t) });
/// a character without room at its bench or bed does not try it in every frame (lib/mobtries.js)
createMobTries({ first: rulesAt.first, log: t => console.log(t) });
// the parts of a mover are where it is after a savegame was loaded (lib/moverparts.js)
createMoverParts({ around: rulesAt.around, log: t => console.log(t) });
/// a door that the hero tries: the log tells every step of it (lib/doors.js)
const doors = RULED || typeof world === "undefined" || typeof world.vob !== "function" || typeof focus === "undefined" ? null : createDoors({
    around: atPlace.around, own: atPlace.own, ray: typeof world.ray === "function" ? (...a) => world.ray(...a) : null, hero, door: (x, y, z, radius) => world.vob({ x, y, z, radius }), focus: () => focus.get(), mobOf: h => h.compatibilityState.mob || "", count: (h, thing) => h.itemCount(thing),
    picks: h => ({ talent: h.talent(number("NPC_TALENT_PICKLOCK") || 5), tools: h.itemCount("ITKE_LOCKPICK") + h.itemCount("ITKELOCKPICK") }), log: t => console.log(t)
});
/// the windows of the plugins that a key opens: the button of the game "character" opens the one of a mod (the statistics of New Balance)
const windows = createWindows({
    setting: key => runtime === null ? undefined : runtime.options.find(HOTKEYS, key), press: keys => runtime.pointer.press(keys, () => { }),
    has: name => scriptsOf().symbol(name) !== null, drawn: () => runtime.views.drawn(), phone: GothicJS.platform === "android", log: t => console.log(t)
});
/// the help of New Balance: a tap on its text in the corner opens it (lib/helpwindow.js)
const helpWindow = createHelpWindow({
    text: name => { const s = scriptsOf(); return s.symbol(name) === null ? null : s.text(name); }, press: keys => runtime.pointer.press(keys, () => { }),
    setting: key => runtime === null ? undefined : runtime.options.find(HOTKEYS, key), phone: GothicJS.platform === "android", ready: () => gameGoes(),
    allowed: () => number("RX_XARDASFIRSTDIALOG") !== 0, close: typeof menu !== "undefined" && typeof menu.close === "function" ? () => menu.close() : null, log: t => console.log(t)
});
events.on("world:change", () => { windows.newGame(); helpWindow.newGame(); if (locks !== null) locks.newGame(); });
/// their switches are with the plugin that has the keys
const HOTKEY_LABELS = {
    pl: { sprint: ["Przycisk: bieg", "sprint moda na ekranie dotykowym"], nb: ["Przycisk: NB", "okno New Balance: styl walki, amunicja, mikstury, celowanie, narzędzia, przepisy, ognik, druid"], summons: ["Przycisk: stwory", "rozkazy dla przywołańców, widać go tylko przy żywych stworach"], combo: ["Przycisk: combo", "jedno kliknięcie: krok w lewo i cios, gdy broń jest w ręku"], skip: ["Przycisk: pomiń", "rejs łodzią i inne sceny, które mod pozwala pominąć"] },
    en: { sprint: ["Button: sprint", "the sprint of the mod on a touch screen"], nb: ["Button: NB", "the window of New Balance: style of fighting, ammunition, potions, targeting, tools, recipes, the wisp, druid"], summons: ["Button: summons", "the orders for the summoned creatures, only while there are some"], combo: ["Button: combo", "one tap: a step to the left and a blow, with a weapon in the hand"], skip: ["Button: skip", "the voyage and the other scenes that the mod lets you leave out"] }
};
const hotkeyRows = name => hotkeys === null || name.toUpperCase() !== "UNION_ABI.DLL" ? [] : Object.entries(HOTKEY_LABELS[language] || HOTKEY_LABELS.en).map(([id, [label, hint]]) => (
    { id: `hotkey ${id}`, type: "switch", label, hint, value: hotkeyWanted(id), items: language === "pl" ? ["nie", "tak"] : ["no", "yes"] }));

if (hotkeys !== null) events.on("world:change", () => hotkeys.newGame());
/// A savegame from before an update of the modification (lib/savesymbols.js). It needs no plugin
const saved = typeof parser === "undefined" ? null : createSaveSymbols({ log: t => console.log(`[save] ${t}`) });
if (saved !== null) {
    events.on("save:symbols", e => saved.match(e, parser));
    events.on("save:lost", saved.lost);
}

/// The quick wheel (lib/wheel.js). It needs no plugin. What lies on it is kept for each modification: their things have other names
const modification = () => storage.get("modification", GothicJS.game);
events.on("parser", e => { if (e.name === "GAME") storage.set("modification", `${GothicJS.game} ${String(e.mod || "").toUpperCase()}`.trim()); });
const wheel = typeof touch === "undefined" || !touch.buttons || typeof screen === "undefined" || typeof focus === "undefined" ? null : createWheel({
    screen, hero, bag: () => wornFocus.items(true), language: () => language, say: t => screen.print(t), wanted: wheelWanted, log: t => console.log(t),
    indexOf: name => { const s = scriptsOf().symbol(name); return s === null || s === undefined ? null : s.index; },
    call: (name, ...args) => { try { return scriptsOf().symbol(name) === null ? undefined : scriptsOf().call(name, ...args); } catch (e) { console.warn(`${name}: ${e.message}`); return undefined; } },
    keep: { get: () => storage.get("wheel", {})[modification()], set: list => { storage.set("wheel", { ...storage.get("wheel", {}), [modification()]: list }); storage.save(); } }
});
/// the window of the button "NB": what New Balance has behind its keys (lib/nbwindow.js)
const CALM = ["AST", "bHideBadFocus"];   // the setting of the plugin for LSHIFT + H; it reads it again when the player has changed a setting
const nbCall = (name, ...args) => { try { return scriptsOf().symbol(name) === null ? undefined : scriptsOf().call(name, ...args); } catch (e) { console.warn(`${name}: ${e.message}`); return undefined; } };
const nbSize = createNbSize({ value: settingOf, set: values => { for (const [key, v] of Object.entries(values)) setSetting(`UNION.${key}`, v); } });
const nb = hotkeys === null || typeof screen === "undefined" || typeof focus === "undefined" ? null : createNbWindow({
    screen, language: () => language, hero, keys: hotkeys, bag: () => wornFocus.items(true), variable: number, call: nbCall, factor: nbSize.factor, wanted: hotkeyWanted, say: t => screen.print(t), log: t => console.log(t),
    uses: createItemUse({ screen, hero, call: nbCall, indexOf: name => { const s = scriptsOf().symbol(name); return s === null || s === undefined ? null : s.index; }, refuse: () => screen.print(language === "pl" ? "Teraz nie można." : "Not possible now.") }),
    text: name => { const s = scriptsOf(); return s.symbol(name) === null ? null : s.text(name); },
    calm: { exists: () => runtime !== null && runtime.options.asked(...CALM), get: () => runtime !== null && Number(runtime.options.find(...CALM) || 0) !== 0, set: on => setSetting(CALM.join("."), on ? 1 : 0) },
    tools: createNbTools({ hero, variable: number, has: name => scriptsOf().symbol(name) !== null, call: nbCall, log: t => console.log(`[nb] ${t}`) }),
    recipes: { exists: () => scriptsOf().symbol("REFRESHCRAFTMENUDATA") !== null, open: () => windows.ask("KEY_CRAFTREC") },
    wisp: { exists: () => wispIsHere(), can: () => summonedWisp.state().needs === "", on: () => summonedWisp.isCalled(), call: on => callAmulet(on), talk: () => summonedWisp.talk(), counts: () => wispSight === null ? null : wispSight.counts(), names: () => wispNames.map(i => i < 0 ? "" : scripts.text(i, 0) || ""), learned: () => wispSight !== null && number("RX_WISPSHOWPERMPLANTS") === 1, show: type => wispSight.show(type) },
    describe: () => { windows.ask("KEY_OPEN_DRUID_MENU"); }
});
if (nb !== null) {
    events.on("world:change", nb.newGame);
    events.on("player:use", nb.used);
}
if (wheel !== null) {
    events.on("world:change", wheel.newGame);
    events.on("player:use", wheel.used);
}
if (typeof touch !== "undefined" && touch.buttons) events.on("touch:button", e => {
    const at = e.id.indexOf(" "), file = e.id.slice(0, at), a = addons.find(x => x.file === file);
    if (file === "WHEEL" && wheel !== null) { if (nb !== null) nb.close(); wheel.press(); }
    else if (file === NB && nb !== null) { if (wheel !== null) wheel.close(); nb.press(e.id.slice(at + 1)); }
    else if (file === HOTKEYS && hotkeys !== null) hotkeys.press(e.id.slice(at + 1));
    else if (a !== undefined) a.run.press(e.id.slice(at + 1));
});

/// "+2 Siła" after a potion or a book (lib/gains.js)
const gains = typeof screen === "undefined" ? null : createGains({
    hero, watch: watchScripts, say: t => screen.print(t), language: () => language, log: t => console.log(t),
    more: () => { const bar = runtime === null ? null : statusBars.first(); return { stamina: bar === null ? null : bar.max, intellect: number("ATR_INTELLECT") }; }
});
/// what the scripts ask about one that the hero has killed (lib/deathtalk.js)
const LEARNING_POINTS = 53;                                  // the number of the value of New Balance (AIVRX_NPC_LP)
const deathTalk = createDeathTalk({ kept: c => runtime === null ? null : runtime.remembered.about(c), born: c => instanceVars.about(c), log: t => console.log(t), reward: c => {
    const t = instanceVars.told(c.instance);
    if (t === null || t.values.get(LEARNING_POINTS) > 0 || !(ruleCall("RX_ISBOSS", c) > 0)) return "";
    return `the scripts give the learning points in ${instanceVars.places(LEARNING_POINTS) || "no function"}`;
} });
events.on("combat:damage", deathTalk.hit);
events.on("world:change", deathTalk.newGame);
if (gains !== null) {
    events.on("player:use", gains.used);
    events.on("world:change", gains.newGame);
}
/// The bar on the screen of the loading and of the saving: the frame of the original has an edge of 1200/8192 (oCViewGothicProgressBar). The game counts
/// it in the pixels of its own picture, a mod with a larger one (New Balance) had the bar beside its frame
if (GothicJS.game !== "G1") events.on("game:loading", e => { e.barLeft = e.barTop = 1200; });

/// A map of the scripts: the whole of it on the screen, the land in its real shape (lib/maps.js)
if (typeof screen !== "undefined") events.on("document:open", e => Object.assign(e, placeOfMap(e, screen.size())));

let shown = "[]", buttonsAt = 50;       // ms since the buttons were looked at
/// The buttons on the screen of a phone, see lib/buttons.js
function showButtons() {
    if (typeof touch === "undefined" || !touch.buttons) return;
    // The game stands still: its menu may open the editor of the buttons, which shows the ones that are given now. All of them are given then, each
    // in its place, or there was nothing to move
    const paused = typeof world !== "undefined" && world.name() !== "" && !!(world.isPaused && world.isPaused()), still = runtime !== null && inWorld !== "" && paused;
    const all = [];
    for (const { file, run } of addons) for (const b of still && run.all ? run.all() : run.buttons ? run.buttons() : [])
        all.push({ ...b, id: `${file} ${b.id}`, image: b.image && screen.hasImage(b.image) ? b.image : "" });
    if (hotkeys !== null) for (const b of still ? hotkeys.all() : hotkeys.buttons()) all.push({ ...b, id: `${HOTKEYS} ${b.id}`, image: "" });
    // a scene that the player may leave out has one button alone
    if (nb !== null && (still || !hotkeys.buttons().some(b => b.id === "skip"))) for (const b of nb.buttons(still)) all.push({ ...b, id: `${NB} ${b.id}`, image: "" });
    if (wheel !== null) for (const b of wheel.buttons(paused)) all.push({ ...b, id: `WHEEL ${b.id}`, image: "" });
    const list = placeButtons(all, touch.places || 4), now = JSON.stringify(list);
    if (now === shown) return;
    shown = now;
    touch.buttons(list);
}

/// the scripts of the game; without a world there are none
const scriptsOf = () => typeof scripts === "undefined" ? { symbol: () => null, text: () => null, instance: () => null, call: () => undefined } : scripts;

/// the camera of scenes and dialogs with the plugins (lib/camera.js); without them the game keeps its own
let pluginCamera = null;
function cameraOn(on) {
    if (pluginCamera !== null && !on) pluginCamera.stop();
    pluginCamera = on && typeof camera !== "undefined" ? createCamera(camera, hero, text => console.log(text)) : null;
}

function quicker(on) {
    // The original runs the loop of the state of a character in every frame, the game only every second or so: with the plugins the ones near
    // the hero think ten times in a second (lib/looptime.js)
    if (typeof world !== "undefined") quickLoops(world, on, text => console.warn(text));
}

/// the things of the hero as the plugins see them: what he wears with lib/worn.js is worn (ITEM_ACTIVE)
const wornFocus = typeof focus === "undefined" ? null : worn === null ? focus : Object.create(focus, {
    items: { value: own => own !== true ? focus.items(own) : focus.items(true).map(i => !i.equipped && worn.isWorn(i.instance) ? { ...i, equipped: true } : i) } });

/// the creatures that the hero has summoned (lib/summons.js)
const summons = typeof npcs === "undefined" || typeof scripts === "undefined" ? null : createSummons({
    around: radius => npcs.nearby(radius), variable: number, hero, humans: firstCreature, forget: pet => { try { if (scripts.symbol("UNION_NO_SUMMONS") !== null) scriptsOf().call("UNION_NO_SUMMONS", pet); } catch (e) { console.warn(`UNION_NO_SUMMONS: ${e.message}`); } }, log: t => console.log(t) });
/// a summoned creature that cannot come after the hero: a golem on stairs (lib/followers.js)
const followers = typeof npcs === "undefined" || typeof world === "undefined" || typeof world.ray !== "function" ? null : createFollowers({ around: radius => npcs.nearby(radius), hero, variable: number, ray: (...a) => world.ray(...a), log: t => console.log(t) });
/// the sound of the Blink, and the ones of the spells of the hero for the log (lib/spellsounds.js)
const spellSounds = createSpellSounds({ effects: typeof effects === "undefined" ? null : effects, first: rulesAt.first, text: (name, at) => typeof scripts === "undefined" || scripts.symbol(name) === null ? null : scripts.text(name, at), log: t => console.log(t) });
/// the Blink: two quick taps show the place (lib/blink.js); an older program does not tell the taps
const blink = typeof world === "undefined" || typeof world.ray !== "function" || typeof scripts === "undefined" ? null : createBlink({
    hero, ray: (...a) => world.ray(...a), effect: (...a) => typeof effects !== "undefined" && typeof effects.visual === "function" && effects.visual(...a), sound: spellSounds.jump, variable: number,
    call: createScriptCalls({ scripts, log: t => console.warn(t) }), say: t => screen.print(t), language: () => language, log: t => console.log(t) });
events.on("touch:world", e => { if (runtime !== null && inWorld !== "" && !helpWindow.tap(e) && blink !== null) blink.tap(e); });
/// the blast of a spell of the hero hits only his enemies (lib/blasts.js); before the hooks, which may answer without the game
if (typeof scripts !== "undefined") {
    const spares = createBlasts({ partyMember: GothicJS.game === "G1" ? 36 : 15, summonId: () => number("RX_SUMMON_ID") });
    atPlace.first("oCVisualFX::CanThisCollideWith", (caster, args) => runtime === null ? undefined : spares(caster, args));
}
/// the wisp of the scripts, which a plugin leads (lib/summonedwisp.js)
const summonedWisp = typeof npcs === "undefined" || typeof items === "undefined" || typeof scripts === "undefined" ? null : createSummonedWisp({
    game: { items, npcs }, hero, variable: number, humans: firstCreature, exists: name => scripts.symbol(name) !== null, say: t => screen.print(t), language: () => language, fetch: fetched, call: createScriptCalls({ scripts, log: t => console.warn(t) }), log: t => console.log(t) });
const wispIsHere = () => summonedWisp !== null && runtime !== null && inWorld !== "" && summonedWisp.known();
/// what it knows about the whole location (lib/wispsight.js)
const wispSight = summonedWisp === null || typeof camera === "undefined" || typeof camera.look !== "function" || typeof screen === "undefined" || typeof items.count !== "function" ? null : createWispSight({
    items, npcs, camera, effects: typeof effects === "undefined" ? null : effects, screen, hero, place: () => world.name(), wisp: () => summonedWisp.who(), language: () => language, log: t => console.log(t),
    text: name => scripts.symbol(name) === null ? null : scripts.text(name), say: t => screen.print(t), call: createScriptCalls({ scripts, log: t => console.warn(t) }) });
/// The keys of the plugin for it: to call it, to talk to it. The plugin does not get them: it would call a wisp of its own, for which it has not all of
/// the engine here
function isWispKey(key, name = "KEY_SUMMON_WISP", normal = "LSHIFT + F5") {
    if (!wispIsHere()) return false;
    const own = runtime.options.find("KEYS", name), keys = combinationOf(own === undefined || own === null ? normal : own);
    if (keys === null || dikOf(key) !== keys[keys.length - 1]) return false;
    return [["Shift", [0x2A, 0x36]], ["Control", [0x1D, 0x9D]], ["Alt", [0x38, 0xB8]]].every(([name, codes]) => input.isDown(name) === keys.slice(0, -1).some(k => codes.includes(k)));
}
/// The wisp of the amulet and the one of Union_Ognik (the flame): one of them at a time, calling one sends the other away. Shift+F5 is the key of
/// both, it calls the one that was called last
const anyWisp = () => wisp !== null && wisp.isCalled() || wispIsHere() && summonedWisp.isCalled();
function chosenWisp(name) { if (storage.get("wisp", "amulet") !== name) { storage.set("wisp", name); storage.save(); } }
function callFlame(on) {
    if (on && wispIsHere() && summonedWisp.isCalled()) summonedWisp.call(false);
    wisp.call(on);
    if (on) chosenWisp("flame");
}
function callAmulet(on) {
    // without the amulet the flame stays
    if (on && wisp !== null && wisp.isCalled() && summonedWisp.state().needs === "") wisp.call(false);
    summonedWisp.call(on);
    if (on && summonedWisp.isCalled()) chosenWisp("amulet");
}
function callWisp(on) {
    if (!on) { if (wisp !== null && wisp.isCalled()) wisp.call(false); if (wispIsHere() && summonedWisp.isCalled()) summonedWisp.call(false); return; }
    if (anyWisp()) return;
    if (wisp !== null && (!wispIsHere() || storage.get("wisp", "amulet") === "flame" || summonedWisp.state().needs !== "")) wisp.call(true);
    else if (wispIsHere()) callAmulet(true);
}
/// the tab of the wisps in the menu of the mods, only in a game that has the one of the amulet
let wispTab = "";
function showWispTab() {
    if (typeof ui === "undefined") return;
    const title = wispIsHere() ? summonedWisp.name() : "";
    if (title === wispTab) return;
    if (wispTab !== "") ui.removeTab(wispTab);
    wispTab = title;
    if (title !== "") ui.tab(title, () => {
        if (!wispIsHere()) return;
        const s = summonedWisp.state(), high = ui.fontSize() * 2.5, pl = language === "pl";
        ui.textWrapped(s.about);
        ui.spacing();
        if (s.needs !== "") ui.textColored("#d08040", s.needs);
        ui.text(s.text);
        if (ui.button(s.button, -1, high)) callAmulet(!s.on);
        if (wisp !== null) {
            const on = wisp.isCalled();
            ui.spacing();
            ui.text(pl ? `Płomyk (Union_Ognik): ${on ? "przywołany" : "odesłany"}` : `The flame (Union_Ognik): ${on ? "called" : "sent away"}`);
            if (ui.button(pl ? (on ? "Odeślij płomyk" : "Przywołaj płomyk") : on ? "Send the flame away" : "Call the flame", -1, high)) callFlame(!on);
        }
        ui.spacing();
        ui.textDisabled("Shift+F5, ognik [on|off]");
    });
}
const wispRows = name => summonedWisp === null || runtime === null || inWorld === "" || name.toUpperCase() !== "UNION_ABI.DLL" || !summonedWisp.known() ? [] :
    [{ id: "summoned wisp", type: "switch", ...summonedWisp.row(), value: summonedWisp.isCalled(), items: language === "pl" ? ["nie", "tak"] : ["no", "yes"] }];

function start() {
    if (runtime !== null) runtime.hooks.stop();
    runtime = null;
    pluginRules(false);
    message = "";
    if (typeof union === "undefined") { message = "This build of the game has no Union. The tile New Balance starts the engine of the mod, which has none: start the tile Gothic II with the folder of New Balance and the mod GothicII.ini, in the APK of the branch Onion."; return; }
    plugins = union.list().map(p => ({ ...p, state: "off", detail: "", patches: [], loaded: false, silent: new Set(), error: "" }));
    for (const def of ADDONS) {
        const by = def.found === undefined || plugins.some(p => p.name.toUpperCase() === def.file) || typeof union.scripts !== "function" ? undefined : def.found(union.scripts() || []);
        if (by !== undefined) plugins.push({ name: def.file, where: by.where, state: "off", detail: "", patches: [], loaded: false, silent: new Set(), error: "" });
    }
    startWisp();
    startTools();
    startXpBar();
    startInventory();
    startAddons();
    const none = plugins.length === 0;
    if (typeof touch !== "undefined") plugins.push({ name: SPEED, where: "", state: "works", detail: "the button of the speed is on the screen, how fast it is: Settings, Fast forward (keyboard: Z)", own: true, patches: [], loaded: false, silent: new Set(), error: "" });
    if (typeof touch !== "undefined" && touch.buttons) plugins.push({ name: WHEEL, title: l => (WHEEL_TITLE[l] || WHEEL_TITLE.en)[0], where: "", state: "works", detail: "a button on the screen opens nine places for things of the bag", own: true, patches: [], loaded: false, silent: new Set(), error: "" });
    speedButton();
    startScripts();
    if (none) { if (autorun === null) message = "No plugins in System/Autorun or in the VDF files."; return; }
    for (const p of plugins) if (!isOff(p.name) && p.name.toUpperCase() in unneeded) { p.own = true; p.state = "unneeded"; p.detail = unneeded[p.name.toUpperCase()]; }
    const nothing = useless();
    for (const p of plugins) if (!isOff(p.name) && !p.own && p.name in nothing) { p.own = true; p.state = "skipped"; p.detail = nothing[p.name]; }
    // the program of the game and the core of Union are big: they are read only for a plugin that runs in them
    if (plugins.every(p => p.own || isOff(p.name))) return;
    if (!(union.version >= 4)) {
        for (const p of plugins) if (!p.own && !isOff(p.name)) { p.own = true; p.state = "old"; }
        message = "The plugins that run as DLL need a newer APK of the branch Onion.";
        return;
    }
    const times = [], begin = Date.now();
    let last = begin;
    const time = what => { const now = Date.now(); times.push(`${what} ${now - last} ms`); last = now; };
    try {
        // the buttons on the screen and the plugins have to mean the same keys
        if (GothicJS.platform === "android") {
            const keys = { ...HOTKEY_KEYS, ...LOCK_KEYS, ...HELP_KEYS, ...Object.fromEntries(WINDOWS.map(w => [w.key, w.normal])) };
            for (const name of Object.keys(keys)) { const id = sameId(settings(), `${HOTKEYS}.${name}`), own = id !== undefined ? settings()[id] : union.setting ? union.setting(HOTKEYS, name) : null; if (own !== null && own !== undefined) keys[name] = String(own); }
            giveKeys({ union, keys, log: t => console.log(t) });
        }
        if (!union.open()) {
            message = GothicJS.game === "G1" ? "GothicMod.exe is missing in the System folder." : "Gothic2.exe is missing in the System folder.";
            return;
        }
        const r = createRuntime({
            scripts: scriptsOf(), owner: () => asking, watch: watchScripts, wrap: atPlace.hook, first: atPlace.first, exists: name => typeof screen !== "undefined" && typeof screen.hasImage === "function" && screen.hasImage(name), failed: (plugin, name, why) => console.warn(`${plugin}: the function ${name} of the scripts is off: ${why}`),
            union, engine, symbol, display, gothic: GothicJS.game, log: t => console.warn(t),
            // the objects of the game, they come with the first world
            game: {
                get player() { return hero(); }, get npcs() { return typeof npcs === "undefined" ? null : npcs; },
                get focus() { return wornFocus; }, get world() { return typeof world === "undefined" ? null : world; }
            },
            touch: GothicJS.platform === "android", instead: { ...statusBars.externals, ...worldVobs.externals, ...(wispSight === null ? {} : wispSight.externals) }, opened: () => windows.isOpen() || helpWindow.isOpen() || (hotkeys !== null && hotkeys.hasGrown()), falls, made,
            store: { has: id => sameId(settings(), id) !== undefined, get: id => settings()[sameId(settings(), id)], set: (id, v) => { storage.set("settings", { ...settings(), [sameId(settings(), id)]: v }); storage.save(); }, seen: (id, normal) => { if (!askedBy.has(id)) askedBy.set(id, asking); seen(id, normal); } }
        });
        if (!r.matches()) { message = "This version of the program of the game is not the one that the plugins are made for."; return; }
        r.define();
        runtime = r;
        r.views.enlarge(() => statWindow.sizes());
        if (worn !== null) { r.wears(worn); keepsPlaces(); }
        r.apart(() => lego.has());
        r.healed((c, lost) => { if (tools !== null) tools.healed(c, lost); });
        pluginRules(!lego.has());
        // the .patch files of Union, before the plugins start, as on the PC
        if (autorun !== null) patchFiles(true);
        time("the program of the game");
        // after everything that has a place in the program of the game
        if (addresses.begin()) time("Shw32.dll");
    } catch (e) {
        message = `The plugins that run as DLL do not start: ${e.message}`;
        for (const p of plugins) if (!p.own && !isOff(p.name)) { p.state = "failed"; p.detail = e.message; }
        console.warn(message);
        return;
    }
    for (const p of plugins) {
        if (isOff(p.name) || p.own) continue;
        try {
            asking = p.name;
            const loaded = union.load(p.name);
            p.patches = loaded.patches;
            const types = plainTypes(union, loaded);
            stopwatches.find(loaded);
            if (types > 0) console.log(`${p.name}: ${types} types of the engine for dynamic_cast`);
            p.loaded = true;
            judge(p);
        } catch (e) {
            p.state = "failed";
            p.detail = e.message;
            setUseless(p.name, p.detail);
        }
        time(p.name);
    }
    const looked = addresses.done();
    if (looked !== "") console.log(looked);
    send(GAME_ENTRY);
    // the scripts of the game may use the functions of the plugins from their first line
    send(DEFINE_EXTERNALS);
    if (typeof scripts !== "undefined") for (const { name, types } of runtime.externals.list()) scripts.define(name, (...args) => scriptCall(name, args), types);
    // the places of the engine that the plugins have hooked: the game asks them from now on
    runtime.hooks.refresh();
    nameLists(has.rules && !lego.has() ? rules : null);
    // zMiscUtils has a setting of its own for this rule
    if (!addons.some(a => a.file === "ZMISCUTILS.DLL")) followJournal({ union, address: engine.logAddEntry, rules: has.rules ? rules : null, log: t => console.log(t) });
    for (const p of plugins) if (p.loaded) judge(p);
    time("their start");
    console.log(`the plugins that run as DLL have started in ${Date.now() - begin} ms: ${times.join(", ")}`);
}

function report() {
    if (message) console.log(message);
    for (const p of plugins) console.log(`${p.name}: ${p.state}${p.detail ? " (" + p.detail + ")" : ""}`);
}

start();
if (barHud !== null) {
    // after the handlers of the plugins, which say what is at the name and at the bar
    events.on("hud:focus", bars.focus);
    events.on("hud:bars", bars.bars);
    events.on("world:change", bars.newGame);
}
report();

let drawn = false, frames = 0, pointing = false, bigWindow = false, drawnPictures = "", busyHero = false, armorSeen = null, armorTold = 0;

/// The plugins ask for the scripts of the game in Game_Init, so it waits for them. In the original program it comes before the world
function begin() {
    if (initialised) return;
    initialised = true;
    const start = Date.now();
    runtime.setGame(true);
    // after the menu of a new game the plugins do not take back what the player has chosen there (lib/options.js)
    if (savegame.game && !savegame.game().loaded) runtime.options.starting(() => send(GAME_INIT)); else send(GAME_INIT);
    runtime.renew();
    console.log(`the plugins that run as DLL have asked for the scripts in ${Date.now() - start} ms`);
    report();
}

/// The red messages of the scripts, each once: a player sees one for a moment and cannot say what it was
const redTexts = new Set();
function redText(text) {
    if (typeof text !== "string" || redTexts.has(text) || redTexts.size >= 50) return;
    redTexts.add(text);
    console.log(`[red] the scripts write in red: ${text}`);
}

/// A function of a plugin that the scripts of the game call. The first ones come while the world is loaded
function scriptCall(name, args) {
    if (runtime === null) return undefined;
    begin();
    if (typeof world === "undefined" || world.name() === "") runtime.loading();
    if (name === "AI_PRINTRED") redText(args[0]);
    const answer = measure.script(name, () => runtime.externals.run(name, args));
    deathTalk.asked(name, args, answer);
    return answer;
}

/// The game in the memory of the plugins. When that fails (a program of the game that is not known, an older APK) the plugins stop, not the
/// rest of this mod
function refresh(dt) {
    try {
        runtime.refresh(dt, hero());
        return true;
    } catch (e) {
        message = `The plugins that run as DLL have stopped: ${e.message}`;
        for (const p of plugins) if (p.loaded) { p.loaded = false; p.state = "failed"; p.detail = e.message; }
        console.warn(message);
        runtime.hooks.stop();
        runtime = null;
        if (summonedWisp !== null) summonedWisp.stop();
        if (wispSight !== null) wispSight.close(false);
        pluginRules(false);
        return false;
    }
}

const rhythm = createRhythm();          // how often the plugins have a frame (lib/rhythm.js)
let ran = false;                        // they had one in this frame of the game
/// what does not wait: a fight, a key or a finger, something of a plugin that flies. [Union] bSavePower=0 turns the calm pace off
const isQuick = () => runtime.pointer.wants() || runtime.isBusy() || (h => h !== null && h.weaponState !== 0)(hero());
let cost = 0, told = false;             // ms that one of their frames takes, about
let inGame = -1, owed = 0, lastPicture = [];

/// what the plugins draw in this frame
/// Mdl_SetVisualBody(npc, ..., NO_ARMOR) changes only the body in the original engine: New Balance gives the hero another head
/// (RX_APPLYHEROHEAD) after every dialog and in its menu, and he keeps his armor. OpenGothic takes the armor off with NO_ARMOR (for a
/// scene of CoM), so with the plugins the armor of the hero is put back on
let heroArmor = "", keepsArmor = false;
function keepArmor() {
    if (keepsArmor) return;
    keepsArmor = watchScripts("Mdl_SetVisualBody", args => {
        const npc = args[0], armor = args[7];
        if (runtime === null || lego.has() || npc === null || typeof npc !== "object" || npc.isPlayer !== true || (armor | 0) >= 0) return undefined;
        // the armor that he wore before the script: a plugin may put on another one in the same frame and call the script at once (New Balance:
        // AI_EquipArmor, then RX_ApplyHeroHead)
        const was = runtime.hooks.armor.back(npc, heroArmor);
        if (was !== "")
            console.log(`the hero keeps his armor ${was}: Mdl_SetVisualBody with NO_ARMOR changes only the body, as in the original`);
        else if (npc.armor === "" && (runtime.hooks.armor.known() || heroArmor) !== "")
            console.warn(`the armor ${runtime.hooks.armor.known() || heroArmor} of the hero is not put back on after Mdl_SetVisualBody: the game did not let it`);
        return undefined;
    });
}

/// a new character has the attitude of its guild, not the one that the script of its instance has set (lib/attitudes.js). It is watched when
/// the function for it goes into the scripts of a modification, before the characters of the world are made; without it nothing is asked
const attitudes = typeof npcs === "undefined" || typeof scripts === "undefined" ? null : createAttitudes({
    byId: id => npcs.byId(id), around: radius => npcs.nearby(radius), hero, call: createScriptCalls({ scripts, log: t => console.warn(t) }),
    humans: () => { const n = number("GIL_SEPERATOR_HUM"); return n === null ? 16 : n; }, saved: savegame, log: t => console.log(t)
});
/// a hero without a name is "player" (lib/heroname.js)
const heroName = typeof scripts === "undefined" ? null : createHeroName({ hero, call: createScriptCalls({ scripts, log: t => console.warn(t) }), log: t => console.log(t) });
let watchesAttitudes = false;
function watchAttitudes() {
    if (watchesAttitudes || attitudes === null) return;
    watchesAttitudes = true;
    for (const name of ["Npc_SetAttitude", "Npc_SetTempAttitude"]) watchScripts(name, args => { attitudes.set(args[0]); return undefined; });
}

/// the guilds above 15 that are human in the scripts (lib/humans.js)
const humans = typeof scripts === "undefined" ? null : createHumans({ call: createScriptCalls({ scripts, log: t => console.warn(t) }), log: t => console.log(t), read: n => lego.has() ? null : number(n) });
let asksHumans = false, keepsWorn = false;
function humanGuilds(sc) {
    keepWorn();
    if (humans === null) return "";
    const text = humans.script(sc);
    askHumans();
    return text;
}
function askHumans() {
    if (!humans.more() || asksHumans) return;
    asksHumans = true;
    atPlace.own("oCNpc::IsHuman", self => humans.isHuman(self));
    atPlace.own("oCNpc::IsMonster", self => humans.isMonster(self));
}

/// While a game is made (a new one, a savegame, a save of the original) the hero gets his things one after the other and his attributes last. The
/// game takes off what he may not wear every time when an attribute falls: an amulet that is changed for another one took the armor of an imported
/// save away. What is on stays on until he is in the world
let kept = "";
const isGameMade = () => inWorld === "" || (typeof savegame.game === "function" && savegame.game().number !== inGame);
function keepWorn() {
    if (keepsWorn) return;
    keepsWorn = atPlace.first("oCNpc::CanUse", (self, args) => {
        const item = args[0];
        if (runtime === null || self === null || self.isPlayer !== true || item === null || typeof item !== "object" || item.equipped !== true || !isGameMade()) return undefined;
        if (kept !== item.instance) { kept = item.instance; console.log(`the game is being made: ${item.instance} of the hero stays on`); }
        return 1;
    });
}

/// AI_RemoveWeapon of a monster that has only its fists up: they are away at once, there is no animation for it (lib/beasts.js)
let freesFists = false, tellsFights = false;
function freeFists() {
    newTarget.start();
    if (!freesFists) freesFists = watchScripts("AI_RemoveWeapon", args => { if (runtime !== null && !lego.has()) runtime.beasts.ordered(args[0]); return undefined; });
    if (!tellsFights) {
        tellsFights = watchScripts("Npc_SetTarget", args => { if (runtime !== null) runtime.beasts.fights("has a target", args[0], args[1]); return undefined; }) &&
            watchScripts("AI_Attack", args => { if (runtime !== null) runtime.beasts.fights("attacks", args[0]); return undefined; });
    }
}

function frame(dt) {
    if (runtime === null || typeof world === "undefined") return [];
    keepArmor();
    if (watchesAttitudes && world.name() !== "") attitudes.frame();
    if (heroName !== null) heroName.frame();
    freeFists();
    if (pluginCamera !== null) pluginCamera.frame();
    { const h = hero(); if (h !== null && typeof h.armor === "string") heroArmor = h.armor; }
    // the questions of the game to the hooks (IsHostile, CanSense...) are asked again in every frame
    runtime.hooks.nextFrame();
    const name = world.name();
    const session = savegame.game ? savegame.game() : { number: 0, loaded: true };
    if (name !== inWorld || (name !== "" && session.number !== inGame)) {
        const another = session.number !== inGame || inWorld === "", first = inGame === -1;
        inWorld = name;
        // the scripts are known only now
        if (name !== "" && lego.has()) { pluginRules(false); nameLists(has.rules ? rules : null, false); }
        // the mod was started in a game that runs: its function is in the scripts from before, the event "parser" does not come
        if (name !== "" && !lego.has() && typeof scripts !== "undefined" && scripts.symbol("UNION_GUILD_ATTITUDE") !== null) watchAttitudes();
        if (watchesAttitudes && name !== "") attitudes.enter(name);
        if (heroName !== null) heroName.enter();
        if (humans !== null && name !== "") { humans.enter(); askHumans(); }
        if (falls !== null) falls.enter();
        for (const m of Object.values(made)) { m.enter(); if (m.apply) m.apply(); }
        if (worn !== null) worn.enter();
        if (npcHelmets !== null) npcHelmets.enter();
        measure.stop();
        worldVobs.enter();
        movers.enter();
        if (summons !== null) summons.enter();
        if (followers !== null) followers.newGame();
        if (summonedWisp !== null) { summonedWisp.enter(); showWispTab(); }
        if (wispSight !== null) wispSight.enter();
        runtime.leave(name !== "");
        rhythm.newGame();
        runtime.setGame(true);
        if (name !== "") {
            if (!refresh(0)) return [];
            begin();
            runtime.remembered.enter();
            instanceVars.enter();
            // the first one is for what the plugins remember of the game before
            const [before, after] = !another ? [LEVEL_BEGIN, LEVEL_END] : session.loaded ? [LOAD_GAME_BEGIN, LOAD_GAME_END] : [NEW_GAME_BEGIN, NEW_GAME_END];
            if (!first && !(toldLeave && !another)) send(before);
            toldLeave = false;
            send(after);
            runtime.options.settle();
            inGame = session.number;
        }
    }
    if (name === "") { lastPicture = []; return []; }
    instanceVars.tick();
    { const still = !!(world.isPaused && world.isPaused()); if (worn !== null && !still) { worn.tick(dt); npcHelmets !== null && npcHelmets.tick(dt); } if (summons !== null) summons.tick(dt, !still); if (followers !== null && runtime !== null) followers.tick(dt, !still); if (summonedWisp !== null) summonedWisp.tick(dt, !still); if (locks !== null) locks.tick(dt, !still); }
    // The plugins are made for about 60 frames in a second. A phone with 90 or 120 would run them twice as often for nothing: the frames between
    // show the same picture again. A big plugin on a slow phone gets a third of the time and not all of it
    owed += dt;
    runtime.countFrame(dt);
    if (menuSeen && !(world.isPaused && world.isPaused())) { menuSeen = false; if (runtime.options.turned()) optionsChanged = true; }
    if (!optionsChanged && (owed < SHORTEST || !rhythm.due(owed, cost, isQuick(), runtime.savesPower()))) return lastPicture.slice();
    ran = true;
    const passed = owed, start = Date.now();
    owed = 0;
    measure.before();
    if (!refresh(passed)) { measure.stop(); lastPicture = []; return []; }
    runtime.views.begin();
    windows.before();
    helpWindow.before();
    if (optionsChanged) { optionsChanged = false; const n = runtime.tellSettings(); if (n > 0) console.log(`${n} settings with a function of a plugin have changed`); send(APPLY_OPTIONS); for (const m of Object.values(made)) if (m.apply) m.apply(); }
    // nothing of the game runs between the three: who SELF, OTHER... are is looked up for the first one
    stopwatches.frame(passed, () => runtime.pointer.loop(() => { send(PRE_LOOP); send(GAME_LOOP, false); send(POST_LOOP, false); }));
    runtime.options.keep();
    if (!world.isPaused || !world.isPaused()) runtime.turns();
    const acts = runtime.acts();
    runtime.collect();
    if (runtime.acts() > acts) for (const p of plugins) if (p.loaded && !p.acts && !p.silent.has(GAME_LOOP)) { p.acts = true; judge(p); }
    if (frames % 300 === 0 && inWorld !== "") listHooks();
    if (frames % 300 === 0) for (const p of plugins) if (p.loaded && runtime.externals.used(p.name) !== p.asked) { p.asked = runtime.externals.used(p.name); judge(p); }
    if (frames + 1 === ASKED && gameSettings !== null) { const all = gameSettings.keys().filter(([s, k]) => !runtime.options.asked(s, k)); if (all.length > 0) console.log(`settings of the page that nobody has asked for yet: ${all.map(([, k]) => k).join(", ")}`); }
    if (++frames === SOON || frames === LONG) for (const p of plugins) if (doesNothing(p, frames === LONG)) setUseless(p.name, p.detail);
    lastPicture = runtime.views.end().slice();
    // the messages of the quests and of what one gets come in the middle of a conversation
    for (const i of lastPicture) i.talk = true;
    windows.after(lastPicture);
    helpWindow.after(lastPicture);
    runtime.pointer.next();
    rhythm.done(lastPicture, passed);
    measure.after();
    cost += (Math.min(200, Date.now() - start) - cost) * 0.05;
    if (!told && frames >= 600) { told = true; console.log(`the plugins that run as DLL take ${cost.toFixed(1)} ms of a frame`); }
    return lastPicture.slice();
}

const brokenParts = new Set(), NOTHING = [];
let nbDrawn = null, nbAt = 0;
events.on("tick", e => {
    measure.picture(e && e.dt || 0);
    if (runtime !== null && inWorld !== "") for (const [name, m] of Object.entries(made)) {
        // one that fails is said once, and the plugins go on without it
        try { m.tick(e && e.dt || 0); } catch (err) { if (!brokenParts.has(name)) { brokenParts.add(name); console.warn(`the part ${name}: ${err === null ? "the memory of the mods is full" : err.message || err}`); } }
    }
    // not in frame(): that one ends at once when no plugin runs as DLL, as in The Chronicles of Myrtana
    if (gameGoes()) wayPoints.tick();
    ran = false;
    const picture = frame(e && e.dt || 0), ofPlugins = picture.slice();
    movers.tick();
    guides.tick();
    ravenGhosts.tick();
    if (doors !== null) doors.tick(e && e.dt || 0);
    trails.tick();
    farNpcs.want(runtime !== null || lego.has());
    farNpcs.tick(e && e.dt || 0);
    if (bar !== null) picture.push(...bar.tick(e && e.dt || 0));
    if (runtime !== null && inWorld !== "") picture.push(...statusBars.tick());
    const ofPlugin = runtime !== null && inWorld !== "" && runtime.pointer.isOn();
    // the eye of the wisp is somewhere in the world: only what it says is on the screen, and the finger turns it
    const ofSight = wispSight === null || runtime === null || inWorld === "" || world.isPaused && world.isPaused() ? NOTHING : wispSight.tick(e && e.dt || 0, nb !== null && nb.asksWisp() || summonedWisp.isTalking()), sight = wispSight !== null && wispSight.isOpen();
    const ofBars = barPlaces.tick(e && e.dt || 0, gameGoes() && !ofPlugin && !windows.isOpen() && !(wheel !== null && wheel.isOpen()) && !(nb !== null && nb.isOpen()));
    if (!barPlaces.isOpen()) picture.push(...ofBars);
    picture.push(...bars.cross());
    if (wisp !== null) picture.push(...wisp.tick(e && e.dt || 0));
    if (gains !== null) gains.tick(e && e.dt || 0);
    deathTalk.tick(e && e.dt || 0);
    if (tools !== null) picture.push(...tools.tick(e && e.dt || 0));
    for (const { run } of addons) if (run.tick) picture.push(...run.tick(e && e.dt || 0));
    // the place of the bars is chosen: nothing else is on the screen, and nothing else takes the finger
    const free = !ofPlugin && !sight && !barPlaces.isOpen();
    const plugged = runtime !== null && inWorld !== "" && free && !(world.isPaused && world.isPaused());
    if (hotkeys !== null) hotkeys.tick(e && e.dt || 0, plugged);
    // the window NB is of many small plates and seldom another one: the game keeps a picture for half a second, so the same one is not given in every frame
    const ofNb = nb === null ? NOTHING : nb.tick(e && e.dt || 0, plugged && !windows.isOpen() && !windows.isWaited()), sameNb = ofNb.length > 0 && ofNb === nbDrawn && (nbAt += e && e.dt || 0) < 200;
    if (!sameNb) { nbDrawn = ofNb; nbAt = 0; }
    picture.push(...ofNb);
    if (wheel !== null) picture.push(...wheel.tick(e && e.dt || 0, wheelWanted() && typeof world !== "undefined" && world.name() !== "" && free && !windows.isOpen() && !(world.isPaused && world.isPaused())));
    if (typeof touch !== "undefined" && touch.pointer) { const on = ofPlugin || sight || (nb !== null && nb.isOpen()) || (wheel !== null && wheel.isOpen()) || barPlaces.isOpen(); if (on !== pointing) { pointing = on; touch.pointer(on); console.log(on ? "a window of a plugin wants the mouse: a finger moves it, a tap is a click" : "the window of a plugin has no mouse any more"); } }
    buttonsAt += e && e.dt || 0;
    if (buttonsAt >= 50) { buttonsAt = 0; showButtons(); }
    // a window of a plugin is open: nothing else is drawn over it
    // what a big window of a plugin shows, once when it opens: a menu without a mouse for the finger (crafting, alchemy) is found by this
    // for the log: the armor of the hero, when it changes while the plugins run (New Balance puts it on with its own hooks)
    if (runtime !== null) { const h = hero(), a = h === null ? null : String(h.armor || ""); if (a !== null && a !== armorSeen) { if (armorSeen !== null && armorTold < 20) { ++armorTold; console.log(`the armor of the hero: ${armorSeen || "none"} -> ${a || "none"}`); } armorSeen = a; } }
    // for the log: what the plugins draw big, when it changes while the hero uses a mob (a menu of crafting has to be found)
    if (ran && runtime !== null && runtime.views.pictures) {
        const busy = runtime.pointer.busy ? runtime.pointer.busy() : false;
        const list = busy ? runtime.views.pictures().join(", ") : "";
        if (busy !== busyHero || list !== drawnPictures) { busyHero = busy; drawnPictures = list; if (busy) console.log(`the hero uses a mob; the big pictures of the plugins: ${list || "none"}; the cursor of a plugin: ${runtime.views.hasCursor() ? "yes" : "no"} (${runtime.views.cursors ? runtime.views.cursors() : ""})`); }
    }
    if (ran && runtime !== null && runtime.pointer.state) { const st = runtime.pointer.state(); if (st.big !== bigWindow) { bigWindow = st.big; console.log(st.big ? `a big window of a plugin is open: ${st.text()}` : "the big window of a plugin is closed"); } }
    if (!sameNb && typeof screen !== "undefined" && (picture.length > 0 || sight || drawn || barPlaces.isOpen())) screen.draw(sight ? ofSight : barPlaces.isOpen() ? ofBars : ofPlugin ? ofPlugins : picture);
    drawn = picture.length > 0 || sight || barPlaces.isOpen();
});

// a window of a plugin with a mouse: a finger is the mouse, the button "back" is Escape
events.on("touch:pointer", e => { if (wispSight !== null && wispSight.isOpen()) wispSight.touch(e); else if (barPlaces.isOpen()) barPlaces.touch(e); else if (wheel !== null && wheel.isOpen()) wheel.touch(e); else if (nb !== null && nb.isOpen()) nb.touch(e); else if (windows.isOpen()) windows.touch(e); else if (helpWindow.isOpen()) helpWindow.touch(e); else if (runtime !== null) runtime.pointer.touch(e); });

// A menu of the game opens. A plugin has a window of its own for it, or its hooks want to know the name (the difficulty of a new game). The game
// shows the settings of the plugins then, so they are in its file before
events.on("menu:open", e => {
    if (runtime === null) return;
    if (inWorld !== "" && plugins.some(p => p.loaded) && windows.opens(e.name)) { e.open = false; return; }
    runtime.hooks.refresh();
    runtime.hooks.menu(e.name);
    runtime.options.flush();
    runtime.options.mark();
    menuSeen = true;
});

// what language the options speak (lib/language.js)
const spoken = createLanguage({ log: t => console.log(t) });
events.on("menu:categories", e => spoken.hear(e));

// the pages of the keys of a keyboard are not on a phone (lib/categories.js)
const categories = createCategories({ phone: GothicJS.platform === "android", log: t => console.log(t) });
events.on("menu:categories", e => { if (runtime !== null) categories.choose(e); });

events.on("key:down", ({ key }) => {
    if (wispSight !== null && wispSight.key(key)) return;
    if (key === "Escape" && barPlaces.close()) return;
    if (key === "V" && input.isDown("Shift") && movesBars()) { barPlaces.toggle(gameGoes()); return; }
    if (key === "Escape" && wheel !== null && wheel.close()) return;
    if (key === "Escape" && nb !== null && nb.back()) return;
    // without a wisp the plugin gets this key: it is the one for the other creatures too
    if (summonedWisp !== null && isWispKey(key, "KEY_MONSTER_DIALOG", "LSHIFT + C") && summonedWisp.talk() !== "gone") return;
    const flame = wisp !== null && key === "F5" && input.isDown("Shift");
    if (isWispKey(key)) { 
        const h = hero();
        if (!flame) callAmulet(!summonedWisp.isCalled());
        else if (h !== null && !h.dead && !h.unconscious && !h.talking) callWisp(!anyWisp());
        return;
    }
    if (runtime !== null && runtime.pointer.key(key)) return;
    // the keys of the plugins (CGameManager::HandleEvent, oCGame::HandleEvent): a key that a hook has used is not a key of the mods
    if (runtime !== null && runtime.hooks.key(dikOf(key))) return;
    if (flame) wisp.key();
    if (bar !== null && key === "H" && input.isDown("Shift")) bar.key();
    if (tools !== null) tools.key(key);
    if (key === "Z" && typeof touch !== "undefined" && touch.toggleSpeed && wantsSpeed()) touch.toggleSpeed();
    for (const { run } of addons) if (run.key) run.key(key);
});

// a page of the options is drawn: the ones with names that are too long for the game are drawn here. Not without a modification of Union: the game
// keeps its look then
const menuPage = typeof screen === "undefined" || plugins.every(p => p.name === SPEED || p.name === WHEEL || p.name === SCRIPTS || p.state === "unneeded" || isOff(p.name)) ? null : createMenuPage(screen);
if (menuPage !== null) events.on("menu:paint", e => { const p = menuPage.draw(e); if (p !== null) { e.items = p.items; e.control = p.control; } });

// a hit with a weapon: the plugins may change how much of the strength and of the dexterity is added
events.on("combat:attributes", e => {
    // the plugins work in the blows only (oCNpc::OnDamage_Hit of a weapon in the hand), a shot is the event with `ranged`
    if (runtime !== null && e.ranged !== true) {
        const bonus = runtime.attributeBonus(e);
        if (bonus !== null) e.bonus = bonus;
    }
    if (!isOff(SCRIPTS)) patchRules.attributes(e);
});

// the loading screen opens: the hooks of oCGame::OpenLoadscreen may put another picture into it
events.on("game:loading", e => {
    if (runtime !== null) runtime.hooks.loading(e);
    // the other world has its own movers, and its materials are as in the data
    movers.leave();
    guides.newGame();
    ritual.newGame();
    ravenGhosts.newGame();
    trails.enter();
    worldVobs.reset();
});

// a hit before it hurts: the plugins may stop it (friendly fire)
events.on("combat:hit", e => {
    if (runtime === null || !e.allowed) return;
    e.allowed = runtime.isHitAllowed(e, typeof player === "undefined" ? null : player);
});

if (wisp !== null || summonedWisp !== null) {
    console.registerCommand("ognik", ({ args }) => {
        const a = String(args[0] || "").toLowerCase();
        callWisp(a === "on" || a === "1" ? true : a === "off" || a === "0" ? false : !anyWisp());
    }, "ognik [on|off] - the wisp of the amulet or the one of Union_Ognik, the last one that was called");
}

console.registerCommand("union", () => report(), "the plugins of Union and what works of them");

/// the settings of a small plugin in its page
function addonRows(name) {
    const a = addons.find(x => x.file === name.toUpperCase());
    return a === undefined ? [] : rowsOf(a.def.table, a.settings, language, a.file);
}

/// all settings of the small plugins, for the tab Union
const addonOptions = file => addons.filter(a => a.file === file).flatMap(a => Object.entries(a.def.defaults).flatMap(([section, keys]) => Object.entries(keys).map(([key, normal]) => (
    { id: `${section.toUpperCase()}.${key}`, section, key, kind: typeof normal === "number" ? "float" : "text", normal }))));

// the page in the options of the game (Ustawienia -> Pluginy)
if (typeof menu !== "undefined") {
    /// a page of the options in the language that they speak
    const page = (id, title, def) => menu.page(id, title, { ...def, view: l => def.view(spoken.of(l)) });
    const pages = createPages({
        plugins: () => plugins,
        sources,
        game: GothicJS.game,
        message: () => message,
        isOff, setOff,
        value: settingOf,
        set: (section, key, value) => setSetting(`${section.toUpperCase()}.${key}`, value),
        extra: name => name === SPEED ? [{ id: "", type: "text", label: language === "pl" ? "Prędkość" : "Speed", hint: language === "pl" ? "zmienisz ją w ustawieniach dotyku: Przyspieszenie. Na klawiaturze Z" : "it is in the settings of the touch interface: Fast forward. The key Z" },
            { id: "far characters", type: "switch", ...farNpcs.row(language), items: language === "pl" ? ["nie", "tak"] : ["no", "yes"] }] : name === WHEEL ? [{ id: "", type: "text", label: language === "pl" ? "Jak to działa" : "How it works", hint: language === "pl" ? "przycisk KOŁO: puste miejsce wybiera rzecz z ekwipunku, pełne jej używa, ZMIEŃ zamienia" : "the button WHEEL: an empty place chooses a thing of the bag, a full one uses it, CHANGE puts another there" }] : wisp !== null && name.toUpperCase() === WISP ? wisp.rows() : tools !== null && name.toUpperCase() === TOOLS ? tools.rows() : [...addonRows(name), ...barRows(name), ...hotkeyRows(name), ...wispRows(name)],
        translate: (row, l) => {
            const small = ADDONS.reduce((r, d) => r === null || !d.translate ? r : d.translate(r, l), row), r = small === null ? null : translateInventory(small, l);
            return r === null ? null : translate(r, l);
        },
        changeExtra: (id, now) => {
            if (id.startsWith("addon ")) {
                const [file, section, key] = id.slice(6).split("|"), a = addons.find(x => x.file === file);
                if (a !== undefined) setSetting(`${section.toUpperCase()}.${key}`, valueOf(a.def.table, section, key, now));
            }
            else if (id.startsWith("status ")) setSetting(`UNION.${BAR_SETTINGS[id.slice(7)]}`, now ? 1 : 0);
            else if (id.startsWith("hotkey ")) setSetting(`UNION.${HOTKEY_SETTINGS[id.slice(7)]}`, now ? 1 : 0);
            else if (id === "far characters") { setSetting(farNpcs.key, now ? 1 : 0); farNpcs.changed(); }
            else if (id === "wisp call") callFlame(!!now);
            else if (id === "summoned wisp") callAmulet(!!now);
            else if (id === "tools reminder") setSetting(`${TOOLS_SECTION.toUpperCase()}.SaveReminder`, tools.reminder(now));
            else if (id === "wisp light") setSetting(`${WISP_SECTION.toUpperCase()}.Light`, now ? 1 : 0);
        },
        restart: () => GothicJS.restart(),
        log: t => console.warn(t)
    });
    if (drawDistance.able) page("drawing", drawDistance.title(language), {
        view: l => { const v = drawDistance.view(l); return { ...v, rows: [...v.rows, ...look.rows(l)] }; }, change: (id, now) => { drawDistance.change(id, now); look.change(id, now); },
        in: ["MENU_OPT_GRAPHICS", "MENU_OPT_VIDEO"]
    });
    page("plugins", "Pluginy", { view: l => { if (l !== language) { language = l; if (bags !== null) bags.apply(); } return pages.view(l); }, change: pages.change });

    // the size of the inventory on a touch screen (lib/inventorysize.js), a game without inventory.layout has no such page. It is one of the
    // categories of "Ustawienia gry" of the plugin below, in a game without them it is a page of its own
    const bagSize = typeof inventory === "undefined" || typeof inventory.layout !== "function" ? null : createInventorySize({
        layout: size => inventory.layout(size), value: settingOf,
        set: values => { for (const [key, v] of Object.entries(values)) setSetting(`UNION.${key}`, v); }
    });
    const sized = bagSize !== null && bagSize.apply();
    // the window of the statistics (lib/statwindow.js) belongs to the plugin with these settings
    const ownPages = [{ id: "stats", after: "0", ...statWindow }, ...(nb !== null ? [{ id: "nb", after: "0", ...nbSize }] : []), ...(sized ? [{ id: "size", after: "1", ...bagSize }] : [])];
    // the button of the combo among the settings of the gameplay: the same switch as in the page of the plugin
    const hasCombo = hotkeys !== null && typeof input !== "undefined" && typeof input.hold === "function";

    // the settings that a plugin draws itself over an empty page of the options (New Balance: "Ustawienia gry")
    const drawer = plugins.map(p => isOff(p.name) || p.state === "unneeded" ? null : createGameSettings({
        plugin: p.name,
        text: name => typeof scripts === "undefined" ? null : scripts.text(name),
        value: (section, key) => {
            const id = sameId(settings(), `${section}.${key}`);
            return id !== undefined ? settings()[id] : union.setting ? union.setting(section, key) : null;
        },
        set: (section, key, value) => setSetting(`${section}.${key}`, value),
        restart: () => GothicJS.restart(), own: ownPages,
        switches: [...(hasCombo ? [{ in: "2", id: "combo button", label: l => (HOTKEY_LABELS[l] || HOTKEY_LABELS.en).combo, value: () => hotkeyWanted("combo"), set: on => setSetting(`UNION.${HOTKEY_SETTINGS.combo}`, on ? 1 : 0) }] : []),
            ...(partialFocus.able ? [{ in: "2", id: "partial focus", label: partialFocus.label, value: partialFocus.isOn, set: partialFocus.turn }] : []),
            ...(wheel !== null ? [{ in: "2", id: "wheel button", label: l => WHEEL_TITLE[l] || WHEEL_TITLE.en, value: wheelWanted, set: turnWheel }] : [])],
        buttons: typeof touch !== "undefined" && typeof touch.pointer === "function" ? [{ in: "0", id: "bars", label: barPlaces.row, press: barPlaces.ask }, { in: "0", id: "help", label: helpWindow.row, press: helpWindow.ask, when: helpWindow.exists }] : [],
        keep: { get: () => storage.get("game settings texts", {}), set: texts => { storage.set("game settings texts", texts); storage.save(); } }
    })).find(s => s !== null);
    if (drawer !== undefined) {
        gameSettings = drawer;
        page("game settings", "Ustawienia moda", { view: drawer.view, change: drawer.change, replaces: drawer.page });
        events.on("world:change", drawer.learn);
    } else {
        if (sized) page("inventory", "Ekwipunek", { view: bagSize.view, change: bagSize.change });
        // no such plugin (another modification, the game itself): among the settings of the game
        if (partialFocus.able) page("fight", partialFocus.label(language)[0], {
            view: l => ({ title: partialFocus.label(l)[0], rows: [{ id: "steps", type: "switch", label: partialFocus.label(l)[0], hint: partialFocus.label(l)[1], value: partialFocus.isOn() }] }),
            change: (id, now) => { if (id === "steps") partialFocus.turn(!!now); }, in: ["MENU_OPT_GAME"]
        });
    }
}

if (typeof ui !== "undefined") {
    /// the settings of a plugin with their values
    const optionsOf = p => {
        const name = p.name.toUpperCase();
        const list = name === XP_BAR ? (bar === null ? [] : bar.options()) : name === INVENTORY ? (bags === null ? [] : bags.options()) :
            p.own ? addonOptions(name) : runtime === null ? [] : runtime.options.list().filter(o => askedBy.get(o.id) === p.name);
        // what the plugin really has: the choice in the tab, else what it has read (Gothic.ini may have another value than its own)
        return list.map(o => { const id = sameId(settings(), o.id); return { ...o, value: id !== undefined ? settings()[id] : o.value !== undefined ? o.value : o.normal }; });
    };
    ui.tab("Union", createTab({
        ui, plugins: () => plugins, message: () => message, isOff, setOff, optionsOf, change: setSetting,
        extra: p => { if (wisp !== null && p.name.toUpperCase() === WISP && ui.checkbox(wisp.rows()[0].label, wisp.isCalled()) !== wisp.isCalled()) callFlame(!wisp.isCalled()); },
        keep: { get: () => storage.get("tab", ""), set: name => { storage.set("tab", name); storage.save(); } }
    }));
}
