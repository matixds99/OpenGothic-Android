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

test("a plugin that has just written an attribute of a character reads its own number, else the one of the game (SnC: the health before and after a hit)", () => {
    const union = memory();
    union.i32 = a => union.u32(a) | 0; union.u16 = union.u8 = union.u32; union.ints = (a, n) => Array.from({ length: n }, (_, i) => union.i32(a + i * 4));
    const objects = objectsOf(union), wolf = Object.assign(character(2), { health: 80, maxHealth: 100, mana: 0, maxMana: 0, strength: 30, dexterity: 10 });
    const ptr = objects.npcObject(wolf), health = ptr + require("../../mods/union/lib/tables.js").G2.fields.oCNpc.attribute;
    assert.strictEqual(objects.changedAttribute(ptr, 0), undefined, "nothing is written yet");
    objects.paint(wolf);
    assert.strictEqual(union.i32(health), 80);
    assert.strictEqual(objects.changedAttribute(ptr, 0), undefined);
    union.u32(health, 27);
    assert.strictEqual(objects.changedAttribute(ptr, 0), 27);
    assert.strictEqual(objects.changedAttribute(ptr, 1), undefined, "the others are of the game");
    assert.strictEqual(objects.changedAttribute(ptr, 9), undefined);
});

test("a plugin asks a companion that is gone for its name: the one that its object has kept, not an error (OnLevelFullLoaded of New Balance)", () => {
    const union = memory(), defined = new Map(), texts = new Map(), N = require("../../mods/union/lib/tables.js").G2;
    union.i32 = a => union.u32(a) | 0; union.u16 = union.u8 = union.u32; union.ints = (a, n) => Array.from({ length: n }, (_, i) => union.i32(a + i * 4));
    union.define = (a, how, fn) => defined.set(a, fn); union.version = 6; union.isPatched = () => false; union.allow = () => { };
    const objects = createObjects({ union, gothic: "G2", engine: { npc: { size: 0x9B0, aiVarCount: 100 } }, game: {}, makeText: (a, t) => { if (typeof t !== "string") throw new Error("no text"); texts.set(a, t); },
        textOf: a => texts.get(a) || "", symbol: () => null, weaponMode: () => 0, log() { }, sound: null, nameOf: () => "" });
    objects.define();
    const wolf = Object.assign(character(2), { instance: "SUMMONED_WOLF", name: "Wilk", health: 80, maxHealth: 100, mana: 0, maxMana: 0, strength: 30, dexterity: 10 });
    const ptr = objects.npcObject(wolf), ask = name => { defined.get(N.functions[name][0][0])(ptr, 0x99); return texts.get(0x99); };
    objects.paint(wolf);
    assert.strictEqual(ask("oCNpc::GetInstanceName"), "SUMMONED_WOLF");
    wolf.valid = false; wolf.instance = wolf.name = undefined;
    assert.strictEqual(ask("oCNpc::GetInstanceName"), "SUMMONED_WOLF");
    assert.strictEqual(ask("oCNpc::GetName"), "");
});

test("a plugin is told that the hero is a creature: only he, only for this question, not as a human", () => {
    const tables = require("../../mods/union/lib/tables.js"), engines = require("../../mods/union/lib/engines.js");
    for (const gothic of ["G2", "G1"]) {
        const at = new Map(), union = { ...memory(), i32: () => 0, u16: () => 0, str: () => "", ints: () => [], allow() { }, isPatched: () => false, define: (a, how, fn) => at.set(a, fn) };
        const hero = Object.assign(character(1), { isPlayer: true, instance: "PC_HERO", guild: 1, name: "", armor: "", animation: () => [] }), game = { player: hero };
        const objects = createObjects({ union, gothic, engine: engines[gothic], game, makeText() { }, setText() { }, textOf: () => "", symbol: n => n === "GIL_SEPERATOR_HUM" ? { value: 21 } : null, weaponMode: () => 0, log() { }, sound: null, nameOf: () => "", script: () => undefined, particles: () => [] });
        objects.define();
        const ask = (who, bits) => at.get(tables[gothic].functions["oCNpc::HasBodyStateModifier"][0][0])(objects.npcObject(who), bits);
        objects.refresh(20, {});
        assert.equal(ask(hero, 0x1000), 0);
        Object.assign(hero, { instance: "BLOODFLY_RUNE", guild: 35 });
        assert.deepEqual([ask(hero, 0x1000), ask(hero, 0x400), ask(Object.assign(character(2), { instance: "BLOODFLY", guild: 35 }), 0x1000)], [1, 0, 0]);
    }
});

