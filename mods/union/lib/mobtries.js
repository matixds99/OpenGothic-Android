// A character wants to sit down, to lie down or to work at a thing, and there is no room for it: its place is in a wall or in another thing. OpenGothic
// looks for a free place around it then, almost a thousand ones with several rays for each (GameScript::fixNpcPosition), finds none, and does it all
// again in the next frame, for as long as the character wants to. One such character took 13 ms of every frame on a phone, three of them made the picture
// and the camera jump (Silbach in The Chronicles of Myrtana). Here it tries again after a second, then after two, four and eight.
"use strict";

const PLACE = "oCMobInter::StartInteraction";
const NAME = 0, SCHEME = 1;             // the values of a mob at the places of the game (Interactive::MOB_ARGS)
const AGAIN = 600;                      // ms: asked again so soon, the last try has failed. A character that has begun does not ask, the far ones ask 4 times in a second
const FIRST = 1000, LONGEST = 8000;     // ms until the next try
const MOVED = 50;                       // cm: from another place it may work at once
const LINES = 30;

/// `first` of lib/places.js. false: a program without the place
function createMobTries({ first, clock = () => Date.now(), log = () => { } }) {
    const tries = new Map(), told = new Set();
    return first(PLACE, (self, args) => {
        if (!self || self.isPlayer) return undefined;
        const now = clock(), { id, x, y, z } = self, what = `${args[NAME]} ${args[SCHEME]}`, t = tries.get(id);
        if (t === undefined || t.what !== what || now - t.asked > AGAIN || now < t.asked || Math.hypot(x - t.x, y - t.y, z - t.z) > MOVED) {
            if (tries.size > 300) tries.clear();
            tries.set(id, { what, x, y, z, asked: now, done: now, wait: FIRST });
            return undefined;
        }
        t.asked = now;
        if (!told.has(id) && told.size < LINES) {
            told.add(id);
            log(`[mob] ${self.name || self.instance} (${id}) has no room at ${args[NAME] || "a thing without a name"} (${args[SCHEME]}), ${Math.round(x)} ${Math.round(y)} ${Math.round(z)}: it tries again later and not in every frame`);
        }
        if (now - t.done < t.wait) return 0;
        t.done = now;
        t.wait = Math.min(t.wait * 2, LONGEST);
        return undefined;
    });
}

exports.createMobTries = createMobTries;
