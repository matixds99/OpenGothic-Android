// The log of a door that the hero tries (mods/union/lib/doors.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createDoors, wantsOf } = require("../../mods/union/lib/doors.js");
const { createPlaces } = require("../../mods/union/lib/places.js");

const CAN = "oCMobInter::CanInteractWith", START = "oCMobInter::StartInteraction", STOP = "oCMobInter::StopInteraction", FOCUS = "oCNpc::CollectFocusVob";
/// vobName, scheme, state, stateNum, onStateFunc, conditionFunc, useWithItem, triggerTarget, focName, keyInstance, pickLockStr, class
const mob = more => Object.values({ name: "HOUSE", scheme: "DOOR", state: 0, states: 1, fn: "", condition: "", with: "", target: "", focus: "MOBNAME_DOOR", key: "", code: "", cls: "oCMobDoor", ...more });

function game({ bag = {}, focus = null, door = null, ray = null } = {}) {
    const wrapped = {}, log = [], g = { log, focus, door, mob: "", hero: { isPlayer: true, x: 0, y: 0, z: 0, weaponState: 0, rotation: 0 } };
    const places = createPlaces({ list: () => [CAN, START, STOP, FOCUS].map(name => ({ name })), wrap: (n, f) => { wrapped[n] = f; } });
    const doors = createDoors({ around: places.around, own: places.own, ray, hero: () => g.hero, door: () => g.door, focus: () => g.focus, mobOf: () => g.mob, count: (h, n) => bag[n] || 0, picks: () => ({ talent: 0, tools: 2 }), log: t => log.push(t) });
    g.ask = (place, args, result, self = g.hero) => wrapped[place](self, args, () => result) ?? result;     // undefined: the game itself
    g.tick = (dt = 16) => doors.tick(dt);
    return g;
}

test("what a door wants", () => {
    const none = { talent: 0, tools: 0 };
    assert.equal(wantsOf(mob(), () => 0, none), "nothing");
    assert.equal(wantsOf(mob({ key: "ITKE_A", code: "LRR", condition: "COND_X", with: "ITMI_SAW" }), n => n === "ITKE_A" ? 1 : 0, none),
        "the key ITKE_A (he has it), a lockpick, 3 moves (the talent 0, lockpicks 0), the function COND_X, the thing ITMI_SAW (he does not have it)");
});

test("the answer of the game stays, the log tells it; chests and other characters are not told", () => {
    const g = game();
    assert.equal(g.ask(CAN, mob({ key: "ITKE_A" }), 0), 0);
    assert.equal(g.ask(CAN, mob(), 1), 1);
    assert.equal(g.ask(CAN, mob({ cls: "oCMobContainer" }), 1), 1);
    assert.equal(g.ask(CAN, mob(), 1, { isPlayer: false }), 1);
    assert.deepEqual(g.log, ['[door] "HOUSE" (DOOR, MOBNAME_DOOR), state 0 of 1: the hero tries it, it wants the key ITKE_A (he does not have it): the game says no',
        '[door] "HOUSE" (DOOR, MOBNAME_DOOR), state 0 of 1: the hero tries it, it wants nothing: he may']);
});

test("no room at the handle: the game has started it, but the hero is not at the door in the next frame", () => {
    const g = game();
    assert.equal(g.ask(START, mob(), 0), 0);
    g.tick();
    assert.match(g.log[0], /there is no room for him at its handle/);
    g.ask(START, mob(), 0); g.mob = "DOOR"; g.tick(); g.ask(STOP, mob({ state: 1 }), 0);
    assert.equal(g.log[1], '[door] "HOUSE" (DOOR, MOBNAME_DOOR): the hero leaves it, state 1 of 1');
});

test("a door that does not move has no animation", () => {
    const g = game();
    g.mob = "DOOR"; g.ask(START, mob({ state: -1 }), 0); g.tick(); g.ask(STOP, mob({ state: -1 }), 0);
    assert.match(g.log[0], /it did not move \(state -1\)/);
});

