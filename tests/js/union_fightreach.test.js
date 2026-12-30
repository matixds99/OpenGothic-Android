// How far a blow reaches without plugins (mods/union/lib/fightreach.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createFightReach, wayTo, boxOf } = require("../../mods/union/lib/fightreach.js");

const YES = 10000, NO = 1;
const MAN = { scale: [1, 1, 1], box: [-17, -90, -15, 17, 35, 1], bounds: [-90, -95, -25, 90, 90, 30], fightRange: [60, 50, 100], weaponRange: 80 };
const BIRD = { scale: [0.9, 0.9, 0.9], box: [-26, -50, -43, 26, 42, 43], bounds: [-30, -50, -60, 30, 60, 60], fightRange: [100, 150, 100], weaponRange: 0 };
const man = o => ({ id: 1, name: "Marvin", isPlayer: true, x: 0, y: 0, z: 0, rotation: 90, weaponState: 2, weaponItem: "SWORD", body: MAN, ...o });
const bird = o => ({ id: 2, name: "Bird", isPlayer: false, x: 0, y: 0, z: 178, rotation: 270, weaponState: 1, weaponItem: "", body: BIRD, ...o });

function ruleOf(o = {}) {
    const g = { ready: true, logs: [], ask: null };
    g.made = createFightReach({ own: (name, fn) => { assert.equal(name, "oCNpc::GetFightRange"); g.ask = fn; return true; }, gothic: "G2", ready: () => g.ready, log: t => g.logs.push(t), ...o });
    return g;
}

test("the hero hits the animal right before him, whatever the root of its model is", () => {
    const g = ruleOf(), hit = (a, b, walking = 0) => g.ask(a, [b, 240, walking]);
    // the log of the phone: 274 cm between the roots, 178 cm between the middles, 240 was not enough
    assert.equal(hit(man(), bird()), YES);
    assert.equal(hit(man(), bird({ z: 193 })), YES);
    assert.equal(hit(man(), bird({ z: 195 })), NO, "60 + 80 to its beak, 54 from its middle");
    assert.equal(hit(man(), bird({ z: 195 }), 100), YES, "with FIGHT_RANGE_G");
    assert.equal(hit(man(), bird({ z: 178, rotation: 0 })), NO, "from the side it is thin");
    assert.equal(hit(man({ weaponState: 1 }), bird({ z: 163 })), YES);
    assert.equal(hit(man({ weaponState: 1 }), bird({ z: 165 })), NO, "the fists are shorter");
    // the bird: 100 + 150 to the box of the hero
    assert.equal(hit(bird({ z: 270 }), man()), YES);
    assert.equal(hit(bird({ z: 285 }), man()), NO);
    assert.equal(g.logs.length, 3, "told once for a weapon");
    assert.match(g.logs[0], /the hero \(SWORD\) reaches the body of Bird from 140 cm.*108 cm long, its middle 0 cm ahead \(the game: 240/);
});

test("a slope is the same height, a rock is not", () => {
    const g = ruleOf(), at = y => g.ask(man(), [bird({ z: 100, y }), 240, 0]);
    assert.deepEqual([at(0), at(-60), at(-80), at(120), at(180)], [YES, YES, NO, YES, NO]);
});

test("a box that is not around the middle of the character", () => {
    const shark = bird({ z: 400, body: { ...BIRD, scale: [1, 1, 1], box: [-50, -50, 100, 50, 50, 300], bounds: undefined } });
    assert.equal(Math.round(wayTo(man(), shark, boxOf(shark, shark.body))), 100, "its head comes to the hero");
    shark.rotation = 90;
    assert.equal(Math.round(wayTo(man(), shark, boxOf(shark, shark.body))), 400, "it looks away: the box is behind its middle");
    assert.equal(wayTo(man(), man({ id: 3 }), boxOf(man(), MAN)), 0, "at one place");
});

test("the game counts itself: with plugins, without a weapon, in Gothic 1 and in an older program", () => {
    const g = ruleOf(), ask = (a, b) => g.ask(a, [b, 240, 0]);
    for (const weaponState of [0, 4, 5, 6]) assert.equal(ask(man({ weaponState }), bird()), undefined);
    assert.equal(ask(man({ body: undefined }), bird()), undefined);
    assert.equal(ask(man(), bird({ body: undefined })), undefined);
    assert.equal(ask(man({ body: { ...MAN, fightRange: [0, 0, 0] } }), bird()), undefined);
    assert.equal(ask(man(), null), undefined);
    g.ready = false;
    assert.equal(ask(man(), bird()), undefined);
    assert.equal(ruleOf({ gothic: "G1" }).ask, null);
});
