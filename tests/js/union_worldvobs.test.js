// The functions of a plugin that change the objects of the world and the dialogs (mods/union/lib/worldvobs.js).
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { defineDialogs, FUNCTIONS } = require("../../mods/union/lib/dialogs.js");
const SITES = require("../../mods/union/lib/sites.js");
const { createWorldVobs } = require("../../mods/union/lib/worldvobs.js");

/// a small world: world.vob of the program (common/scripting/game/game_world.cpp)
function game(random = () => 0) {
    const vobs = {
        CHEST_A: { kind: "mob", container: true, door: false, locked: true, key: "" }, DOOR_A: { kind: "mob", container: false, door: true, locked: false, key: "", x: 100, y: 0, z: 0 },
        LEVELCHANGE: { kind: "trigger", enabled: false }, SECRET: { kind: "vob" }
    };
    const hero = { isPlayer: true, instance: "PC_HERO" }, asked = [], saved = {}, log = [];
    const state = { name: "newworld.zen", used: null };
    const world = {
        name: () => state.name,
        vob(who, changes) {
            const v = who === hero ? state.used : typeof who === "string" ? vobs[who.toUpperCase()] || null : Math.hypot(who.x - 100, who.y, who.z) <= who.radius ? vobs.DOOR_A : null;
            if (v !== null && changes) { asked.push([typeof who === "string" ? who : "", changes]); Object.assign(v, changes); }
            return v === null ? null : { ...v };
        }
    };
    const infos = { DIA_KARDIF_POKER: { npc: 1, choices: [] } };
    const scripts = {
        info(name, c) {
            const i = infos[name];
            if (i === undefined) return null;
            if (c && c.npc) i.npc = c.npc.instanceId;
            return { npc: i.npc, choices: i.choices.length };
        }
    };
    const savegame = { get: (k, d) => k in saved ? JSON.parse(JSON.stringify(saved[k])) : d, set: (k, v) => { saved[k] = JSON.parse(JSON.stringify(v)); } };
    const w = createWorldVobs({ world, scripts, savegame, hero: () => hero, random, log: t => log.push(t) });
    return { ...w, e: w.externals, vobs, state, asked, saved, infos, log, world };
}

test("a chest and a door are locked and opened by their names, each function has its own kind", () => {
    const g = game();
    assert.equal(g.e.RX_LOCKCHEST("CHEST_A", 0), 0);
    assert.equal(g.vobs.CHEST_A.locked, false);
    assert.equal(g.e.RX_LOCKCHEST("DOOR_A", 1), undefined, "a door is no chest");
    assert.equal(g.vobs.DOOR_A.locked, false);
    g.e.RX_LOCKDOOR("DOOR_A", 1);
    assert.equal(g.vobs.DOOR_A.locked, true);
    g.e.MOB_SETLOCKEDBYNAME("CHEST_A", 1);
    assert.equal(g.vobs.CHEST_A.locked, true);
    assert.equal(g.e.RX_LOCKCHEST("NOBODY", 1), undefined, "the plugin is asked");
    assert.equal(g.e.RX_LOCKCHEST("", 1), undefined);
});

test("the nearest door gets a key", () => {
    const g = game();
    assert.equal(g.e.RX_SETDOORKEYBYCOORDS(300, 0, 0, "ItKe_Secret"), 0);
    assert.equal(g.vobs.DOOR_A.key, "ITKE_SECRET");
    assert.equal(g.e.RX_SETDOORKEYBYCOORDS(900, 0, 0, "ItKe_Other"), undefined, "too far away");
    assert.equal(g.vobs.DOOR_A.key, "ITKE_SECRET");
});

test("what is hidden stays hidden after a savegame, only in its own world", () => {
    const g = game();
    g.e.RX_TOGGLEVOBVISIBLE("secret", 0);
    g.e.RX_ENABLETRIGGER("LEVELCHANGE", 1);
    assert.equal(g.vobs.SECRET.shown, false);
    assert.equal(g.vobs.LEVELCHANGE.enabled, true);
    g.vobs.SECRET.shown = true;
    g.state.name = "addonworld.zen"; g.enter();
    assert.equal(g.vobs.SECRET.shown, true, "another world has another object of the name");
    g.state.name = "newworld.zen"; g.enter();
    assert.equal(g.vobs.SECRET.shown, false);
    g.vobs.LEVELCHANGE.enabled = false; g.enter();
    assert.equal(g.vobs.LEVELCHANGE.enabled, false, "the game has turned it off since then");
    g.state.name = ""; g.enter();
});

