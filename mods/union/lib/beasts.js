// The weapons of the monsters as in the original engine. A monster begins with its fists up (Npc_SetToFistMode in its instance), and the
// scripts of a mod may tell it to put them away: ZS_MM_AllScheduler of New Balance begins with AI_RemoveWeapon, the state of the animal
// comes after it. The original engine takes the fists down when the model has no animation for it. OpenGothic waits for this animation:
// a wolf stood with AI_RemoveWeapon at the top of its queue for ever, its state never began, it had no perceptions and did not answer a
// blow. Here the monster has its hands free at once. A monster with a club that has no animation gets rid of it, or gets it, after a while.
"use strict";

const NONE = 0, FISTS = 1, ONE_HAND = 2;                      // weaponState
const WAIT = 1000;                                            // ms: so long the game may try with its animations
const SEPARATOR = 16;                                         // GIL_SEPERATOR_HUM of Gothic 1 and 2, a mod may have more guilds of men

/// `symbol(name)` looks into the scripts: {index, value} or null; `clock()` ms
function createBeasts({ symbol, log, clock = () => Date.now() }) {
    const failing = new Map();                                // a character and what it cannot do -> {from, last}
    let separator = -1, told = false;

    function isBeast(c) {
        if (c === null || typeof c !== "object" || c.valid === false || c.isPlayer === true || c.dead === true || c.puppet === true) return false;
        if (typeof c.setPuppet !== "function" || typeof c.setWeapon !== "function") return false;
        if (separator < 0) { const s = symbol("GIL_SEPERATOR_HUM"); separator = s !== null && s !== undefined && s.value > 0 ? s.value : SEPARATOR; }
        return c.guild > separator;
    }

    /// setWeapon is there for the characters that a mod moves. This empties the queue of the AI
    function hold(c, state, item = "") {
        c.setPuppet(true);
        try { c.setWeapon(state, item); } finally { c.setPuppet(false); }
        return c.weaponState === state;
    }

    /// true when the character has tried it for WAIT without a break
    function tooLong(c, what) {
        const key = `${c.serial === undefined ? c.id : c.serial} ${what}`, now = clock(), f = failing.get(key);
        if (f === undefined || now - f.last > WAIT) {
            if (failing.size > 500) failing.clear();
            failing.set(key, { from: now, last: now });
            return false;
        }
        f.last = now;
        if (now - f.from < WAIT) return false;
        failing.delete(key);
        return true;
    }

    /// AI_RemoveWeapon of the scripts has put its order into the queue: for the fists it is done now, what comes next stays
    function ordered(c) {
        if (!isBeast(c) || c.weaponState !== FISTS || !hold(c, NONE)) return false;
        if (!told) { told = true; log(`${c.name || c.instance || "a monster"} puts its fists away without an animation, as in the original engine`); }
        return true;
    }

    /// the game could not put the weapon away (oCNpc::EV_RemoveWeapon): true when it is away now
    function removeFailed(c) {
        if (!isBeast(c) || c.weaponState === NONE) return false;
        if (c.weaponState !== FISTS && !tooLong(c, "remove")) return false;
        return hold(c, NONE);
    }

    /// the game could not draw the weapon for the fight (oCNpc::EV_DrawWeapon): true when it is in the hand now
    function drawFailed(c) {
        if (!isBeast(c) || c.weaponState !== NONE || !tooLong(c, "draw")) return false;
        const item = c.weaponItem || "";
        return item === "" ? hold(c, FISTS) : hold(c, ONE_HAND, item) || c.weaponState !== NONE;
    }

    /// a monster has a target, or fights (Npc_SetTarget, AI_Attack of the scripts): the log tells it once in a while for each one, because
    /// the game writes only the fights of the men
    const seen = new Map();
    let lines = 0;
    function fights(what, c, other) {
        if (lines >= 60 || !isBeast(c)) return;
        const key = `${c.serial === undefined ? c.id : c.serial} ${what}`, now = clock();
        if (now - (seen.get(key) || -1e9) < 15000) return;
        if (seen.size > 500) seen.clear();
        seen.set(key, now);
        ++lines;
        const at = other || c.target;
        log(`[monster] ${c.name || c.instance} ${what}: ${c.state || "no state"}, target ${at ? at.name || at.instance : "none"}, weapon state ${c.weaponState}, health ${c.health}`);
    }

    return { fights, isBeast, ordered, removeFailed, drawFailed, newGame() { failing.clear(); seen.clear(); lines = 0; separator = -1; } };
}

exports.createBeasts = createBeasts;