/// the hero with a bag and with variables of the scripts, and how often the whole bag was asked for
function withBag(more = {}) {
    const union = Object.assign(memory(), more.union);
    union.i32 = a => union.u32(a) | 0; union.u16 = union.u8 = union.u32; union.ints = (a, n) => Array.from({ length: n }, (_, i) => union.i32(a + i * 4)); union.str = () => "";
    const g = { union, asked: 0, stamp: 1, answers: new Map(), bag: [{ instance: "ITMW_SWORD", instanceId: 7, name: "Sword", count: 1, category: 2, flags: 0, equipped: true }, { instance: "ITFO_APPLE", instanceId: 8, name: "Apple", count: 3, category: 32, flags: 0, equipped: false }] };
    union.allow = () => { }; union.define = (at, how, fn) => g.answers.set(at, fn);
    g.hero = Object.assign(character(1), { isPlayer: true, x: 0, y: 0, z: 0, health: 10, maxHealth: 10, mana: 0, maxMana: 0, strength: 10, dexterity: 10, weaponState: 0, vars: Array(100).fill(0), aiVars() { ++g.varsAsked; return this.vars.slice(); }, aiVar(i) { return this.vars[i]; }, setAiVar(i, v) { this.vars[i] = v; } });
    g.varsAsked = 0;
    const focus = { get: () => null, items: () => { ++g.asked; return g.bag.map(i => ({ ...i })); } };
    if (more.stamps !== false) focus.stamp = () => g.stamp;
    g.objects = createObjects({ union, gothic: "G2", engine: { npc: { size: 0x9B0, aiVarCount: 100 } }, game: { player: g.hero, focus }, makeText() { }, setText() { }, textOf: () => "",
        symbol: () => null, weaponMode: () => 0, log() { }, sound: null, nameOf: () => "", itemData: null });
    return g;
}

const MELEE = 0x737930;
test("the bag is asked for whole only when its stamp is another one, what is worn is written in every frame", () => {
    const g = withBag(), N = require("../../mods/union/lib/tables.js").G2.fields, flags = N.oCItem.flags;
    g.objects.define(); g.objects.refresh(16, null);
    const hero = g.objects.npcObject(g.hero), melee = () => g.answers.get(MELEE)(hero), frame = () => { g.objects.next(); g.objects.refresh(16, null); };
    const sword = melee();
    assert.ok(sword !== 0); assert.strictEqual(g.asked, 1);
    for (let i = 0; i < 5; ++i) { frame(); g.union.u32(sword + flags, 0); assert.strictEqual(melee(), sword); assert.ok((g.union.u32(sword + flags) & 1 << 30) !== 0); g.objects.again(); melee(); }
    assert.strictEqual(g.asked, 1);
    // the flags of what is not worn too
    const apple = [...Array(0x10000)].map((_, k) => 0x20000000 + k * 16).find(a => g.union.u32(a + N.oCItem.amount) === 3 && g.union.u32(a + N.oCItem.mainflag) === 32);
    assert.ok(apple !== undefined);
    g.union.u32(apple + flags, 1 << 30 | 32); frame(); melee(); assert.strictEqual(g.union.u32(apple + flags), 32); assert.strictEqual(g.asked, 1);
    g.bag = [{ ...g.bag[0], equipped: false }, g.bag[1]]; g.stamp = 2;                       // the sword is put away
    frame(); assert.strictEqual(melee(), 0); assert.strictEqual(g.asked, 2);
    // another game with the same bag
    g.objects.leave(false); g.objects.refresh(16, null); melee(); assert.strictEqual(g.asked, 3);
    // an app without the stamp: as before, once in a frame
    const old = withBag({ stamps: false });
    old.objects.define(); old.objects.refresh(16, null);
    for (let i = 0; i < 3; ++i) { old.objects.next(); old.objects.refresh(16, null); old.answers.get(MELEE)(old.objects.npcObject(old.hero)); }
    assert.strictEqual(old.asked, 3);
});

test("the variables of a character go there and back in the app when it can (union.follow), else in JavaScript: the same numbers", () => {
    const at = require("../../mods/union/lib/tables.js").G2.fields.oCNpc.aiscriptvars, last = new Map(), calls = [];
    const follow = function (a, npc, count, back) {
        if (npc === undefined) { last.delete(a); return undefined; }
        let n = 0; calls.push(back === true);
        const old = last.get(a);
        if (back) { if (old) for (let i = 0; i < count; ++i) if (this.i32(a + i * 4) !== old[i]) { old[i] = npc.vars[i] = this.i32(a + i * 4); ++n; } return n; }
        for (let i = 0; i < count; ++i) if (!old || old[i] !== npc.vars[i]) { this.u32(a + i * 4, npc.vars[i]); ++n; }
        last.set(a, npc.vars.slice());
        return n;
    };
    for (const more of [{}, { union: { version: 8, follow } }]) {
        const g = withBag(more);
        g.objects.define();
        g.hero.vars[5] = 7;
        const ptr = g.objects.paint(g.hero, true) + at;
        assert.strictEqual(g.union.i32(ptr + 20), 7);
        g.union.u32(ptr + 24, 9);                                                            // a plugin
        g.hero.vars[5] = 8;                                                                  // the game
        g.objects.paint(g.hero, true);
        const acts = g.objects.acts();
        g.objects.collectOf(ptr - at);
        assert.deepStrictEqual([g.union.i32(ptr + 20), g.hero.vars[5], g.hero.vars[6], g.objects.acts() - acts], [8, 8, 9, 1]);
        assert.strictEqual(g.varsAsked > 0, more.union === undefined);
        g.objects.forget();
    }
    assert.ok(calls.includes(true) && last.size === 0);
});