test("a vein keeps its ore in its name and gives no more than it has", () => {
    const g = game(() => 0);
    assert.equal(g.e.RX_INTERACTMOBORE(5), 0, "nobody digs");
    g.state.used = { kind: "mob", name: "", function: "GoldHacken" };
    assert.equal(g.e.RX_INTERACTMOBOREGETCOUNT(), 0, "nobody has touched it yet");
    assert.equal(g.e.RX_INTERACTMOBORE(5), 5);
    assert.equal(g.state.used.name, "74");
    assert.equal(g.e.RX_INTERACTMOBOREGETCOUNT(), 74);
    g.state.used.name = "3";
    assert.equal(g.e.RX_INTERACTMOBORE(5), 3);
    assert.equal(g.e.RX_INTERACTMOBORE(5), 0, "it is empty and stays so");
    assert.equal(g.state.used.name, "0");
    for (const [fn, least, most] of [["GOLDHACKEN", 79, 81], ["IRONHACKEN", 95, 105], ["OREHACKEN", 9, 11]]) for (const [r, want] of [[0, least], [0.999, most]]) {
        const v = game(() => r);
        v.state.used = { kind: "mob", name: "VEIN_01", function: fn };
        v.e.RX_INTERACTMOBORE(0);
        assert.equal(v.state.used.name, String(want), fn);
    }
    g.state.used = { kind: "mob", name: "BED_1", function: "SLEEPABIT" };
    assert.equal(g.e.RX_INTERACTMOBORE(5), 0);
    assert.equal(g.state.used.name, "BED_1", "no vein");
});

test("a dialog of another character", () => {
    const g = game();
    assert.equal(g.e.RX_SETDIALOGNPC({ instance: "ORLAN", instanceId: 40 }, "DIA_KARDIF_POKER"), 0);
    assert.equal(g.infos.DIA_KARDIF_POKER.npc, 40);
    assert.equal(g.e.RX_SETDIALOGNPC(null, "DIA_KARDIF_POKER"), undefined);
    assert.equal(g.e.RX_SETDIALOGNPC({ instanceId: 40 }, "DIA_NOBODY"), undefined);
});

test("who waits or casts, and whether an object is there", () => {
    const { e } = game();
    assert.equal(e.RX_ISWAITING({ waiting: true }), 1);
    assert.equal(e.RX_ISWAITING({ waiting: false }), 0);
    assert.equal(e.RX_ISCASTINGSPELL({ casting: true }), 1);
    assert.equal(e.RX_ISCASTINGSPELL({}), undefined, "an older program does not tell it");
    assert.equal(e.RX_ISWAITING(null), undefined);
    assert.equal(e.RX_VOBEXISTS("secret"), 1);
    assert.equal(e.RX_VOBEXISTS("FP_A"), undefined, "the plugin finds the free points");
});

/// a program that can put a part of a world into another one
function parts(vars = {}) {
    const files = new Set(["FP_DRUID_CHECKBOAT.ZEN", "VOBTREE_WC_TREASURE_QUEST.ZEN"]), log = [], state = { name: "", loading: "WESTCOAST.ZEN", materials: [], here: [], gone: [] };
    const vobs = { EVT_DRUIDBOAT: { kind: "trigger", x: 0, y: 0, z: 0, box: [0, 0, 0, 200, 100, 500], mover: 1 } };
    const world = {
        name: () => state.name, entering: () => state.loading, vob: n => typeof n === "string" ? vobs[n.toUpperCase()] || null : null, waypoint: n => n === "FP_DRUID_CHECKBOAT" ? { x: 300, y: 0, z: 400 } : null,
        insert(f) { if (!files.has(f) || state.here.includes(f)) return false; state.here.push(f); return true; }, remove(n) { state.gone.push(n); return n in vobs; },
        collision(what, on) { state.materials.push(on === undefined ? what : [what, on]); return 1; }
    };
    const w = createWorldVobs({ world, scripts: null, savegame: { get: (k, d) => d, set() { } }, hero: () => null, number: n => n in vars ? vars[n] : null, log: t => log.push(t) });
    return { ...w, e: w.externals, state, log, vobs };
}

test("a part of the world comes and goes, also while the world is loaded", () => {
    const g = parts();
    assert.equal(g.e.RX_INSERTVOBTREE("FP_DRUID_CHECKBOAT.ZEN"), 0);
    assert.equal(g.e.RX_INSERTVOBTREE("FP_DRUID_CHECKBOAT.ZEN"), 0);
    assert.equal(g.e.RX_INSERTVOBTREEPARENT("NOTHING.ZEN", "A"), 0);
    assert.deepEqual(g.state.here, ["FP_DRUID_CHECKBOAT.ZEN"]);
    g.e.RX_REMOVEVOBTREE("EVT_DRUIDBOAT"); g.e.RX_REMOVEVOBTREE("");
    assert.deepEqual(g.state.gone, ["EVT_DRUIDBOAT"]);
    assert.equal(g.log.length, 4);
});

