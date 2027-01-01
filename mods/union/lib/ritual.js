// The ritual of the Eye of Innos (ZS_CIRCLE). The mages stand in a circle and look at its middle: the original lets a character notice the hero by his
// smell too, here he has to be seen, so Vatras never spoke to the one behind his back and the story stood still. And their loop has to run often: it
// plays the magic when the time of the state is over a number that is thrown in every loop.
"use strict";

const { PLAIN } = require("./places.js");

const STATE = "ZS_CIRCLE", SENSE = "oCNpc::CanSense", LOOP = "oCNpc_States::DoAIState";
const SEE = 1, NEAR = 500;      // cm: so near a mage of the circle notices the hero behind his back
const CHECKED = 36;             // aivar: B_CheckHealth has ordered its pause; the script compares it with TRUE instead of setting it, and waits in every loop

/// `before` of lib/places.js, `ready()`: the plugins run
function createRitual({ before, ready, log = () => { } }) {
    const noticed = new Set();
    const inCircle = c => String(c.state || "").toUpperCase() === STATE;
    before(SENSE, (self, [other]) => {
        if (!self || !other || other.isPlayer !== true || self.isPlayer || Math.hypot(self.x - other.x, self.y - other.y, self.z - other.z) > NEAR) return undefined;
        if (!ready() || !inCircle(self)) return undefined;
        if (!noticed.has(self.id)) { noticed.add(self.id); log(`[ritual] ${self.name || self.instance} notices the hero beside the circle`); }
        return SEE;
    });
    before(LOOP, (self, [phase]) => {
        if (phase !== 0 || !self || self.isPlayer || !inCircle(self) || !ready()) return undefined;
        if (self.aiVar(CHECKED) === 0) self.setAiVar(CHECKED, 1);
        return PLAIN;
    });
    return { newGame() { noticed.clear(); } };
}

exports.createRitual = createRitual;
