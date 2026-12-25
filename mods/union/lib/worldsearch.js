// oCWorld::SearchVobByName for the plugins: a free point or a way point of the world of OpenGothic, by its name.
//
// The world that the plugins see (lib/objects.js) has no vobs, so the function of the program found nothing. The plugin of
// New Balance (UNION_ABI.DLL, 0x102C07B7) asks in Khorinis for FP_SWEEP_MANSION_005 and FP_NW_NEWFORT_004: without them it sets
// RX_CheckNwVobs, and the scripts (RX_CheckLoop) write "Plik z lokalizacją Khorinis nie pasuje do modyfikacji New Balance!" again
// and again. Here the points of the world answer.
//
// The function is virtual: the plugin takes it from the table of the virtual functions of oCWorld (gothic-api: the place 19 in
// Gothic II, 18 in Gothic I). The answer is set only when that place holds the function of the program that gothic-api names.
"use strict";

/// [the place in the table of oCWorld, the address of oCWorld::SearchVobByName] (gothic-api, oWorld.h and zWorld.h)
const SEARCH = { G2: [19, 0x780610], G1: [18, 0x6D7400] };

/// `vtable` the table of the virtual functions of oCWorld, `world()` the world of the game (world.waypoint), `textOf(ptr)` reads a
/// zSTRING, `newVob(name, {x, y, z})` makes a vob in the memory of the plugins. true: the answer is set
function defineVobSearch({ union, gothic, vtable, world, textOf, newVob }) {
    const s = SEARCH[gothic];
    if (s === undefined || !vtable || union.u32(vtable + s[0] * 4) !== s[1]) return false;
    const vobs = new Map();                                  // the name -> the vob, a plugin may keep the pointer
    union.define(s[1], { args: 1 }, (self, name) => {
        const n = textOf(name), w = world();
        if (!n || w === null || typeof w.waypoint !== "function") return 0;
        const key = n.toUpperCase(), p = w.waypoint(n) || (key !== n ? w.waypoint(key) : null);
        if (p === null || p === undefined) return 0;
        let v = vobs.get(key);
        if (v === undefined) vobs.set(key, v = newVob(key, p));
        return v;
    });
    return true;
}

exports.defineVobSearch = defineVobSearch;
exports.SEARCH = SEARCH;
