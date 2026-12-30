// Who goes with a thing that moves: the boat of the druid to the West Coast of New Balance, a lift, a platform. In the original engine a character stands
// on the thing under his feet and it carries him (zCAIPlayer); in OpenGothic it went away under him, and the boat sailed without the hero.
// The program says that a mover begins to move and carries the characters it is told (world.vob({trigger}, {riders})), who they are is said here.
"use strict";

const PLACE = "zCMover::StartMovingToKey", TELEPORT = "oCNpc::BeamTo", MEMBER = "AIV_PARTYMEMBER";
const SIDE = 50, UNDER = 50, OVER = 250;        // cm beside the box, under and over it: the scripts and the plugin look the same way down
const EDGE = 20, KEPT = 200;                    // cm beside it for one who gets on it, and for one who rides: a boat turns and its box does not
const FLAT = 60;                                // cm under the top of a thing that goes in a circle: a platform and not the wheel of a mill beside him
const THIN = 60;                                // cm, half of the thickness: a door or a gate, nobody stands on it
const NEAR = 5000, AROUND = 2500;               // cm: the hero is there, the ones around him
const WORLD = 1e6;
const STEP = 40;                                // cm under the feet: closer than this the ground of the world carries him
const BESIDE = 80, UP = 20;                     // cm: the place of a companion next to the hero
const LOOP_MS = 500;                            // a mover that goes in a circle all the time is looked at so often
const BOARDING_MS = 5000;                       // the scripts send the companions somewhere when the boat has just begun to sail

/// `v` of world.vob: does the character stand over its box
function standsOn(v, npc, side = SIDE) {
    if (!v || !Array.isArray(v.box)) return false;
    const [x, y, z, hx, hy, hz] = v.box;
    return Math.abs(npc.x - x) <= hx + side && Math.abs(npc.z - z) <= hz + side && npc.y >= y - hy - UNDER && npc.y <= y + hy + OVER;
}
const moves = v => v.mover === 1 || v.mover === 3;

/// `world`, `npcs` of the game or null, `around` of lib/places.js, `hero()`, `number(name)`: a number of the scripts or null
function createMovers({ world, npcs, around, hero, number, now = () => Date.now(), log = () => { } }) {
    const able = world !== null && typeof world.vob === "function" && npcs !== null && typeof npcs.nearby === "function";
    const active = new Map();                   // number of the trigger -> {name, loop, first, at}
    let aboard = -Infinity, said = 0;
    const note = text => { if (said < 40) { ++said; log(`[mover] ${text}`); } };

    if (!able || !around(PLACE, (self, [name, id, loop]) => { active.set(id, { name, loop: loop !== 0, first: true, at: -Infinity }); return undefined; })) return { tick() { }, enter() { }, leave() { } };

    /// the ground of the world right under his feet and not the thing that moves
    function onGround(npc) {
        if (typeof world.ray !== "function") return false;
        const hit = world.ray(npc.x, npc.y + STEP, npc.z, npc.x, npc.y - STEP, npc.z);
        return hit !== null && hit.object === false;
    }
    const lives = npc => npc.valid !== false && !npc.dead;
    const member = () => number(MEMBER);
    const isCompanion = (npc, at) => at !== null && !npc.isPlayer && lives(npc) && !npc.unconscious && npc.aiVar(at) === 1;
    let side = 1;
    function beside(h, npc) {
        const a = h.rotation * Math.PI / 180 + side * Math.PI / 2;
        side = -side;
        npc.setPosition(h.x + Math.cos(a) * BESIDE, h.y + UP, h.z + Math.sin(a) * BESIDE);
    }

    function carry(id, m, h, time) {
        if (m.loop && time - m.at < LOOP_MS) return;
        m.at = time;
        const v = world.vob({ trigger: id });
        if (v === null || !moves(v) || !Array.isArray(v.box)) { active.delete(id); return; }
        const first = m.first, before = m.riders || new Set(), riders = [], [x, y, z] = v.box, top = y + v.box[4];
        const rides = npc => lives(npc) && standsOn(v, npc, before.has(npc.id) ? KEPT : EDGE) && (!m.loop || npc.y >= top - FLAT) && !onGround(npc);
        if (Math.hypot(h.x - x, h.y - y, h.z - z) <= NEAR && Math.min(v.box[3], v.box[5]) >= THIN) {
            for (const npc of [h, ...npcs.nearby(AROUND).filter(n => !n.isPlayer)]) if (rides(npc)) riders.push(npc);
        }
        m.first = false;
        if (riders.length > 0 && riders[0].isPlayer) {
            if (first && !m.loop) {
                // the companions go on board with him, wherever they are
                const at = member(), has = new Set(riders.map(r => r.id)), late = npcs.nearby(WORLD).filter(n => isCompanion(n, at) && !has.has(n.id));
                for (const n of late) { beside(h, n); riders.push(n); }
                aboard = time;
                note(`${m.name} starts with the hero, ${riders.length - 1} with him${late.length > 0 ? `, on board now: ${late.map(n => n.name || n.instance).join(", ")}` : ""}`);
            }
        }
        if (riders.length > 0 || before.size > 0) world.vob({ trigger: id }, { riders });
        m.riders = new Set(riders.map(r => r.id));
    }

    // AI_Teleport: the scripts of the West Coast put Fregyal to a point far away from the boat, when it has just begun to sail
    around(TELEPORT, (self, [point], original) => {
        const from = { x: self.x, y: self.y, z: self.z }, r = original() | 0, h = hero();
        // the free point of the place that he has left is not his any more: he went back to it, down a cliff (Hoshkar)
        if (typeof self.leavePoint === "function" && Math.hypot(self.x - from.x, self.y - from.y, self.z - from.z) > 300) self.leavePoint(300);
        if (h !== null && h !== undefined && now() - aboard < BOARDING_MS && now() >= aboard && isCompanion(self, member())) {
            beside(h, self);
            note(`${self.name || self.instance} goes with the hero and not to ${point}`);
        }
        return r;
    });

    return {
        tick() {
            if (active.size === 0) return;
            const h = hero();
            if (h === null || h === undefined) return;
            const time = now();
            for (const [id, m] of [...active]) carry(id, m, h, time);
        },
        /// a world is there: the movers that its savegame has in motion have said so while it was loaded
        enter() { for (const m of active.values()) m.first = false; aboard = -Infinity; },
        /// the old world goes, the next one numbers its movers anew
        leave() { active.clear(); aboard = -Infinity; }
    };
}

exports.createMovers = createMovers;
exports.standsOn = standsOn;
