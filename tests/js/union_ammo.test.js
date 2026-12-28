// The arrows that a plugin asks for (mods/union/lib/objects.js): New Balance made a new arrow each time the bow was put away, because the hero
// had none for it, in the bag and in the hand; the archers got new ones too. And every function that has an answer must be in the tables
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs"), path = require("node:path");
const { createObjects } = require("../../mods/union/lib/objects.js");
const { speedText } = require("../../mods/union/lib/tools.js");
const { followJournal, nameLists } = require("../../mods/union/lib/journal.js");
const tables = require("../../mods/union/lib/tables.js");
const engines = require("../../mods/union/lib/engines.js");

const ARROW = 601, NAMES = { 600: "ITRW_BOW", [ARROW]: "ITRW_ARROW" };

function world(gothic, player, more = {}) {
    const words = new Map(), texts = new Map(), at = new Map(), log = [];
    let next = 0x20000000;
    const u32 = (a, v) => v === undefined ? words.get(a) || 0 : void words.set(a, v >>> 0), i32 = a => u32(a) | 0;
    const f = new DataView(new ArrayBuffer(4)), f32 = (a, v) => { if (v === undefined) { f.setUint32(0, u32(a)); return f.getFloat32(0); } f.setFloat32(0, v); u32(a, f.getUint32(0)); };
    const union = { version: 6, u32, i32, f32, u16: () => 0, str: () => "", ints: (a, n) => Array.from({ length: n }, (_, i) => i32(a + i * 4)), alloc(n) { const a = next; next += (n + 15) & ~15; return a; }, free() { }, allow() { },
        define: (a, how, fn) => at.set(a, fn), isPatched: () => false, call: () => 0 };
    const objects = createObjects({ union, gothic, engine: engines[gothic], game: { player, ...more }, makeText: (p, t) => texts.set(p, t), textOf: p => texts.get(p) || "", setText: (p, t) => texts.set(p, t),
        symbol: n => { const i = Object.keys(NAMES).find(k => NAMES[k] === String(n).toUpperCase()); return i === undefined ? null : { index: Number(i), name: NAMES[i] }; },
        weaponMode: () => 0, log: t => log.push(t), sound() { }, nameOf: i => NAMES[i] || "", script: () => undefined, particles: () => [], exists: () => false });
    objects.define();
    const T = tables[gothic], ask = (name, ...args) => at.get(T.functions[name][0][0])(...args);
    const bow = union.alloc(0x400);
    u32(bow + T.fields.oCItem.munition, ARROW);
    return { objects, ask, bow, log, u32, inventory: T.fields.oCNpc.inventory2 };
}
/// a character of the game with a bag
function archer(id, arrows, weaponState, isPlayer) {
    const bag = new Map([["ITRW_ARROW", arrows]]);
    return { id, serial: id, valid: true, isPlayer, name: "Archer", instance: "ARCHER", weaponState, weaponItem: "", rangedItem: "", health: 10, x: 0, y: 0, z: 0, rotation: 0, bag,
        itemCount: n => bag.get(String(n).toUpperCase()) || 0, addItem(n, k) { bag.set(n, (bag.get(n) || 0) + k); return true; },
        get inventory() { return [...bag].filter(([, n]) => n > 0).map(([instance, count]) => ({ instance, instanceId: ARROW, count, name: instance })); } };
}

for (const gothic of ["G2", "G1"]) test(`${gothic}: the hero has his arrows in the bag, and one in the hand while the bow is drawn`, () => {
    const hero = archer(1, 20, 4, true), w = world(gothic, hero), ptr = w.objects.npcObject(hero);
    assert.equal(w.ask("oCNpc::IsMunitionAvailable", ptr, w.bow), 1);
    assert.equal(w.ask("oCNpc::HasMunitionInHand", ptr, w.bow), 1);
    hero.weaponState = 0;
    assert.equal(w.ask("oCNpc::HasMunitionInHand", ptr, w.bow), 0, "the bow is on the back");
    assert.equal(w.ask("oCNpc::IsMunitionAvailable", ptr, w.bow), 1);
    assert.equal(w.ask("oCNpc::IsMunitionAvailable", ptr, 0), 0, "no weapon");
    assert.ok(!w.log.some(t => /Munition.*not done here/.test(t)));
    const empty = archer(1, 0, 4, true), e = world(gothic, empty), p = e.objects.npcObject(empty);
    assert.equal(e.ask("oCNpc::IsMunitionAvailable", p, e.bow), 0);
    assert.equal(e.ask("oCNpc::HasMunitionInHand", p, e.bow), 0);
});

