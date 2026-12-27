"use strict";
/// How often the loops of the states (ZS_..._Loop) of the characters near the hero run: the original does it in every frame, the game by itself
/// every second or so.

const QUICK_MS = 100;

/// world.setLoopTime with the quick loops, or as without mods. In the APK of 0.9.67 to 0.9.69 the order to begin another state waits behind each
/// loop of the routine, so with quick loops a talk never began (Xardas at the start of New Balance). That APK is known by setLoopTime, which
/// returns nothing there: the loops stay slow then. Returns the time that is used, 0 as without mods.
function quickLoops(world, on, log) {
    if (typeof world.setLoopTime !== "function") return 0;
    if (!on) { world.setLoopTime(0); return 0; }
    if (world.setLoopTime(QUICK_MS) === undefined) {
        world.setLoopTime(0);
        log("the loops of the characters stay as without mods: in this APK a talk would not begin with quick ones");
        return 0;
    }
    return QUICK_MS;
}

module.exports = { quickLoops, QUICK_MS };
