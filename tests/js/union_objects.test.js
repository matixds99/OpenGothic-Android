// The object of a character in the memory of the plugins is its pointer for Ikarus too (npc.pointer, common/union/sharedmemory.h):
// mods/union/lib/objects.js binds it when it makes it and unbinds it when the character is gone.
"use strict";

const test = require("node:test");
const assert = require("node:assert");
const { createObjects } = require("../../mods/union/lib/objects.js");

/// the memory of the plugins: blocks one after another at 0x20000000
function memory() {
    const words = new Map();
    let next = 0x20000000;
    return {
        u32: (a, v) => v === undefined ? (words.get(a) || 0) : words.set(a, v >>> 0),
        f32: (a, v) => v === undefined ? (words.get(a) || 0) : words.set(a, v),
        alloc(size) { const a = next; next += (size + 15) & ~15; return a; },
        free() { },
        call() { throw new Error("no code here"); }
    };
}

/// a character of the game: `pointer` as the engine has it (0: none)
function character(id) {
    const c = { id, serial: id, valid: true, binds: 0 };
    let pointer = 0;
    Object.defineProperty(c, "pointer", { get: () => pointer, set: v => { pointer = v; c.binds++; }, enumerable: true });
    return c;
}

const objectsOf = union => createObjects({ union, gothic: "G2", engine: { npc: { size: 0x9B0, aiVarCount: 100 } }, game: {}, makeText() { }, textOf: () => "",
    symbol: () => null, weaponMode: () => 0, log() { }, sound: null, nameOf: () => "" });

test("a character has the object of the plugins as its pointer", () => {
    const objects = objectsOf(memory());
    const hero = character(1), other = character(2);
    const a = objects.npcObject(hero), b = objects.npcObject(other);
    assert.ok(a >= 0x20000000 && b >= 0x20000000 && a !== b);
    assert.deepStrictEqual([hero.pointer, other.pointer], [a, b]);
    // once: the same address is not given again
    objects.npcObject(hero);
    assert.strictEqual(hero.binds, 1);
    // the side of the engine has forgotten it (a new game): it is given again
    hero.pointer = 0;
    assert.strictEqual(objects.npcObject(hero), a);
    assert.strictEqual(hero.pointer, a);
});

test("a character that is gone has no object", () => {
    const objects = objectsOf(memory());
    const hero = character(1), other = character(2);
    objects.npcObject(hero);
    objects.npcObject(other);
    // another world: the other one is not there, the hero is
    other.valid = false;
    objects.leave(true);
    assert.notStrictEqual(hero.pointer, 0);
    // all of them are made again
    objects.forget();
    assert.strictEqual(hero.pointer, 0);
});

test("a character without a pointer (an old APK) is only an object of the plugins", () => {
    const objects = objectsOf(memory());
    const c = { id: 3, serial: 3, valid: true };
    assert.ok(objects.npcObject(c) >= 0x20000000);
    assert.ok(!("pointer" in c));
});