test("the boat of the druid: who stands on it, whether it moves, how far it is, its shell", () => {
    const { e, state, vobs, reset } = parts(), hero = { instance: "PC_HERO", x: 100, y: 120, z: 0 }, other = { instance: "NONE_1", x: 100, y: 120, z: 900 };
    assert.equal(e.RX_CHECKNPCSTANDSONVOB(hero, "evt_druidboat"), 1);
    assert.equal(e.RX_CHECKNPCSTANDSONVOB(other, "EVT_DRUIDBOAT"), 0);
    assert.equal(e.RX_CHECKNPCSTANDSONVOB(hero, "NOBODY"), undefined);
    assert.equal(e.RX_CHECKNPCSTANDSONVOB(null, "EVT_DRUIDBOAT"), undefined);
    assert.equal(e.RX_MOVERISACTIVE("EVT_DRUIDBOAT"), 1);
    vobs.EVT_DRUIDBOAT.mover = 2;
    assert.equal(e.RX_MOVERISACTIVE("EVT_DRUIDBOAT"), 0);
    assert.equal(e.RX_MOVERISACTIVE("NOBODY"), 0);
    const h = { x: 0, y: 0, z: 0 };
    assert.equal(e.VOB_GETDISTTOVOB(h, h, "FP_DRUID_CHECKBOAT"), 500);
    assert.equal(e.VOB_GETDISTTOVOB(h, h, "FP_NOWHERE"), 0x7FFFFFFF);
    assert.equal(e.VOB_GETDISTTOVOB(h, { x: 0, y: 7, z: 0 }, ""), 7);
    assert.deepEqual(state.materials, [["NB_MAT"]], "the ones that can be switched, before the first world");
    e.RX_SETMATERIALCOLLISION("NB_MAT_WC_BOAT_ALPHA", 1);
    assert.deepEqual(state.materials[1], ["NB_MAT_WC_BOAT_ALPHA", true]);
    reset();
    assert.deepEqual(state.materials[2], ["NB_MAT"]);
});

test("a savegame that has missed a part of the world gets it once", () => {
    for (const [value, name, want] of [[2, "WESTCOAST.ZEN", 1], [1, "WESTCOAST.ZEN", 0], [2, "NEWWORLD.ZEN", 0]]) {
        const g = parts({ RX_WC_DEADPIRATENOTE: value });
        g.state.name = name; g.enter(); g.enter();
        assert.equal(g.state.here.length, want);
        assert.equal(g.log.length, want);
    }
});

test("an older program: the plugin is asked as before", () => {
    const w = createWorldVobs({ world: { name: () => "" }, scripts: null, savegame: null, hero: () => null });
    assert.deepEqual(Object.keys(w.externals), []);
    w.enter();
});

test("a plugin puts an answer of the hero into a dialog, in both games", () => {
    for (const gothic of ["G2", "G1"]) {
        const memory = new Map(), at = new Map(), strings = new Map([[0x900, "Miecz - 100 monet"]]), choices = [], log = [];
        let top = 0x5000;
        const union = {
            u32: (a, v) => v === undefined ? memory.get(a) || 0 : memory.set(a, v), alloc: n => (top += n) - n, str: a => strings.get(a),
            define: (a, how, fn) => at.set(a, { how, fn })
        };
        const scripts = { info(i, c) { if (i !== 77) return null; if (c && c.clear) choices.length = 0; if (c && c.choice) choices.push(c.choice); return { npc: 40, choices: choices.length }; } };
        const layout = SITES[gothic].objects.oCInfo, f = FUNCTIONS[gothic];
        assert.equal(defineDialogs({ union, gothic, layout, scripts, log: t => log.push(t) }), true);
        const info = at.get(f.find).fn(0x10, 77);
        assert.notEqual(info, 0);
        assert.equal(at.get(f.find).fn(0x10, 77), info, "the same object again");
        assert.equal(at.get(f.find).fn(0x10, 78), 0);
        assert.equal(memory.get(info + layout.pd), 40);
        assert.equal(at.get(f.add).how.args, 6, "the text is on the stack: five places and the function");
        at.get(f.add).fn(info, 1, 0, 0x900, 17, 20, 500);
        at.get(f.add).fn(info, 1, 0, 0, 0, 0, 501);
        assert.deepEqual(choices, [["Miecz - 100 monet", 500], ["", 501]]);
        at.get(f.clear).fn(info);
        assert.deepEqual(choices, []);
        assert.match(log[0], /Miecz/);
        assert.equal(defineDialogs({ union, gothic, layout, scripts: {} }), false, "an older program");
    }
});

test("a chest is emptied, and the locks of all the chests get other combinations", () => {
    const g = game();
    assert.equal(g.e.MOB_SCRAMBLECONTAINERS, undefined, "an older program: the plugin is asked");
    const codes = ["LRLR", "", "L", "RR"], given = [];
    g.world.locks = list => { if (list) given.push(list); return codes; };
    let n = 0;
    const e = createWorldVobs({ world: g.world, scripts: null, savegame: { get: (k, d) => d, set() { } }, hero: () => null, random: () => n++ % 2 ? 0.9 : 0.1 }).externals;
    assert.equal(e.MOB_SCRAMBLECONTAINERS(), 0);
    assert.deepEqual(given, [["RLRL", "", "L", "RL"]], "the ones without a combination stay");
    assert.equal(e.MOB_REMOVEALLITEMS("CHEST_A"), 0);
    assert.deepEqual(g.asked.at(-1), ["CHEST_A", { empty: true }]);
    assert.equal(e.MOB_REMOVEALLITEMS("DOOR_A"), undefined, "no chest");
});
