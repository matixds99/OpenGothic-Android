// The wisp of the scripts (WISP_DETECTOR, the amulet of Vatras) of a modification whose plugin leads it: in New Balance the scripts have only the
// character, its talents (WISPSKILL0..9) and its dialog, and the plugin finds things in the world of the old engine, which is not here. So the
// wisp was there and brought nothing. Here it flies to the things around the hero and brings them, with the rules that the port of the branch
// touch-ui has taken from the plugin. Without such a character in the world nothing is done.
"use strict";

// The names of the scripts, all of them are here. A game without the talents (the variables TALENT + 0..9) leads its wisp itself, as the Night of the
// Raven does: there this file does nothing
const WISP = "WISP_DETECTOR", AMULETS = ["ITAM_ADDON_WISPDETECTORNEW", "ITAM_ADDON_WISPDETECTOR"], TALENT = "WISPSKILL", NOT_IMPORTANT = "RX_WISP_DONTTAKEIMPORTANTITEMS";
const LOOK = 500, SEARCH = 250, AGAIN = 60;             // ms: for the wisp, for the things, after a thing that it has brought
const AREA = 1000, AREA_MORE = 2000, HIGH = 500;        // cm around the hero, with the talent 8, how much higher or lower
const REACH = 350, REACH_HIGH = 400;                    // cm: so near it takes a thing
const SPEED = 0.8, SPEED_MORE = 1.5;                    // cm in a ms, with the talent 9
const STAY = 800, HASTE = 1500, LOST = 4000, HOME = 250; // cm from the hero
const PATIENCE = 15000, FORGET = 60000, BODY_AGAIN = 3000, DEAD_FOR = 1000, WITNESS = 2000, MOST = 40, SOME = 12;
const KAT = { WEAPONS: 0x0E, ARMOR: 0x10, FOOD: 0x20, DOCS: 0x40, POTIONS: 0x80, RUNES: 0x200, MAGIC: 0x80000000, ALWAYS: 0x101 };
const SKILL = { bodies: 0, weapons: 1, potions: 2, food: 3, armor: 4, magic: 5, runes: 6, docs: 7, area: 8, speed: 9 };
const TABLET = /STONEPLATE|SKILLTABLET/;

const TEXT = {
    pl: { name: "Ognik", called: "Ognik przywołany", sent: "Ognik odesłany", amulet: "Nie masz amuletu wędrującego ognika.", row: "Ognik: przywołany", hint: "wędrujący ognik, potrzebny amulet od Vatrasa" },
    en: { name: "Wisp", called: "The wisp has come", sent: "The wisp is gone", amulet: "You do not have the amulet of the wisp.", row: "Wisp: called", hint: "the wisp of the amulet of Vatras" }
};

