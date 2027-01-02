// A summoned creature that cannot come after the hero. It walks straight at him, and along the way points only when it stands still: a golem goes round and
// round on stairs, or it is on the floor under him or over him and holds itself for near. What has come no nearer for a few seconds is put behind the
// hero, on his own way: there is a floor there, and a place for a body as wide as that of the creature. Never in a fight, and only the creatures that
// the scripts send after him (ZS_MM_Rtn_Summoned).
"use strict";

const AIV_SUMMONED = 91;                // aivar of a summoned creature: RX_SUMMON_ID
const FOLLOWS = /RTN_SUMMONED/, OWN_WAY = /^(WISP_DETECTOR|HERO_TOTEM_VOB)/;       // the wisp has rules of its own, a totem stands
const EVERY = 500;                      // ms between two looks
const AROUND = 6000;                    // cm: farther away there is the button that calls them
const FAR = 700, FLOOR = 180;           // cm: the scripts are content with 500; another floor
const PLACE = 400, PATIENCE = 5000;     // cm, ms: one that has stayed so long in a circle of this size does not come
const STEP = 120, TRAIL = 40;           // cm between two points of the way of the hero, and how many are kept
const NEAREST = 200, FARTHEST = 1500;   // cm: how far from the hero it is put
const PERSON = 130, WIDE = [50, 150], TALL = [170, 320];      // cm: from another character; the body of a creature
const TURNS = 8, LINES = 30;

/// `ray(from, to)` of world.ray: {y} or null; `variable(name)`: a number of the scripts or null
function createFollowers({ around, hero, variable, ray, log = () => { } }) {
    const seen = new Map();             // the id -> {x, y, z, for}: where it was, and how long it is there
    let trail = [], since = 0, told = 0;
    const note = t => { if (told < LINES) { ++told; log(`[followers] ${t}`); } };
    const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    const circle = Array.from({ length: TURNS }, (_, i) => [Math.cos(i * 2 * Math.PI / TURNS), Math.sin(i * 2 * Math.PI / TURNS)]);
    const floorAt = (x, y, z) => ray(x, y + 60, z, x, y - 100, z);
    const isFree = h => { const s = h.compatibilityState; return !h.dead && !h.unconscious && !h.talking && !(s && (s.swimming || s.diving || s.mob)); };

    /// half of the width and the height of its body
    function sizeOf(c) {
        const b = c.body, box = b && b.box, k = b && b.scale || [1, 1, 1];
        const clamp = (v, [least, most]) => Math.max(least, Math.min(most, v || 0));
        return box ? { wide: clamp(Math.max(box[3] * k[0], box[5] * k[2]), WIDE), tall: clamp((box[4] - box[1]) * k[1], TALL) } : { wide: 90, tall: 220 };
    }
    /// a floor with room for the body around it: on the stairs there is none for a golem
    function hasRoom(x, y, z, { wide, tall }) {
        if (ray(x, y + 30, z, x, y + tall, z) !== null) return false;
        return [60, 130].every(h => circle.every(([dx, dz]) => ray(x, y + h, z, x + dx * wide, y + h, z + dz * wide) === null));
    }
    function placeFor(c, h, others) {
        const size = sizeOf(c), fits = (x, y, z) => {
            if (others.some(o => o.id !== c.id && !o.dead && Math.abs(o.y - y) < 200 && Math.hypot(o.x - x, o.z - z) < PERSON)) return null;
            const floor = floorAt(x, y, z);
            return floor !== null && hasRoom(x, floor.y, z, size) ? { x, y: floor.y, z } : null;
        };
        for (let i = trail.length - 1; i >= 0; --i) {
            const p = trail[i], d = far(p, h);
            if (d < NEAREST || d > FARTHEST || Math.abs(p.y - h.y) > FAR) continue;
            const at = fits(p.x, p.y, p.z);
            if (at !== null) return at;
        }
        // he has just come (a savegame, a teleport): around him, where nothing is between
        for (const r of [250, 400]) for (const [dx, dz] of circle) {
            const x = h.x + dx * r, z = h.z + dz * r;
            if (ray(h.x, h.y + 100, h.z, x, h.y + 100, z) !== null) continue;
            const at = fits(x, h.y, z);
            if (at !== null) return at;
        }
        return null;
    }
    /// it stands there. A puppet has no speed and no orders, it is one for this moment only
    function put(c, at) {
        if (typeof c.setPuppet === "function" && !c.puppet) { c.setPuppet(true); c.setPuppet(false); }
        c.setPosition(at.x, at.y + 5, at.z);
    }

    return {
        /// `free`: a world is there and nothing stands still
        tick(dt, free) {
            if (!free) return;
            since += dt;
            if (since < EVERY) return;
            const ms = Math.min(since, 2 * EVERY), h = hero();
            since = 0;
            const id = variable("RX_SUMMON_ID");
            if (id === null || h === null || h.valid === false || !isFree(h)) { seen.clear(); return; }
            const last = trail[trail.length - 1];
            if (last !== undefined && far(last, h) > 1000) trail = [];                     // he was taken to another place
            if (last === undefined || trail.length === 0 || far(last, h) >= STEP) { if (floorAt(h.x, h.y, h.z) !== null) { trail.push({ x: h.x, y: h.y, z: h.z }); if (trail.length > TRAIL) trail.shift(); } }

            const all = around(AROUND), gone = new Set(seen.keys());
            for (const c of all) {
                if (c.isPlayer || c.dead || c.unconscious || c.aiVar(AIV_SUMMONED) !== id || OWN_WAY.test(String(c.instance).toUpperCase()) || !FOLLOWS.test(String(c.state).toUpperCase())) continue;
                const isFar = far(c, h) > FAR, other = !isFar && Math.abs(c.y - h.y) > FLOOR && !h.sees(c);
                if (!isFar && !other) continue;
                gone.delete(c.id);
                const s = seen.get(c.id);
                if (s === undefined || flat(s, c) > PLACE || Math.abs(s.y - c.y) > PLACE) { seen.set(c.id, { x: c.x, y: c.y, z: c.z, for: 0 }); continue; }
                if ((s.for += ms) < PATIENCE) continue;
                s.for = 0;
                const at = placeFor(c, h, all), who = `${c.name || c.instance} (${c.id})`, was = `${Math.round(far(c, h) / 100)} m from the hero, ${Math.round(c.y - h.y)} cm higher`;
                if (at === null) { note(`${who} does not come, ${was}: there is no room for it near him`); continue; }
                put(c, at);
                seen.delete(c.id);
                note(`${who} did not come, ${was}: it is put ${Math.round(far(at, h) / 100)} m from him, at ${Math.round(at.x)} ${Math.round(at.y)} ${Math.round(at.z)}`);
                return;                             // one at a time
            }
            for (const n of gone) seen.delete(n);
        },
        newGame() { seen.clear(); trail = []; since = 0; }
    };
}

module.exports = { createFollowers };
