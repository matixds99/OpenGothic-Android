// What happens when the hero tries a door. The game says no in many ways, and some of them are silent: the door is not in the focus, there is no room
// at its handle, the characters have no animation for it. Every step is a line of the log: which door, what it wants and where it stopped.
//
// And the rule of the original for the focus (oCNpc::CollectFocusVob, oCNpc::FocusCheck): one ray from the breast to the middle of the door, the door
// itself does not count. OpenGothic also wants to see the place at its handle where the hero stands then: a door whose place is in the threshold or in
// the wall never came into the focus (the houses of The Chronicles of Myrtana).
"use strict";

const FOCUS_PLACE = "oCNpc::CollectFocusVob", DOOR_SCHEME = "DOOR";
const REACH = 400, LEVEL = 200, BREAST = 120, PART = 0.95;      // cm: how far a door may be, how much higher or lower, where the ray begins and its part of the way
const AROUND = 80;                                              // cm: a hit so near to the door is the door, its frame or the wall that it is in
const VIEW = 30;                                                // degrees: the focus of the scripts for a mob
const KEEP = 150;                                               // ms: the answer for a door is good for so long
const STILL = 2500, SPOT = 100, FAR = 1000, AHEAD = 250, SPOTS = 40;     // ms, cm: the hero stands with nothing in the focus, how far around him and before him the log looks
const DOOR = "oCMobDoor", LINES = 80, LOOK = 500, NEAR = 200, WAIT = 3000;
/// the order of the values of a mob at the places of the game (Interactive::MOB_ARGS)
const NAME = 0, SCHEME = 1, STATE = 2, STATES = 3, CONDITION = 5, WITH = 6, FOCUS = 8, KEY = 9, CODE = 10, CLASS = 11;

/// what the door wants, in words. `count(instance)`: how many of a thing the hero has, `picks`: {talent, tools}
function wantsOf(args, count, picks) {
    const list = [], has = name => count(name) > 0 ? "he has it" : "he does not have it";
    if (args[KEY]) list.push(`the key ${args[KEY]} (${has(args[KEY])})`);
    if (args[CODE]) list.push(`a lockpick, ${args[CODE].length} moves (the talent ${picks.talent}, lockpicks ${picks.tools})`);
    if (args[CONDITION]) list.push(`the function ${args[CONDITION]}`);
    if (args[WITH]) list.push(`the thing ${args[WITH]} (${has(args[WITH])})`);
    return list.length === 0 ? "nothing" : list.join(", ");
}

const titleOf = (name, scheme, focus) => `"${name || "without a name"}" (${scheme || "no scheme"}${focus ? `, ${focus}` : ""})`;

const angleTo = (h, d) => { const a = Math.abs(h.rotation - Math.atan2(d.z - h.z, d.x - h.x) * 180 / Math.PI) % 360; return a > 180 ? 360 - a : a; };

/// what is between the breast of the hero and the door: null when he sees it, or {far (cm from the door), object}. `ray(x, y, z, x, y, z)` of the world
function between(h, d, ray) {
    const y = h.y + BREAST, x = h.x + (d.x - h.x) * PART, z = h.z + (d.z - h.z) * PART, hit = ray(h.x, y, h.z, x, y, z);
    if (hit === null || hit === undefined) return null;
    const far = Math.hypot(hit.x - d.x, hit.z - d.z);
    return far <= AROUND ? null : { far, object: hit.object === true };
}

