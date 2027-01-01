// oCWorld::SearchVobByName for the plugins: a free point or a way point of the world of OpenGothic, by its name.
//
// The world that the plugins see (lib/objects.js) has no vobs, so the function of the program found nothing. The plugin of
// New Balance (UNION_ABI.DLL, 0x102C07B7) asks in Khorinis for FP_SWEEP_MANSION_005 and FP_NW_NEWFORT_004: without them it sets
// RX_CheckNwVobs, and the scripts (RX_CheckLoop) write "Plik z lokalizacją Khorinis nie pasuje do modyfikacji New Balance!" again
// and again. Here the points of the world answer.
//
// It asks for an object too: in the mine of the orcs (0x100C0EA0) MOB_EVT_TRAILER_17 has to stand at 2093.6 -2620 -484.2, 50 cm at most, or it
// writes in red that the objects of the mine are damaged. The object of the game answers for it with the place where it really is. Only for
// the names of OBJECTS: what a plugin changes in any other object would be lost in the copy, without an answer it knows that.
//
// The function is virtual: the plugin takes it from the table of the virtual functions of oCWorld (gothic-api: the place 19 in
// Gothic II, 18 in Gothic I). The answer is set only when that place holds the function of the program that gothic-api names.
"use strict";

/// [the place in the table of oCWorld, the address of oCWorld::SearchVobByName] (gothic-api, oWorld.h and zWorld.h)
const SEARCH = { G2: [19, 0x780610], G1: [18, 0x6D7400] };

const OBJECTS = new Set(["MOB_EVT_TRAILER_17"]);

/// `vtable` the table of the virtual functions of oCWorld, `world()` the world of the game (world.waypoint), `textOf(ptr)` reads a
/// zSTRING, `newVob(name, {x, y, z})` makes a vob in the memory of the plugins. true: the answer is set
function defineVobSearch({ union, gothic, vtable, world, textOf, newVob, log = () => { } }) {
    const s = SEARCH[gothic];
    if (s === undefined || !vtable || union.u32(vtable + s[0] * 4) !== s[1]) return false;
    const vobs = new Map();                                  // the name -> [the vob, x, y, z], a plugin may keep the pointer
    const told = new Set();
    union.define(s[1], { args: 1 }, (self, name) => {
        const n = textOf(name), w = world();
        if (!n || w === null || typeof w.waypoint !== "function") return 0;
        const key = n.toUpperCase(), thing = OBJECTS.has(key) && typeof w.vob === "function";
        const p = thing ? w.vob(key) : w.waypoint(n) || (key !== n ? w.waypoint(key) : null);
        if (thing && !told.has(key)) { told.add(key); log(`[world] a plugin looks for ${key}: ${p ? `it is at ${[p.x, p.y, p.z].map(v => v.toFixed(1)).join(" ")}` : "it is not there"}`); }
        if (p === null || p === undefined) return 0;
        let v = vobs.get(key);
        if (v === undefined || thing && (v[1] !== p.x || v[2] !== p.y || v[3] !== p.z)) vobs.set(key, v = [newVob(key, p), p.x, p.y, p.z]);
        return v[0];
    });
    return true;
}

exports.defineVobSearch = defineVobSearch;
exports.SEARCH = SEARCH;