/// `game`: {items, npcs} of the game, `variable(name)`: a number of the scripts or null, `fetch(fn)`: runs `fn`, what it takes is not asked of the hooks
function createSummonedWisp({ game, hero, variable, humans, exists, say, language, fetch = fn => fn(), log = () => { } }) {
    let wisp = null, target = null, at = null, flying = false, clock = 0, looked = LOOK, searched = 0, told = -Infinity;
    const skipped = new Map(), dead = new Map();        // a thing or a body -> until when, a body -> since when it is seen
    const t = () => TEXT[language()] || TEXT.en;
    const knows = skill => { const v = variable(`${TALENT}${skill}`); return v !== null && v !== 0; };
    const known = () => variable(`${TALENT}${SKILL.docs}`) !== null && exists(WISP);
    const away = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    const isWisp = c => c !== null && c.valid !== false && c.dead !== true && String(c.instance).toUpperCase() === WISP;
    const markOf = i => `${i.instance} ${Math.round(i.x)} ${Math.round(i.y)} ${Math.round(i.z)}`;
    const isSkipped = key => { const until = skipped.get(key); if (until === undefined) return false; if (until > clock) return true; skipped.delete(key); return false; };

    /// Its fall and its orders end: the game does it for a character that a mod begins to lead. It is given back at once, so nothing is left when this mod stops
    const still = () => { wisp.setPuppet(true); wisp.setPuppet(false); };
    /// it is led from here only while it flies: at rest it is a character as the others (the hero talks to it)
    function release() {
        flying = false; at = null;
    }
    function find() {
        const all = game.npcs.nearby(6000).filter(isWisp), next = all[0] || null;
        if (next === null || wisp === null || next.id !== wisp.id || wisp.valid === false) { release(); target = null; if (next !== null) log(`[wisp] ${next.name} is led by the mod, its talents: ${Object.values(SKILL).filter(knows).join(" ")}`); }
        wisp = next;
    }

    function mask() {
        let m = KAT.ALWAYS;
        const importantToo = !(variable(NOT_IMPORTANT) > 0);
        if (knows(SKILL.weapons)) m |= KAT.WEAPONS;
        if (knows(SKILL.potions)) m |= importantToo ? KAT.POTIONS | KAT.DOCS : KAT.DOCS;      // the tablets are documents
        if (knows(SKILL.food)) m |= KAT.FOOD;
        if (knows(SKILL.armor) && importantToo) m |= KAT.ARMOR;
        if (knows(SKILL.magic)) m |= KAT.MAGIC;
        if (knows(SKILL.runes)) m |= KAT.RUNES;
        if (knows(SKILL.docs)) m |= KAT.DOCS;
        return m >>> 0;
    }
    /// the wisp leaves the keys to the hero, and what somebody would see it steal
    function wanted(i, h, people) {
        const name = String(i.instance).toUpperCase();
        if (/^ITKE/.test(name) && name !== "ITKE_LOCKPICK" || Math.abs(i.y - h.y) > HIGH || isSkipped(markOf(i))) return false;
        if (TABLET.test(name)) { if (!knows(SKILL.potions)) return false; }
        else if (((i.category >>> 0) & KAT.DOCS) !== 0 && !knows(SKILL.docs)) return false;
        return !i.owned || !people().some(c => away(c, i) < WITNESS);
    }
    const inReach = o => Math.hypot(o.x - at.x, o.z - at.z) < REACH && Math.abs(o.y - at.y) < REACH_HIGH;
    const bring = (name, count) => say(`${t().name}: ${name}${count > 1 ? ` x${count}` : ""}`);

    function search(h) {
        const area = knows(SKILL.area) ? AREA_MORE : AREA, from = { x: h.x, y: h.y, z: h.z };
        let around = null;
        const people = () => around || (around = game.npcs.nearby(area + WITNESS).filter(c => !c.isPlayer && !c.dead && !c.unconscious && c.guild < humans()));
        const found = game.items.nearby(area, { ...from, category: mask(), focus: true, limit: Math.min(MOST, SOME + skipped.size) });
        const things = found.filter(i => wanted(i, h, people)).sort((a, b) => away(a, at) - away(b, at));
        if (things.length > 0) return { ...things[0], mark: markOf(things[0]) };
        // the ones that it may not have stand in the way of the farther ones
        if (found.length === Math.min(MOST, SOME + skipped.size)) for (const i of found) skipped.set(markOf(i), clock + BODY_AGAIN);
        if (clock - told > 10000 && found.length > 0) { told = clock; log(`[wisp] ${found.length} things around, none that it may bring`); }
        if (!knows(SKILL.bodies)) return null;
        for (const b of game.items.corpses(area, false, from)) {
            if (Math.abs(b.y - h.y) > HIGH || isSkipped(`body ${b.id}`)) continue;
            // the scripts give a dead one his things first
            if (!dead.has(b.id)) dead.set(b.id, clock);
            if (clock - dead.get(b.id) >= DEAD_FOR) return { ...b, mark: `body ${b.id}`, body: true };
        }
        return null;
    }

    function take() {
        const what = target, options = { fetched: true };
        let taken = false;
        target = null;
        fetch(() => {
            if (what.body) {
                const body = game.items.corpses(REACH, false, { x: what.x, y: what.y, z: what.z }).find(b => b.id === what.id);
                for (const i of body ? body.loot : []) if (game.items.lootCorpse(what.id, i.instanceId, options)) { taken = true; bring(i.name, i.count); }
                return;
            }
            // the numbers of the things change when one is gone
            const item = game.items.nearby(REACH, { x: what.x, y: what.y, z: what.z }).find(i => i.instance === what.instance && away(i, what) < 100);
            if (item === undefined) { taken = true; return; }           // somebody was faster
            taken = game.items.pickup(item.index, options);
            if (taken) bring(item.name, item.count);
        });
        if (!taken) log(`[wisp] the game did not give ${what.name || what.instance}`);
        if (!taken || what.body) skipped.set(what.mark, clock + (taken ? BODY_AGAIN : FORGET));
        searched = SEARCH - AGAIN;
    }

    function fly(goal, dt, far) {
        const d = away(at, goal), speed = (knows(SKILL.speed) ? SPEED_MORE : SPEED) * (far ? 2 : 1);
        flying = true;
        still();
        if (d < 1) return;
        const step = Math.min(1, speed * dt / d), dx = goal.x - at.x, dz = goal.z - at.z;
        for (const k of ["x", "y", "z"]) at[k] += (goal[k] - at[k]) * step;
        wisp.setPosition(at.x, at.y, at.z);
        if (Math.hypot(dx, dz) > 1) wisp.setRotation(Math.atan2(dz, dx) * 180 / Math.PI);
    }
    const beside = h => { const a = h.rotation * Math.PI / 180; return { x: h.x + Math.cos(a) * 120, y: h.y, z: h.z + Math.sin(a) * 120 }; };

    return {
        /// `free`: a world is there and nothing stands still
        tick(dt, free) {
            const h = hero();
            if (!free || h === null || !known()) return;
            dt = Math.min(dt, 100);
            clock += dt; looked += dt; searched += dt;
            if (looked >= LOOK) { looked = 0; find(); }
            if (!isWisp(wisp)) return;
            if (h.dead || h.unconscious || h.talking) { target = null; release(); return; }
            if (at === null) at = { x: wisp.x, y: wisp.y, z: wisp.z };
            else if (!flying) for (const k of ["x", "y", "z"]) at[k] = wisp[k];
            const far = away(at, h);
            if (far > LOST) { target = null; at = beside(h); still(); wisp.setPosition(at.x, at.y, at.z); release(); return; }
            if (target === null && searched >= SEARCH) { searched = 0; target = search(h); if (target !== null) target.since = clock; }
            if (target !== null) {
                if (inReach(target)) { take(); return; }
                if (clock - target.since > PATIENCE) { log(`[wisp] it did not reach ${target.name}`); skipped.set(target.mark, clock + FORGET); target = null; return; }
                fly(target, dt, false);
            }
            else if (far > STAY || flying && far > HOME) fly(beside(h), dt, far > HASTE);
            else release();
        },
        /// the modification has such a wisp, and the player may call it
        known,
        isCalled: () => isWisp(wisp),
        call(on) {
            const h = hero();
            if (h === null) return;
            find();
            if (!on) { if (wisp !== null) { release(); wisp.remove(); wisp = null; target = null; } say(t().sent); return; }
            if (wisp !== null) return;
            if (!AMULETS.some(a => h.hasItem(a))) { say(t().amulet); return; }
            const p = beside(h);
            wisp = game.npcs.spawn(WISP, p.x, p.y, p.z, h.rotation);
            if (wisp) say(t().called); else { wisp = null; log("[wisp] it is not called: the game does not know it"); }
        },
        row: () => ({ label: t().row, hint: t().hint }),
        stop() { release(); target = null; },
        enter() { wisp = null; target = null; at = null; flying = false; skipped.clear(); dead.clear(); looked = LOOK; }
    };
}

exports.createSummonedWisp = createSummonedWisp;