test("a door beside the hero is told once: in the focus at once, not in the focus after three seconds", () => {
    const door = { name: "HOUSE", scheme: "DOOR", x: 100, y: 0, z: 0, locked: true, key: "ITKE_A" };
    const g = game({ door, focus: { kind: "mob", door: true } });
    for (let i = 0; i < 20; ++i) g.tick(500);
    assert.deepEqual(g.log, ['[door] "HOUSE" (DOOR) at 100 0 0, 100 cm from the hero, locked, the key ITKE_A: in the focus']);
    const b = game({ door, focus: { kind: "npc", name: "Viktor" } });
    for (let i = 0; i < 5; ++i) b.tick(500);
    assert.equal(b.log.length, 0);
    b.tick(500);
    assert.match(b.log[0], /not in the focus for 3 s \(there: npc Viktor\)$/);
    const none = game({ door }); none.hero = null; none.tick(500);
    assert.equal(none.log.length, 0);
});

test("the log does not grow without an end", () => {
    const g = game();
    for (let i = 0; i < 200; ++i) g.ask(CAN, mob({ name: `D${i}` }), 1);
    assert.equal(g.log.length, 80);
});

test("an error of the log does not stop the game", () => {
    const log = [], doors = createDoors({ around: () => true, hero: () => { throw new Error("gone"); }, door: () => null, focus: () => null, mobOf: () => "", count: () => 0, picks: () => ({}), log: t => log.push(t) });
    doors.tick(500); doors.tick(500);
    assert.deepEqual(log, ["[door] the log of the doors ends: gone"]);
});

test("the rule of the original for the focus: the door is to be seen, the place at its handle does not matter", () => {
    const door = { name: "HOUSE", scheme: "DOOR", x: 200, y: 0, z: 0, locked: false, key: "" };
    let hit = null; const rays = [];
    const g = game({ door, ray: (...a) => { rays.push(a); return hit; } });
    const ask = (scheme = "DOOR", self = g.hero) => g.ask(FOCUS, ["", scheme], 0, self);
    assert.equal(ask(), 1);
    assert.equal(ask(), 1);
    assert.deepEqual(rays, [[0, 120, 0, 190, 120, 0]], "one ray for a while, to 95% of the way");
    assert.match(g.log[0], /it comes into the focus as in the original$/);
    assert.equal(ask("CHESTBIG"), 0, "only doors");
    assert.equal(ask("DOOR", { ...g.hero, isPlayer: false }), 0);
    const again = (want, why) => { g.tick(200); assert.equal(ask(), want, why); };
    hit = { x: 150, y: 120, z: 0, object: true }; again(1, "the door itself or its frame");
    hit = { x: 60, y: 120, z: 0, object: false }; again(0, "a wall in the way");
    hit = null;
    g.hero.rotation = 50; again(0, "he looks aside");
    g.hero.rotation = 350; again(1, "over the zero");
    g.door = { ...door, y: 300 }; again(0, "on another floor");
    g.door = null; again(0, "no door");
    assert.equal(g.log.filter(t => t.includes("as in the original")).length, 1);
});

test("the hero stands and nothing is in the focus: what is before him and where the next door is", () => {
    const g = game({ ray: () => ({ x: 90, y: 120, z: 0, object: true }) });
    const stand = () => { for (let i = 0; i < 12; ++i) { g.ask(FOCUS, ["USE_X", "BENCH"], 0); g.tick(500); } };
    stand();
    assert.deepEqual(g.log, ["[door] the hero stands at 0 0 0, nothing is in the focus: an object is 90 cm before him, there is no door that can be used within 10 m; before him, but not to be seen: BENCH USE_X"], "once for a place");
    g.hero.x = 300; stand();
    assert.equal(g.log.length, 2, "another place");
    g.hero.rotation = 90; stand();
    assert.equal(g.log.length, 3, "another way to look");
    g.focus = { kind: "npc", name: "Viktor" }; g.hero.x = 900; stand();
    assert.equal(g.log.length, 3, "somebody is in the focus");
});

test("why a door is not in the focus: the angle and what is between", () => {
    const door = { name: "HOUSE", scheme: "DOOR", x: 0, y: 40, z: 190, locked: false, key: "" };
    const g = game({ door, ray: () => ({ x: 0, y: 120, z: 50, object: false }) });
    for (let i = 0; i < 6; ++i) g.tick(500);
    assert.match(g.log.find(t => t.includes("not in the focus for")), /\(there: nothing\), 90 degrees from where he looks, 40 cm higher, the world is between them, 140 cm from the door$/);
});
