// A thing that a mover has carried to another place, and a savegame that is loaded: a camp fire that the scripts bring up from under the ground with its
// wood, its flames, its light and a chest (Q105 in The Chronicles of Myrtana). The savegame of OpenGothic keeps the place of the mover, of a chest and of
// a light, but not the one of a plain part (zCVob): the wood and the flames were back under the ground, and only the light was on the grass. In the original
// engine all the parts are where the mover is, so the game is told to bring them there.
"use strict";

const PLACE = "zCMover::Unarchive";
const LINES = 40;

/// `around` of lib/places.js. false: a program without the place
function createMoverParts({ around, log = () => { } }) {
    let said = 0;
    return around(PLACE, (self, [name, id, key]) => {
        if (key === 0) return 0;                 // it has not gone away, its parts are where the world has them
        if (said < LINES) { ++said; log(`[mover] ${name || "a mover without a name"} (${id}) is at its key ${key} in the savegame, its parts go there too`); }
        return 1;
    });
}

exports.createMoverParts = createMoverParts;
