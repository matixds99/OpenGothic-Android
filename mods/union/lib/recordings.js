// The Chronicles of Myrtana: which recordings its edition has. On the PC KmLib.dll plays them from _WORK/DATA/MUSIC/KM. The game knows the older edition
// (02.OGG, the menu), in 2.0 they are called .OGA and MENU.DAT begins the menu with the zone ME1: 02A plays once, then KmLib goes to ME2: 02, again and
// again from the place that its instance says. The game reads the instances of the scripts and plays the files (`music.recorded`), the names are told here.
"use strict";

const OLD = "02.OGG";
const EDITIONS = [{ ext: "OGA", menu: ["02A", "02"] }];

/// `music` of the game, null: there is none. → the edition that plays now, or null
function useRecordings({ music, log = () => { } }) {
    if (music === null || music.has(OLD)) return null;
    const found = EDITIONS.find(e => e.menu.every(f => music.has(`${f}.${e.ext}`)));
    if (found === undefined) return null;
    if (typeof music.recorded !== "function") { log("[music] the recordings of The Chronicles of Myrtana need a newer program (APK)"); return null; }
    const plays = music.recorded(found.ext, found.menu);
    log(`[music] the recordings of The Chronicles of Myrtana (${found.ext}): ${plays ? "the game has them" : "the game cannot use them"}`);
    return plays ? found : null;
}

module.exports = { useRecordings };
