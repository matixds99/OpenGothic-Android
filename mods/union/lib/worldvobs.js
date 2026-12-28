// The functions of a plugin that change the objects of the world by their names: a chest, a door, a trigger, a thing that is hidden, the ore of a
// vein, and the ones that change the dialogs. The world that the plugins see (lib/objects.js) has no such objects, so their functions found
// nothing and did nothing: nobody got ore in New Balance. Here the objects of the world of OpenGothic answer (world.vob, scripts.info).
//
// What the plugin does is taken from its code (UNION_ABI.DLL), a name that the world does not have is asked in the plugin as before.
"use strict";

const SAVED = "world objects";
/// the ore of a vein that nobody has touched: [the function of the state, the least, how many more, the most that its name may say]
const VEINS = [["GOLDHACKEN", 79, 3, 81], ["IRONHACKEN", 95, 11, 149], ["OREHACKEN", 9, 3, 149]];
const NEAR = 350;                       // cm from the place to the door

/// `world`, `scripts`, `savegame` of the game, `hero()`. `externals` are the answers instead of the plugin (lib/externals.js), none in a
/// program without world.vob
function createWorldVobs({ world, scripts, savegame, hero, random = Math.random, log = () => { } }) {
    const told = new Set();
    const note = text => { if (told.size < 60 && !told.has(text)) { told.add(text); log(`[world] ${text}`); } };
    const able = world && typeof world.vob === "function", dialogs = scripts && typeof scripts.info === "function";

    // the engine keeps the locks, the keys and the ore in its savegames, but not everything that is hidden
    const placeOf = name => `${world.name()}|${name}`.toUpperCase();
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

    const externals = {};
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
    return { externals, enter };
}

exports.createWorldVobs = createWorldVobs;
