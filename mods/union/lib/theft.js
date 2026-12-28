// Whether somebody who minds a theft sees the hero now, as the perceptions of the scripts have it: zUtilities colors the name of a thing with it.
"use strict";

const ASSESS_THEFT = 17;                             // PERC_ASSESSTHEFT
const RANGE = 2000, HEIGHT = 250;                    // cm, without the numbers of the scripts
const FRIENDLY = 3;
const EVERY = 250;                                   // ms: the characters around are not asked in every frame

/// `around(cm)`: the characters near the hero, `constant(name)`: a number of the scripts or null
function createTheft({ isGothic2, around, constant }) {
    const known = (name, normal) => { const v = constant(name); return v === null ? normal : v; };
    let last = "", at = 0, seen = false;

    function isWatched(hero, item) {
        if (!isGothic2 && !item.owned) return false;
        const friend = constant("NPCTYPE_FRIEND"), height = known("PERC_DIST_INDOOR_HEIGHT", HEIGHT), inRoom = isGothic2 && item.ownedRoom;
        return around(known("PERC_DIST_ACTIVE_MAX", RANGE)).some(n => {
            if (n.dead || n.unconscious) return false;
            const reach = n.perceives(ASSESS_THEFT);
            if (reach <= 0 || Math.hypot(n.x - hero.x, n.y - hero.y, n.z - hero.z) > reach) return false;
            if (inRoom && Math.abs(n.y - hero.y) > height) return false;
            if (n.guildAttitude(hero) === FRIENDLY || n.attitude(hero) === FRIENDLY || (friend !== null && n.npcType === friend)) return false;
            return n.notices(hero);
        });
    }

    /// `item` of hud:focus, `now` in ms. A program before 0.9.112 tells it itself (`watched`)
    return function watched(hero, item, now) {
        if (item.watched !== undefined) return item.watched;
        const key = `${item.x} ${item.y} ${item.z}`;
        if (key !== last || now - at > EVERY) { last = key; at = now; seen = isWatched(hero, item); }
        return seen;
    };
}

exports.createTheft = createTheft;
