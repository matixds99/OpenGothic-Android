// How far a blow reaches, as in the original engine (oCNpc::IsInFightRange, IsSameHeight), for a game without plugins of the DLL. With them lib/hooks.js
// answers, from the memory of the original engine.
// OpenGothic measures from the root of one model to the root of the other one, as they are in the file. The root of a scavenger is there one metre behind
// its body: the hero stood right before its beak and did not reach it (The Chronicles of Myrtana).
"use strict";

const REACH = "oCNpc::GetFightRange";
const YES = 10000, NO = 1;                 // cm: the game compares its own distance with the answer
const FISTS = 1, ONE_HAND = 2, TWO_HANDS = 3;
const HUGE = 1500, LINES = 40;

/// the box of a character along the axes of the world: {x, z: its middle, wide, long: its half sizes, low, high}, null when the game does not tell
function boxOf(c, b) {
    if (!b || !Array.isArray(b.box) || !Array.isArray(b.scale)) return null;
    const s = b.scale, half = (v, i) => Math.abs(v[i + 3] - v[i]) / 2, all = b.bounds;
    // the box of the whole model counts, but the arms of a man are not his body: he is not wider than long
    const fits = Array.isArray(all) && [0, 1, 2].every(i => half(all, i) > 0 && half(all, i) * 2 < HUGE);
    const wide = Math.max(half(b.box, 0), fits ? Math.min(half(all, 0), half(all, 2)) : 0) * s[0], long = Math.max(half(b.box, 2), fits ? half(all, 2) : 0) * s[2];
    const mx = (b.box[0] + b.box[3]) / 2 * s[0], mz = (b.box[2] + b.box[5]) / 2 * s[2];
    const a = (90 - c.rotation) * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a), v = fits ? all : b.box;
    return { x: c.x + cos * mx + sin * mz, z: c.z - sin * mx + cos * mz, ahead: mz, body: long,
        wide: Math.abs(cos) * wide + Math.abs(sin) * long, long: Math.abs(sin) * wide + Math.abs(cos) * long,
        low: c.y, high: c.y + Math.max(1, (v[4] - Math.min(0, v[1])) * s[1]) };
}

/// the way on the ground from the middle of `a` to the box of `b`, on the line between their middles
function wayTo(a, b, box) {
    const dx = b.x - a.x, dz = b.z - a.z, far = Math.hypot(dx, dz);
    if (far < 1) return 0;
    let from = -Infinity, to = Infinity;
    for (const [at, step, middle, size] of [[a.x, dx / far, box.x, box.wide], [a.z, dz / far, box.z, box.long]]) {
        if (Math.abs(step) < 1e-6) { if (Math.abs(middle - at) > size) return far; continue; }
        const one = (middle - size - at) / step, two = (middle + size - at) / step;
        from = Math.max(from, Math.min(one, two)); to = Math.min(to, Math.max(one, two));
    }
    return from > to || from > far ? far : Math.max(0, from);
}

/// the original calls it the same height while a quarter of the other one is not above or below
function sameHeight(a, b) {
    const quarter = (b.high - b.low) / 4;
    return a.low > b.low ? b.high - quarter >= a.low : a.high - quarter >= b.low;
}

/// `own` of lib/places.js, `ready()`: this rule is asked (not while the plugins run)
function createFightReach({ own, gothic, ready = () => true, log = () => { } }) {
    if (gothic === "G1") return false;
    const told = new Set(), nameOf = c => c.isPlayer ? "the hero" : c.name || c.instance;
    return own(REACH, (self, [target, def, walking]) => {
        if (!ready() || !self || !target || self.weaponState < FISTS || self.weaponState > TWO_HANDS) return undefined;
        const mine = self.body, his = target.body, me = boxOf(self, mine), box = boxOf(target, his);
        if (me === null || box === null || !Array.isArray(mine.fightRange) || !(mine.fightRange[0] > 0)) return undefined;
        const armed = self.weaponState >= ONE_HAND && mine.weaponRange > 0;
        const reach = mine.fightRange[0] + (armed ? mine.weaponRange : mine.fightRange[1]);
        const key = `${nameOf(self)} ${armed ? self.weaponItem : "the fists"} ${nameOf(target)}`;
        if (walking === 0 && (self.isPlayer || target.isPlayer) && told.size < LINES && !told.has(key)) {
            told.add(key);
            log(`[range] ${nameOf(self)} (${armed ? self.weaponItem : "the fists"}) reaches the body of ${nameOf(target)} from ${Math.round(reach)} cm, as in the original engine; its body is ${Math.round(box.body * 2)} cm long, its middle ${Math.round(box.ahead)} cm ahead (the game: ${def} between the roots)`);
        }
        return wayTo(self, target, box) <= reach + (walking || 0) && sameHeight(me, box) ? YES : NO;
    });
}

exports.createFightReach = createFightReach;
exports.wayTo = wayTo;
exports.boxOf = boxOf;
