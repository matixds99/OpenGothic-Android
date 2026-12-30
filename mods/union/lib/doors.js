// What happens when the hero tries a door. The game says no in many ways, and some of them are silent: the door is not in the focus, there is no room
// at its handle, the characters have no animation for it. Every step is a line of the log: which door, what it wants and where it stopped.
// Nothing of the game changes here.
"use strict";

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

/// `around` of lib/places.js, `hero()`: the hero or null, `door(x, y, z, radius)`: the nearest door or null, `focus()`: what is in the focus or null,
/// `mobOf(hero)`: the scheme of the mob that he uses, "" without one, `count(hero, instance)`, `picks(hero)`
function createDoors({ around, hero, door, focus, mobOf, count, picks, log = () => { } }) {
    let lines = 0, last = "", wait = 0, tried = null, near = null;
    const told = new Set();
    const note = text => { if (lines < LINES && text !== last) { ++lines; last = text; log(`[door] ${text}`); } };
    const isDoor = (self, args) => self && self.isPlayer && args[CLASS] === DOOR;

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

    /// the frame after a try: the hero is at the door or there was no room for him; twice in a second: a door beside him that the focus does not take
    function look(dt) {
        const h = hero();
        if (h === null) { tried = near = null; return; }
        if (tried !== null && tried.at === 0) {
            if (mobOf(h) === "") { note(`${tried.title}: the hero is not at it, there is no room for him at its handle (${Math.round(h.x)} ${Math.round(h.y)} ${Math.round(h.z)})`); tried = null; }
            else tried.at = 1;
        }
        if ((wait -= dt) > 0) return;
        wait = LOOK;
        const d = lines < LINES ? door(h.x, h.y, h.z, NEAR) : null;
        if (d === null || d === undefined) { near = null; return; }
        const id = `${d.name} ${Math.round(d.x)} ${Math.round(d.y)} ${Math.round(d.z)}`;
        if (told.has(id) || mobOf(h) !== "" || h.weaponState !== 0) return;
        if (near === null || near.id !== id) near = { id, left: WAIT };
        const f = focus() || null, taken = f !== null && f.kind === "mob" && f.door;
        if (!taken && (near.left -= LOOK) > 0) return;
        told.add(id);
        note(`${titleOf(d.name, d.scheme)} at ${Math.round(d.x)} ${Math.round(d.y)} ${Math.round(d.z)}, ${Math.round(Math.hypot(d.x - h.x, d.y - h.y, d.z - h.z))} cm from the hero, ${d.locked ? "locked" : "not locked"}${d.key ? `, the key ${d.key}` : ""}: ${taken ? "in the focus" : `not in the focus for ${WAIT / 1000} s (there: ${f === null ? "nothing" : `${f.kind} ${f.name || f.scheme || ""}`})`}`);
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
