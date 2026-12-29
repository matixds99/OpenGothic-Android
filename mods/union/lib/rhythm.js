// How often the plugins that run as DLL have a frame. They are made for about 60 in a second, and each costs a phone a part of its battery. While
// nothing is going on they get about 30: a plugin counts the time with ztimer, which says how long it was. What the eye or the finger would
// notice keeps the whole pace: a fight, a key, a window with a mouse, something of theirs that flies, a picture that fades or moves (a plugin
// takes one number less in every frame for that)
"use strict";

const SHORTEST = 12, CALM = 28, LONGEST = 50;    // ms between two frames of the plugins: the whole pace, the calm one, the most on a slow phone (the
                                                 // clocks of 50 ms of a plugin lose time over that: the stamina of New Balance)
const START = 600, AFTER = 1000;                 // frames in a new world with the whole pace; ms with it after something has moved

function createRhythm() {
    let frames = 0, quickFor = 0, last = null;

    /// what moves in a picture: the places and the colors with the alpha. The width is not in it, the bars of the hero change all the time
    function trace(items) {
        let sum = items.length;
        for (const i of items) sum = (sum * 31 + (i.x || 0) + (i.y || 0) * 7 + (i.color === undefined ? 0 : i.color) * 3) % 4503599627370449;
        return sum;
    }

    return {
        /// Is it time? `owed`: ms since the last frame of the plugins, `cost`: ms that one takes, `quick`: something is going on
        due(owed, cost, quick, saves = true) {
            const most = Math.min(LONGEST, cost * 3);
            return owed >= Math.max(!saves || quick || quickFor > 0 || frames < START ? SHORTEST : CALM, most);
        },
        /// a frame of the plugins is over, `passed` ms after the last one, with this picture
        done(items, passed) {
            ++frames;
            quickFor = Math.max(0, quickFor - passed);
            const now = trace(items);
            if (last !== null && now !== last) quickFor = AFTER;
            last = now;
        },
        newGame() { frames = 0; quickFor = 0; last = null; }
    };
}

module.exports = { createRhythm, SHORTEST, CALM, LONGEST };
