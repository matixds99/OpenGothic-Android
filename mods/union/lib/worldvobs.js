// The functions of a plugin that change the objects of the world by their names: a chest, a door, a trigger, a thing that is hidden, the ore of a
// vein, and the ones that change the dialogs. The world that the plugins see (lib/objects.js) has no such objects, so their functions found
// nothing and did nothing: nobody got ore in New Balance. Here the objects of the world of OpenGothic answer (world.vob, scripts.info).
//
// What the plugin does is taken from its code (UNION_ABI.DLL), a name that the world does not have is asked in the plugin as before.
"use strict";

const { standsOn } = require("./movers.js");

const SAVED = "world objects";
/// the ore of a vein that nobody has touched: [the function of the state, the least, how many more, the most that its name may say]
const VEINS = [["GOLDHACKEN", 79, 3, 81], ["IRONHACKEN", 95, 11, 149], ["OREHACKEN", 9, 3, 149]];
const NEAR = 350;                       // cm from the place to the door
const NOTHING = 0x7FFFFFFF;             // the distance to a place that is not there
/// the materials that the scripts of a modification switch (RX_SetMaterialCollision), by the begin of their names: the shell of the boat of the druid
/// does not collide in the data, so it is not in the world at all without this
const SWITCHED = ["NB_MAT"];
/// parts of the world that a savegame of an older version of the mod has missed: [the world, the variable, its value, the file]
const MISSED = [["WESTCOAST", "RX_WC_DEADPIRATENOTE", 2, "VOBTREE_WC_TREASURE_QUEST.ZEN"]];

