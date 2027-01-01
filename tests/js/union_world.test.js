// oCWorld::SearchVobByName for the plugins (mods/union/lib/worldsearch.js): the plugin of New Balance asks for two free points of
// Khorinis, without them the scripts write that the world does not fit the modification.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { defineVobSearch, SEARCH } = require("../../mods/union/lib/worldsearch.js");

function fakeUnion(memory) {
    const answers = new Map();
    return { answers, u32: at => memory.get(at) ?? 0, define: (address, opt, fn) => answers.set(address, { opt, fn }) };
}

test("SearchVobByName: the points of the world, by the name", () => {
    const vtable = 0x83E174, [slot, address] = SEARCH.G2;
    const union = fakeUnion(new Map([[vtable + slot * 4, address]]));
    const points = { FP_SWEEP_MANSION_005: { x: 1, y: 2, z: 3 }, FP_NW_NEWFORT_004: { x: 4, y: 5, z: 6 } };
    const made = [];
    const texts = new Map([[0x100, "FP_SWEEP_MANSION_005"], [0x200, "fp_nw_newfort_004"], [0x300, "FP_NOT_THERE"], [0x400, ""]]);
    assert.equal(defineVobSearch({
        union, gothic: "G2", vtable, world: () => ({ waypoint: n => points[n] || null }), textOf: p => texts.get(p),
        newVob: (name, p) => { made.push([name, p.x, p.y, p.z]); return 0x5000 + made.length * 0x10; }
    }), true);
    const { opt, fn } = union.answers.get(address);
    assert.deepEqual(opt, { args: 1 });
    const first = fn(0x10, 0x100);
    assert.equal(first, 0x5010);
    assert.equal(fn(0x10, 0x200), 0x5020, "the name in small letters finds the point too");
    assert.equal(fn(0x10, 0x300), 0, "an unknown name: nothing, as in the original");
    assert.equal(fn(0x10, 0x400), 0);
    assert.equal(fn(0x10, 0x100), first, "the same vob again: a plugin may keep the pointer");
    assert.deepEqual(made, [["FP_SWEEP_MANSION_005", 1, 2, 3], ["FP_NW_NEWFORT_004", 4, 5, 6]]);
});

test("SearchVobByName: nothing without a world, nothing when the table holds another function", () => {
    const vtable = 0x7DE8CC, [slot, address] = SEARCH.G1;
    const union = fakeUnion(new Map([[vtable + slot * 4, address]]));
    defineVobSearch({ union, gothic: "G1", vtable, world: () => null, textOf: () => "FP_A", newVob: () => 1 });
    assert.equal(union.answers.get(address).fn(0, 0), 0, "in the menu there is no world");

    const other = fakeUnion(new Map([[vtable + slot * 4, 0x123456]]));
    assert.equal(defineVobSearch({ union: other, gothic: "G1", vtable, world: () => null, textOf: () => "", newVob: () => 1 }), false);
    assert.equal(other.answers.size, 0, "another program: the function of the program stays");
    assert.equal(defineVobSearch({ union: other, gothic: "G3", vtable, world: () => null, textOf: () => "", newVob: () => 1 }), false);
});

test("SearchVobByName: the object of the mine of the orcs is where it is in the game, other objects have no answer", () => {
    const vtable = 0x83E174, [slot, address] = SEARCH.G2, union = fakeUnion(new Map([[vtable + slot * 4, address]])), made = [], log = [];
    const at = { kind: "mob", x: 2093.6, y: -2620, z: -484.2 };
    let there = true, name = "MOB_EVT_TRAILER_17";
    defineVobSearch({ union, gothic: "G2", vtable, world: () => ({ waypoint: () => null, vob: n => there && (n === "MOB_EVT_TRAILER_17" || n === "CHEST") ? { ...at } : null }), textOf: () => name,
        newVob: (n, p) => { made.push([n, p.x, p.y, p.z]); return made.length * 0x10; }, log: t => log.push(t) });
    const ask = () => union.answers.get(address).fn(0, 1);
    assert.equal(ask(), 0x10); assert.equal(ask(), 0x10);
    assert.deepEqual(made, [["MOB_EVT_TRAILER_17", 2093.6, -2620, -484.2]]);
    at.x = 3000; assert.equal(ask(), 0x20, "it has been moved: the plugin sees that");
    there = false; assert.equal(ask(), 0);
    there = true; name = "CHEST"; assert.equal(ask(), 0);
    assert.deepEqual(log, ["[world] a plugin looks for MOB_EVT_TRAILER_17: it is at 2093.6 -2620.0 -484.2"]);
});
