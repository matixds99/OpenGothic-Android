// The end of the fight with Raven in New Balance: eight ghosts ("Duch Baldara" and his men) walk to him, and the fight goes on only when every one of them
// has been 3 m from him. They cannot be hurt, so one that stands behind a pillar stops the story for ever: after a while it is put beside Raven.
"use strict";

const RAVEN = "BDT_50011_ADDON_RAVEN", GHOST = /^AD_OLDGHOSTRIDDLE([1-8])AD_LAST$/;
const STAGE = "RX_AD_BOSS7_LASTSTAGE", FINAL = "RX_AD_BOSS7_FINAL", THERE = "RX_AD_BOSS7_LAST_";
const EVERY = 1000, PATIENCE = 12000;       // ms between two looks; so long a ghost may come no nearer
const STEP = 100, BESIDE = 180;             // cm: what counts as nearer; how far from Raven it is put
const AROUND = 20000;                       // cm around the hero

/// `npcs` of the game or null, `number(name)`: a number of the scripts or null, `ready()`: the plugins run and the game is not stopped
function createRavenGhosts({ npcs, number, ready, now = () => Date.now(), log = () => { } }) {
    const able = npcs !== null && typeof npcs.nearby === "function";
    const best = new Map();                 // the number of a ghost -> {near, passed}: its least distance, and the ms since then
    let looked = -Infinity;
    const nameOf = c => String(c.instance || "").toUpperCase();

    function look(passed) {
        const all = (npcs.nearby(AROUND) || []).filter(c => c.valid !== false && !c.dead), raven = all.find(c => nameOf(c) === RAVEN);
        if (raven === undefined) return;
        for (const c of all) {
            const m = GHOST.exec(nameOf(c));
            if (m === null || number(THERE + m[1]) !== 0) continue;
            const far = Math.hypot(c.x - raven.x, c.y - raven.y, c.z - raven.z), b = best.get(c.id);
            if (b === undefined || far < b.near - STEP) { best.set(c.id, { near: far, passed: 0 }); continue; }
            b.passed += passed;
            if (b.passed < PATIENCE) continue;
            best.delete(c.id);
            const flat = Math.hypot(c.x - raven.x, c.z - raven.z), [dx, dz] = flat > 1 ? [(c.x - raven.x) / flat, (c.z - raven.z) / flat] : [1, 0];
            c.setPosition(raven.x + dx * BESIDE, raven.y + 20, raven.z + dz * BESIDE);
            log(`[raven] ${c.name || c.instance} (${m[1]}) came no nearer than ${Math.round(b.near)} cm: it is put beside him`);
        }
    }
    return {
        tick() {
            const time = now(), passed = time - looked;
            if (!able || passed < EVERY) return;
            looked = time;
            if (!ready()) return;
            if (number(STAGE) !== 1 || number(FINAL) === 1) { best.clear(); return; }
            // a stop of the app is not the patience of a ghost
            look(Math.min(passed, 2 * EVERY));
        },
        newGame() { best.clear(); }
    };
}

exports.createRavenGhosts = createRavenGhosts;