/// `world`, `scripts`, `savegame` of the game, `hero()`. `externals` are the answers instead of the plugin (lib/externals.js), none in a
/// program without world.vob
function createWorldVobs({ world, scripts, savegame, hero, number = () => null, random = Math.random, log = () => { } }) {
    const told = new Set();
    const note = text => { if (told.size < 60 && !told.has(text)) { told.add(text); log(`[world] ${text}`); } };
    const able = world && typeof world.vob === "function", dialogs = scripts && typeof scripts.info === "function";

    // the engine keeps the locks, the keys and the ore in its savegames, but not everything that is hidden
    // while a world is loaded its scripts run already, and it has no name for name() yet
    const placeOf = name => `${typeof world.entering === "function" ? world.entering() : world.name()}|${name}`.toUpperCase();
    function keep(name, what) {
        const all = { ...savegame.get(SAVED, {}) };
        all[placeOf(name)] = { ...all[placeOf(name)], ...what };
        savegame.set(SAVED, all);
    }
    /// a world is there: what the scripts have hidden or shown in it
    function enter() {
        if (!able || world.name() === "") return;
        const here = placeOf("");
        for (const [place, was] of Object.entries(savegame.get(SAVED, {}) || {})) {
            if (!place.startsWith(here)) continue;
            const name = place.slice(here.length);
            if (was.shown !== undefined) world.vob(name, { shown: was.shown });
            // one that the game has turned off since then stays off
            if (was.enabled) { const v = world.vob(name); if (v !== null && v.enabled) world.vob(name, { enabled: true }); }
        }
        if (parts) for (const [where, variable, value, file] of MISSED) {
            if (world.name().toUpperCase().startsWith(where) && number(variable) === value && world.insert(file)) note(`${file}: this savegame did not have it, it is there now`);
        }
    }

    /// (name, number) of the scripts. undefined: the plugin is asked
    const change = (is, make, kept) => (name, value) => {
        const v = typeof name === "string" && name !== "" ? world.vob(name) : null;
        if (v === null || !is(v)) { note(`${name}: there is no such object`); return undefined; }
        const what = make((value | 0) !== 0);
        world.vob(name, what);
        if (kept) keep(name, what);
        note(`${name}: ${JSON.stringify(what)}`);
        return 0;
    };
    const lock = is => change(is, on => ({ locked: on }), false);

    function doorKey(x, y, z, item) {
        const at = { x, y, z, radius: NEAR };
        if (typeof item !== "string" || world.vob(at) === null) { note(`${x} ${y} ${z}: there is no door`); return undefined; }
        world.vob(at, { key: item.toUpperCase() });
        note(`the door at ${x} ${y} ${z} has the key ${item}`);
        return 0;
    }

    const used = () => { const h = hero(); return h === null || h === undefined ? null : world.vob(h); };
    /// how much is in the vein, null: nobody has touched it yet (its name is no number, or too big)
    function oreOf(mob, most) {
        const name = String(mob.name);
        return /^\d{1,6}$/.test(name) && Number(name) <= most ? Number(name) : null;
    }
    const veinOf = mob => VEINS.find(([fn]) => String(mob.function).toUpperCase().includes(fn));
    /// the hero has hit a vein: what he gets of `count`
    function dig(count) {
        const mob = used(), vein = mob === null ? undefined : veinOf(mob);
        if (vein === undefined) return 0;
        const [, least, more, most] = vein, before = oreOf(mob, most), ore = before === null ? least + Math.floor(random() * more) : before;
        const taken = Math.max(0, Math.min(count | 0, ore));
        world.vob(hero(), { name: String(ore - taken) });
        note(`${mob.function}: ${taken} of ${ore}`);
        return taken;
    }
    function oreLeft() {
        const mob = used(), vein = mob === null ? undefined : veinOf(mob);
        return vein === undefined ? 0 : oreOf(mob, vein[3]) || 0;
    }

    /// a part of the world from a file of its own: the engine keeps it in its savegames
    function insert(file) {
        if (typeof file !== "string" || file === "") return 0;
        note(world.insert(file) ? `${file} is in the world now` : `${file}: it is there already, or the game does not have this file`);
        return 0;
    }
    function remove(name) {
        if (typeof name !== "string" || name === "") return 0;
        note(world.remove(name) ? `${name} is taken out of the world` : `${name}: there is no such object to take out`);
        return 0;
    }
    /// the plugin looks at the thing under the feet and compares its name. A savegame of the boat asks it all the time: each answer once in the log
    function stands(who, name) {
        if (who === null || typeof who !== "object" || typeof name !== "string" || name === "") return undefined;
        const v = world.vob(name);
        if (v === null || !Array.isArray(v.box)) { note(`${name}: nobody can stand on it, there is no such mover`); return undefined; }
        const on = standsOn(v, who);
        note(`${who.instance} stands on ${name}: ${on ? "yes" : "no"}`);
        return Number(on);
    }
    /// the distance to the object of this name, a point too, and to the other character without a name
    function distance(who, other, name) {
        if (who === null || typeof who !== "object") return undefined;
        const named = typeof name === "string" && name !== "";
        const to = named ? (typeof world.waypoint === "function" ? world.waypoint(name) : null) || world.vob(name) : other;
        if (to === null || to === undefined || typeof to !== "object") { note(`${name}: there is no such place`); return NOTHING; }
        return Math.trunc(Math.hypot(who.x - to.x, who.y - to.y, who.z - to.z));
    }
    const parts = able && typeof world.insert === "function";
    /// the mod starts, and before every other world and game: everything collides as its data says
    function reset() { if (parts) world.collision(SWITCHED); }
    reset();

    const externals = {};
    if (parts) Object.assign(externals, {
        RX_INSERTVOBTREE: insert, RX_INSERTVOBTREEPARENT: insert, RX_REMOVEVOBTREE: remove, RX_CHECKNPCSTANDSONVOB: stands, VOB_GETDISTTOVOB: distance,
        RX_MOVERISACTIVE: name => { const v = typeof name === "string" && name !== "" ? world.vob(name) : null; return v === null || v.mover === undefined ? 0 : Number(v.mover === 1 || v.mover === 3); },
        RX_SETMATERIALCOLLISION: (material, on) => {
            if (typeof material !== "string" || material === "") return 0;
            const many = world.collision(material, (on | 0) !== 0);
            note(`the material ${material} ${(on | 0) !== 0 ? "stops the characters" : "lets the characters through"}, ${many} meshes have it`);
            return 0;
        }
    });
    /// every letter of a combination is thrown anew, as in the plugin
    function scramble() {
        const codes = world.locks(), now = codes.map(c => c.length > 1 ? Array.from(c, () => random() <= 0.5 ? "R" : "L").join("") : c), many = now.filter(c => c.length > 1).length;
        if (many > 0) world.locks(now);
        note(`the locks of ${many} chests have new combinations`);
        return 0;
    }
    if (able && typeof world.locks === "function") Object.assign(externals, { MOB_SCRAMBLECONTAINERS: scramble, MOB_REMOVEALLITEMS: name => change(v => v.container === true, () => ({ empty: true }), false)(name, 1) });
    if (able) Object.assign(externals, {
        RX_LOCKCHEST: lock(v => v.container === true), RX_LOCKDOOR: lock(v => v.door === true), MOB_SETLOCKEDBYNAME: lock(v => v.container === true || v.door === true),
        RX_SETDOORKEYBYCOORDS: doorKey,
        RX_ENABLETRIGGER: change(v => v.kind === "trigger", on => ({ enabled: on }), true),
        RX_TOGGLEVOBVISIBLE: change(() => true, on => ({ shown: on }), true),
        RX_VOBEXISTS: name => typeof name === "string" && name !== "" && world.vob(name) !== null ? 1 : undefined,
        RX_INTERACTMOBORE: dig, RX_INTERACTMOBOREGETCOUNT: oreLeft,
        RX_ISWAITING: who => who !== null && typeof who === "object" && typeof who.waiting === "boolean" ? Number(who.waiting) : undefined,
        RX_ISCASTINGSPELL: who => who !== null && typeof who === "object" && typeof who.casting === "boolean" ? Number(who.casting) : undefined
    });
    if (dialogs) Object.assign(externals, {
        /// the information is from now on one of this character
        RX_SETDIALOGNPC: (who, name) => {
            if (who === null || typeof who !== "object" || typeof name !== "string" || scripts.info(name, { npc: who }) === null) { note(`${name}: there is no such dialog`); return undefined; }
            note(`the dialog ${name} is one of ${who.instance}`);
            return 0;
        }
    });
    return { externals, enter, reset };
}

exports.createWorldVobs = createWorldVobs;
