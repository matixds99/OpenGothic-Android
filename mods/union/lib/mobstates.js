// AI_UseMob(self, "BSSHARP", 5) at a grindstone that has one state: the original engine takes the last state of the mob then
// (oCMobInter::AI_UseMobToState), OpenGothic waits for the fifth one for ever. The character works on and on, the orders after it never come, and a
// dialog does not end (New Balance: Brian shows how to sharpen a sword). State 0 is the way back: the character leaves the mob.
"use strict";

const PLACE = "oCMobInter::AI_UseMobToState", LINES = 20;

/// the state to wait for, -1: leave the mob, undefined: as the scripts want it
function stateToReach(state, states, want) {
    if (want > states) return states;
    return want === 0 && state > 0 ? -1 : undefined;
}

/// `around` of lib/places.js. false: a program without the place
function createMobStates({ around, log = () => { } }) {
    const told = new Set();
    return around(PLACE, (self, [scheme, state, states, want]) => {
        const reach = stateToReach(state, states, want);
        if (reach === undefined) return undefined;
        const text = `${self.name || self.instance} at ${scheme}: the scripts want the state ${want}, it has ${states}`;
        if (!told.has(text) && told.size < LINES) { told.add(text); log(`[mob] ${text}: ${reach < 0 ? "the character leaves it" : `${reach} is enough`}`); }
        return reach;
    });
}

exports.createMobStates = createMobStates;
exports.stateToReach = stateToReach;
