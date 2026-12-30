// The locks that a mod opens with what the hero has learned. On a PC the player looks at the chest and presses a key of the plugin (New Balance: Y for
// the strength and the rune, Shift + Y for the lockpicks), and the scripts do the rest: the conditions, the animation, the words. A phone has no such
// keys, so here the action at the chest presses the one for what the hero holds: a weapon the strength, the rune the magic, empty hands the lockpicks or
// the rune. Nothing is done in scripts that do not have it: the chest is opened as always.
"use strict";

const NORMAL = { KEY_BREAKCHEST_STR: "Y", KEY_BREAKCHEST_DEX: "LSHIFT + Y" };       // what the plugin takes without a setting
const RUNE = "ITRU_UNLOCK", SPELLS = /^IT(RU|SC)_UNLOCK$/;
const MANA = 75, DEXTERITY = 100;       // what the scripts ask for
const PICKLOCK = 5;                     // NPC_TALENT_PICKLOCK
const EVERY = 200;                      // ms between two looks at the hands of the hero
const AGAIN = 10000;                    // ms: a lock that did not open with empty hands is for the game the next time
const PATIENCE = 6000;                  // ms that the animation has, for the log
const INT = 2, CONST = 1;

/// One key is for the rune and for the strength, the rune first. These hide one of them while the key is pressed: JavaScript cannot write a variable of
/// the scripts itself. `sc`: the Script of compiler.js
function lockScript(sc) {
    const spell = sc.find("SPL_UNLOCKCHEST"), runes = sc.find("PLAYER_TALENT_RUNES"), force = sc.find("RX_FORCEPICKLOCK");
    const isVar = s => s !== null && s.type === INT && (s.flags & CONST) === 0;
    const swap = (name, place) => `func int ${name}(var int v) { var int was; was = ${place}; ${place} = v; return was; };`;
    if (sc.find("HANDLEEVENT") === null || !isVar(force) || force.count !== 1 || sc.find("UNION_LOCK_FORCE") !== null) return "";
    return [swap("UNION_LOCK_FORCE", "RX_FORCEPICKLOCK"), spell !== null && isVar(runes) && runes.count > 1 ? swap("UNION_LOCK_RUNE", "PLAYER_TALENT_RUNES[SPL_UNLOCKCHEST]") : ""].join("\n");
}

/// `setting(key)`: a key in [KEYS] of Gothic.ini, undefined without it. `press([keys])`: the plugins get them pressed, true: one of them
/// has asked for the key at once, `isAsked(key)`: one has asked for it. `focus`: the object of the game.
/// `call(name, ...)`, `has(name)`: a function of the scripts, `variable(name)`: a number of them or null
function createLocks({ setting, press, isAsked, keysOf, focus, hero, call, has, variable, log = () => { } }) {
    let since = Infinity, seeks = false, clock = 0, tried = null, told = 0;
    const note = text => { if (told < 40) { ++told; log(`[lock] ${text}`); } };
    const able = () => has("HANDLEEVENT") && has("UNION_LOCK_FORCE");
    const keyOf = name => { const own = setting(name); return keysOf(own === undefined || own === null ? NORMAL[name] : own); };
    const isLock = f => f !== null && f.kind === "mob" && f.locked && f.lock > 0 && (f.container || f.door);
    const nameOf = (h, f) => `${f.name} ${f.scheme} ${f.key} ${f.lock} ${Math.round(h.x / 300)} ${Math.round(h.z / 300)}`;

    function knowsRune(h) {
        if (!has("UNION_LOCK_RUNE") || h.itemCount(RUNE) === 0) return false;
        const known = call("UNION_LOCK_RUNE", 0);
        call("UNION_LOCK_RUNE", known);
        return known !== 0;
    }
    const isForced = h => (h.weaponState === 2 || h.weaponState === 3) && variable("RX_FORCEPICKLOCK") !== 0;

    /// how the hero opens it: "strength", "magic", "lockpicks", or null: as the game does it. The plugin tells the scripts only how long the lock of a
    /// chest is, for a door the strength would always be enough
    function wayOf(h, f) {
        if (isForced(h)) return f.container ? "strength" : null;
        if (h.weaponState === 6) return String(h.handItem).toUpperCase() === RUNE ? "magic" : null;           // a scroll is cast as every spell
        if (h.weaponState !== 0 || f.hasKey || tried !== null && tried.bare && tried.name === nameOf(h, f) && clock - tried.at < AGAIN) return null;
        if (f.container && h.dexterity >= DEXTERITY && h.talent(PICKLOCK) > 0) return "lockpicks";
        return h.mana >= MANA && knowsRune(h) ? "magic" : null;
    }

    function open(way) {
        const keys = keyOf(way === "lockpicks" ? "KEY_BREAKCHEST_DEX" : "KEY_BREAKCHEST_STR");
        if (keys === null) return false;
        const hide = way === "strength" ? "UNION_LOCK_RUNE" : way === "magic" ? "UNION_LOCK_FORCE" : "";
        const was = hide !== "" && has(hide) ? call(hide, 0) : undefined;
        let asked = false;
        // the plugin calls HandleEvent of the scripts for a key, but not in every state of the hero that it knows: then it is called here
        try { asked = press(keys); if (!asked) { call("HANDLEEVENT", keys[keys.length - 1]); asked = isAsked(keys[keys.length - 1]); } }
        finally { if (typeof was === "number") call(hide, was); }
        note(`${way}: ${asked ? "the scripts have asked for the key" : "no script has asked for the key"}`);
        return asked;
    }

    return {
        /// `free`: a world is there and nothing stands still
        tick(dt, free) {
            clock += dt;
            since += dt;
            if (since < EVERY) return;
            since = 0;
            const h = hero(), ready = free && h !== null && !h.dead && !h.unconscious && able();
            const now = ready && (isForced(h) || h.weaponState === 6 && SPELLS.test(String(h.handItem).toUpperCase()));
            if (now !== seeks && typeof focus.locks === "function") focus.locks(seeks = now);
            if (tried !== null && !tried.told && clock - tried.at > PATIENCE) { tried.told = true; const f = focus.get(); if (h !== null && isLock(f) && nameOf(h, f) === tried.name) note(`still locked after ${tried.way}`); }
        },
        /// the action at a locked chest or door: true, it is opened with a key of the plugin
        action() {
            const h = hero(), f = focus.get();
            if (h === null || h.dead || h.unconscious || !isLock(f) || !able()) return false;
            const way = wayOf(h, f);
            if (way === null || !open(way)) return false;
            tried = { name: nameOf(h, f), at: clock, way, told: false, bare: h.weaponState === 0 };
            return true;
        },
        newGame() { tried = null; since = Infinity; }
    };
}

module.exports = { createLocks, lockScript, NORMAL };
