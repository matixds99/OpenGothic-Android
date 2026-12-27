// The effects that a plugin starts (oCVisualFX::CreateAndPlay): the game plays them with Wld_PlayEffect. A mod cannot call a function of the
// engine by its name, so two small functions of Daedalus are put into the scripts of the game when they are loaded (lib/autorun.js).
"use strict";

const PLAY = "UNION_PLAY_EFFECT", STOP = "UNION_STOP_EFFECT";
const EVERY = 1000;                                          // ms: the same effect of the same character is not begun more often
const IN_FRAME = 4;                                          // effects begun in one frame
const LONGEST = 15000;                                       // ms: a plugin lets a lasting effect go itself, here it is told by this time

/// the functions for the scripts of the game that are being loaded, "" when they cannot have them. `sc`: the Script of compiler.js
function effectScript(sc) {
    if (sc.find(PLAY) !== null || ["C_NPC", "WLD_PLAYEFFECT", "WLD_STOPEFFECT"].some(n => sc.find(n) === null)) return "";
    return `func void ${PLAY}(var string name, var C_NPC from, var C_NPC to) { Wld_PlayEffect(name, from, to, 0, 0, 0, 0); };
func void ${STOP}(var string name) { Wld_StopEffect(name); };`;
}

/// `scripts` the object of the game, `clock()` ms
/// `visual(name, x, y, z)` is effects.visual of the game (an effect at a place, only the name: is there such one), null in an older app
function createEffects({ scripts, log, clock = () => Date.now(), visual = null }) {
    const last = new Map(), running = new Map(), told = new Set();
    let begun = 0, broken = false;

    function call(name, ...args) {
        if (broken || typeof scripts.call !== "function" || scripts.symbol(name) === null) return false;
        try { scripts.call(name, ...args); return true; }
        catch (e) { broken = true; log(`the effects of the plugins are not played: ${e.message}`); return false; }
    }

    return {
        /// true: the game plays it
        play(name, from, to) {
            const n = String(name || "").trim().toUpperCase(), who = c => c.serial === undefined ? c.id : c.serial;
            if (n === "" || !from || from.valid === false) return false;
            const target = to && to.valid !== false ? to : from, key = `${n} ${who(from)}`, now = clock();
            if (begun >= IN_FRAME || last.has(key) && now - last.get(key) < EVERY) return false;
            if (!call(PLAY, n, from, target)) return false;
            ++begun;
            last.set(key, now);
            running.set(n, now);
            if (!told.has(n) && told.size < 40) { told.add(n); log(`the game plays the effect ${n} of a plugin`); }
            return true;
        },
        /// the same at a place of the world: a thing of a plugin (an arrow that explodes), no character
        playAt(name, x, y, z) {
            const n = String(name || "").trim().toUpperCase();
            if (n === "" || visual === null || ![x, y, z].every(Number.isFinite)) return false;
            const key = `${n} ${Math.round(x / 100)} ${Math.round(y / 100)} ${Math.round(z / 100)}`, now = clock();
            if (begun >= IN_FRAME || last.has(key) && now - last.get(key) < EVERY || !visual(n, x, y, z)) return false;
            ++begun;
            last.set(key, now);
            if (!told.has(n) && told.size < 40) { told.add(n); log(`the game plays the effect ${n} of a plugin`); }
            return true;
        },
        /// whether the game knows the effect; an older app cannot tell
        exists: name => visual !== null && visual(name) === true,
        /// a plugin ends its effect
        stop(name) { if (running.delete(name)) call(STOP, name); },
        nextFrame() {
            begun = 0;
            const now = clock();
            for (const [n, at] of running) if (now - at >= LONGEST) { running.delete(n); call(STOP, n); }
            if (last.size > 200) for (const [k, at] of last) if (now - at >= EVERY) last.delete(k);
        },
        /// another world: its effects are gone
        forget() { last.clear(); running.clear(); broken = false; }
    };
}

exports.effectScript = effectScript;
exports.createEffects = createEffects;