/// `around` and `own` of lib/places.js, `hero()`: the hero or null, `door(x, y, z, radius)`: the nearest door or null, `focus()`: what is in the focus or null,
/// `mobOf(hero)`: the scheme of the mob that he uses, "" without one, `count(hero, instance)`, `picks(hero)`, `ray`: world.ray or null
function createDoors({ around, own, ray = null, hero, door, focus, mobOf, count, picks, log = () => { } }) {
    let lines = 0, last = "", wait = 0, tried = null, near = null, seen = null, stands = null, spots = 0;
    const told = new Set(), helped = new Set(), unseen = new Set();
    const note = text => { if (lines < LINES && text !== last) { ++lines; last = text; log(`[door] ${text}`); } };
    const isDoor = (self, args) => self && self.isPlayer && args[CLASS] === DOOR;

    /// the hero stands in front of a door and nothing is between them
    function sees(h) {
        const d = door(h.x, h.y, h.z, REACH);
        if (!d || Math.abs(d.y - h.y) > LEVEL || angleTo(h, d) > VIEW || between(h, d, ray) !== null) return false;
        const id = `${d.name} ${Math.round(d.x)} ${Math.round(d.y)} ${Math.round(d.z)}`;
        if (!helped.has(id)) { helped.add(id); note(`${titleOf(d.name, d.scheme)} at ${Math.round(d.x)} ${Math.round(d.y)} ${Math.round(d.z)}: the place at its handle is not to be seen, the door is: it comes into the focus as in the original`); }
        return true;
    }
    if (ray !== null) own(FOCUS_PLACE, (self, [what, scheme]) => {
        if (self && self.isPlayer && unseen.size < 20) unseen.add(`${String(scheme) || "no scheme"}${what ? ` ${what}` : ""}`);
        if (!self || !self.isPlayer || String(scheme).toUpperCase() !== DOOR_SCHEME) return undefined;
        if (seen === null) seen = { left: KEEP, yes: sees(self) };
        return seen.yes ? 1 : undefined;
    });

    around("oCMobInter::CanInteractWith", (self, args, original) => {
        if (!isDoor(self, args)) return undefined;
        const r = original();
        note(`${titleOf(args[NAME], args[SCHEME], args[FOCUS])}, state ${args[STATE]} of ${args[STATES]}: the hero tries it, it wants ${wantsOf(args, n => count(self, n), picks(self))}: ${r ? "he may" : "the game says no"}`);
        return r;
    });
    around("oCMobInter::StartInteraction", (self, args) => {
        if (isDoor(self, args)) tried = { title: titleOf(args[NAME], args[SCHEME], args[FOCUS]), from: args[STATE], at: 0 };
        return undefined;
    });
    around("oCMobInter::StopInteraction", (self, args) => {
        if (isDoor(self, args)) {
            const title = titleOf(args[NAME], args[SCHEME], args[FOCUS]);
            note(tried !== null && tried.from === args[STATE] ? `${title}: the hero leaves it, it did not move (state ${args[STATE]}): no animation of the characters for it?`
                : `${title}: the hero leaves it, state ${args[STATE]} of ${args[STATES]}`);
            tried = null;
        }
        return undefined;
    });

    const wayOf = (h, d) => {
        if (ray === null) return "";
        const b = between(h, d, ray);
        return `, ${Math.round(angleTo(h, d))} degrees from where he looks, ${Math.round(d.y - h.y)} cm higher, ${b === null ? "nothing is between them" : `${b.object ? "an object" : "the world"} is between them, ${Math.round(b.far)} cm from the door`}`;
    };

    /// the hero stands and nothing is in the focus: what is before him and where the next door is that the game can use
    function spot(h, f) {
        const moved = stands === null || Math.hypot(h.x - stands.x, h.z - stands.z) > SPOT || Math.abs(angleTo(h, { x: h.x + stands.dx, z: h.z + stands.dz })) > VIEW;
        if (moved || f !== null) {
            unseen.clear();
            stands = { x: h.x, z: h.z, dx: Math.cos(h.rotation * Math.PI / 180) * 100, dz: Math.sin(h.rotation * Math.PI / 180) * 100, left: STILL };
            return;
        }
        if (stands.left <= 0 || (stands.left -= LOOK) > 0 || ray === null || spots >= SPOTS) return;
        ++spots;
        const y = h.y + BREAST, hit = ray(h.x, y, h.z, h.x + stands.dx / 100 * AHEAD, y, h.z + stands.dz / 100 * AHEAD), d = door(h.x, h.y, h.z, FAR);
        const ahead = hit ? `${hit.object ? "an object" : "the world"} is ${Math.round(Math.hypot(hit.x - h.x, hit.z - h.z))} cm before him` : `nothing is before him for ${AHEAD} cm`;
        const next = d ? `the next door is ${titleOf(d.name, d.scheme)}, ${Math.round(Math.hypot(d.x - h.x, d.y - h.y, d.z - h.z))} cm away${wayOf(h, d)}` : `there is no door that can be used within ${FAR / 100} m`;
        log(`[door] the hero stands at ${Math.round(h.x)} ${Math.round(h.y)} ${Math.round(h.z)}, nothing is in the focus: ${ahead}, ${next}${unseen.size > 0 ? `; before him, but not to be seen: ${[...unseen].join(", ")}` : ""}`);
    }

    /// the frame after a try: the hero is at the door or there was no room for him; twice in a second: a door beside him that the focus does not take
    function look(dt) {
        if (seen !== null && (seen.left -= dt) <= 0) seen = null;
        const h = hero();
        if (h === null) { tried = near = null; return; }
        if (tried !== null && tried.at === 0) {
            if (mobOf(h) === "") { note(`${tried.title}: the hero is not at it, there is no room for him at its handle (${Math.round(h.x)} ${Math.round(h.y)} ${Math.round(h.z)})`); tried = null; }
            else tried.at = 1;
        }
        if ((wait -= dt) > 0) return;
        wait = LOOK;
        if (mobOf(h) === "" && h.weaponState === 0) spot(h, focus() || null); else stands = null;
        const d = lines < LINES ? door(h.x, h.y, h.z, NEAR) : null;
        if (d === null || d === undefined) { near = null; return; }
        const id = `${d.name} ${Math.round(d.x)} ${Math.round(d.y)} ${Math.round(d.z)}`;
        if (told.has(id) || mobOf(h) !== "" || h.weaponState !== 0) return;
        if (near === null || near.id !== id) near = { id, left: WAIT };
        const f = focus() || null, taken = f !== null && f.kind === "mob" && f.door;
        if (!taken && (near.left -= LOOK) > 0) return;
        told.add(id);
        note(`${titleOf(d.name, d.scheme)} at ${Math.round(d.x)} ${Math.round(d.y)} ${Math.round(d.z)}, ${Math.round(Math.hypot(d.x - h.x, d.y - h.y, d.z - h.z))} cm from the hero, ${d.locked ? "locked" : "not locked"}${d.key ? `, the key ${d.key}` : ""}: ${taken ? "in the focus" : `not in the focus for ${WAIT / 1000} s (there: ${f === null ? "nothing" : `${f.kind} ${f.name || f.scheme || ""}`})${wayOf(h, d)}`}`);
    }
    let broken = false;
    return {
        /// a log is not worth a game that stands still: it ends with the first error
        tick(dt) {
            if (broken) return;
            try { look(dt); } catch (e) { broken = true; log(`[door] the log of the doors ends: ${e && e.message || e}`); }
        }
    };
}

exports.createDoors = createDoors;
exports.wantsOf = wantsOf;