test("an archer who is not in the focus has his arrows too, so he needs no new ones", () => {
    const hero = archer(1, 0, 0, true), other = archer(2, 7, 4, false), w = world("G2", hero);
    w.objects.npcObject(hero);
    const ptr = w.objects.npcObject(other);
    assert.equal(w.ask("oCNpcInventory::GetAmount", ptr + w.inventory, ARROW), 7);
    other.bag.set("ITRW_ARROW", 0);
    assert.equal(w.ask("oCNpcInventory::GetAmount", ptr + w.inventory, ARROW), 0);
});

test("what a plugin puts into the bag of the hero is told in the log", () => {
    const hero = archer(1, 20, 0, true), w = world("G2", hero), ptr = w.objects.npcObject(hero);
    w.ask("oCNpc::CreateItems", ptr, ARROW, 3);
    assert.equal(hero.bag.get("ITRW_ARROW"), 23);
    assert.ok(w.log.includes("[bag] a plugin gives the hero ITRW_ARROW x3"));
});

test("no function with an answer is in the list of the ones that do nothing: its answer would never be used", () => {
    const text = fs.readFileSync(path.join(__dirname, "../../mods/union/lib/objects.js"), "utf8");
    const names = new Set([...text.matchAll(/\banswer\(\s*"([\w:~]+)"/g)].map(m => m[1]));
    assert.ok(names.size > 150);
    for (const gothic of ["G2", "G1"]) assert.deepEqual(tables[gothic].empty.map(e => e[2]).filter(n => names.has(n) && tables[gothic].functions[n] === undefined), []);
    assert.deepEqual([...names].filter(n => tables.G2.functions[n] === undefined), []);
});

test("Log_AddEntry of a plugin is a rule of the game", () => {
    const given = [], rules = { configure: r => given.push(r) }, address = engines.G2.logAddEntry;
    assert.equal(followJournal({ union: { isPatched: () => false }, address, rules }), false);
    assert.equal(followJournal({ union: { isPatched: () => true }, address: engines.G1.logAddEntry, rules }), false);
    assert.equal(followJournal({ union: { isPatched: () => true }, address, rules: null }), false);
    assert.deepEqual(given, []);
    assert.equal(followJournal({ union: { isPatched: (a, n) => a === 0x6E3DF0 && n === 5 }, address, rules }), true);
    assert.deepEqual(given, [{ newTopicFirst: true }]);
});

test("the lists of the journal are known by their names, as in the original: a mod may have other texts in USERSTRING", () => {
    const given = [];
    nameLists(null);
    nameLists({ configure: r => given.push(r) });
    assert.deepEqual(given, [{ journalLists: { MENU_ITEM_LIST_MISSIONS_ACT: "CURRENTMISSIONS", MENU_ITEM_LIST_MISSIONS_OLD: "OLDMISSIONS", MENU_ITEM_LIST_MISSIONS_FAILED: "FAILEDMISSIONS", MENU_ITEM_LIST_LOG: "LOG" } }]);
});

test("the speed of the game in the line of the clock is the one that the player has set", () => {
    // whole milliseconds of a frame: 67 for 27, 82 for 33, 40 for 16
    for (const [speed, text] of [[2.4814815521240234, "x2.5"], [82 / 33, "x2.5"], [40 / 16, "x2.5"], [2.5, "x2.5"], [2, "x2"], [3, "x3"], [1.5, "x1.5"], [Math.fround(1.2), "x1.2"], [49 / 33, "x1.5"]]) assert.equal(speedText(speed), text);
});

test("a lock: the plugins see that it is shut where the engine has it, and SetLocked of a plugin opens it in the game", () => {
    for (const [gothic, bit, length] of [["G2", 0x234, 0x258], ["G1", 0x210, 0x234]]) {
        const chest = { kind: "mob", name: "CHEST", scheme: "CHESTBIG", container: true, door: false, locked: true, lock: 4, key: "", hasKey: false };
        let opened = 0;
        const hero = { valid: true, id: 1, serial: 1, isPlayer: true, x: 0, y: 0, z: 0, itemCount: () => 0 };
        const focus = { get: () => ({ ...chest }), items: () => [], unlock() { if (!chest.locked) return false; chest.locked = false; ++opened; return true; } };
        const w = world(gothic, hero, { focus }), T = tables[gothic].fields;
        assert.equal(T.oCMobLockable.pickLockStr + 0xC, length, "the length of the text");
        w.objects.refresh(16, null);
        const mob = w.ask("oCNpc::GetFocusVob", w.objects.npcObject(hero));
        assert.notEqual(mob, 0); assert.equal(w.u32(mob + bit) & 1, 1);
        w.ask("oCMobLockable::SetLocked", mob, 0);
        assert.deepEqual([opened, w.u32(mob + bit) & 1], [1, 0]);
        w.objects.refresh(16, null); w.ask("oCMobLockable::SetLocked", mob, 0);
        assert.deepEqual([opened, w.u32(mob + bit) & 1], [1, 0], "it is open");
    }
});
