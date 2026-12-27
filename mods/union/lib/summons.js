// The creatures that the hero has summoned are for one place and one shape of him. The plugin of New Balance sends them away when he becomes a creature,
// when he goes to another part of the world and when a savegame is loaded. It does it with a list of its own, in the world of the old engine, so here the
// creatures stayed: in the savegame, and in the part of the world that the hero had left, where they stood when he came back. The plugin forgot them
// though, and the hero could call the next ones beside them. Here the game removes them, with the rules of the plugin. Nothing is done in scripts without
// RX_SUMMON_ID.
"use strict";

const AIV_SUMMONED = 91;                // aivar of a summoned creature: RX_SUMMON_ID
const EVERYWHERE = 1e6;                 // cm: the whole world
const PATIENCE = 300;                   // ms that the plugin has at a transformation before it is done here
const STAYS = /^(NIXDOG|GHOST_CENT_INT)$/, WISP = /^WISP_DETECTOR/;     // the plugin leaves the two; the wisp has rules of its own (lib/summonedwisp.js)
const TOTEM = /^HERO_TOTEM_VOB/;        // it stands where the hero has put it: a transformation is nothing to it
// what the scripts remember: how many there are, and the ones that can be there only once. With a 1 left behind they could not be called again
const COUNTERS = ["RX_SUMMONCOUNT", "RX_NECROSUMMONERARCHERACTIVE", "CRAITISUP", "DSNAPPERISUP", "DARKPETISUP", "SKELETONUNIQISUP", "DRAGONSTAFFALIVE"], PET = "JINAWOLFISUP";
const INT = 2, CONST = 1;

/// a spell has made a creature of the hero
const isChanged = (h, humans) => h.guild >= humans && String(h.instance).toUpperCase() !== "PC_HERO";

/// The function that clears them, for the scripts that are being loaded (lib/autorun.js): JavaScript cannot write a variable of the scripts itself.
/// `sc`: the Script of compiler.js. `pet`: Jina too, a button for the creatures does not send her away
function summonScript(sc) {
    const has = n => { const s = sc.find(n); return s !== null && s.type === INT && s.count === 1 && (s.flags & CONST) === 0; };
    if (sc.find("RX_SUMMON_ID") === null || sc.find("UNION_NO_SUMMONS") !== null) return "";
    return `func void UNION_NO_SUMMONS(var int pet) { ${COUNTERS.filter(has).map(n => `${n} = 0;`).join(" ")} ${has(PET) ? `if (pet) { ${PET} = 0; };` : ""} };`;
}

/// `around(radius)`: the characters, `variable(name)`: a number of the scripts or null, `forget(pet)`: UNION_NO_SUMMONS, `humans()`: the first guild of a creature
function createSummons({ around, variable, hero, humans, forget, log = () => { } }) {
    let entered = false, changed = null, due = -1, clock = 0;

    function sendAway(why, stays) {
        const id = variable("RX_SUMMON_ID"), first = humans();
        const all = around(EVERYWHERE).filter(c => {
            const name = String(c.instance).toUpperCase();
            return !c.isPlayer && !c.dead && c.guild >= first && c.aiVar(AIV_SUMMONED) === id && !STAYS.test(name) && !WISP.test(name) && !stays(name);
        });
        for (const c of all) c.remove();
        if (all.length > 0) log(`[summons] ${why}: ${all.length} creatures are sent away (${all.map(c => c.instance).join(", ")})`);
        return all.length;
    }

    return {
        /// another part of the world, a savegame or a new game
        enter() { entered = true; changed = null; due = -1; },
        /// `free`: a world is there and nothing stands still
        tick(dt, free) {
            const h = hero();
            if (!free || h === null || variable("RX_SUMMON_ID") === null) return;
            clock += dt;
            const now = isChanged(h, humans());
            if (entered) {
                entered = false;
                sendAway("another world or a savegame", () => false);
                forget(1);                      // also without one here: they are in the world that he has left
            }
            else if (now && changed === false) due = clock + PATIENCE;
            changed = now;
            if (due >= 0 && clock >= due) { due = -1; if (sendAway("the hero is a creature now", n => TOTEM.test(n)) > 0) forget(1); }
        }
    };
}

module.exports = { createSummons, summonScript, isChanged };
