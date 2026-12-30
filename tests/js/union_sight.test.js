// The sight of a low animal (mods/union/lib/sight.js): from the top of its body, as the original engine does it
"use strict";
const test = require("node:test"), assert = require("node:assert");
const { createSight } = require("../../mods/union/lib/sight.js");
const { createPlaces } = require("../../mods/union/lib/places.js");

const SEE = "oCNpc::CanSee", FREE = "oCNpc::FreeLineOfSight", NOTICE = "oCNpc::AssessEnemy_S";
const box = h => ({ box: [-25, 0, -40, 25, h, 40], scale: [1, 1, 1] });
const rat = more => ({ id: 7, name: "Kretoszczur", x: 0, y: 0, z: 0, rotation: 0, body: box(66), perceives: () => 1500, ...more });
const hero = more => ({ id: 1, isPlayer: true, name: "Marvin", x: 500, y: 0, z: 0, rotation: 0, body: box(180), ...more });

/// `rise`: how high the ground is between them
function game(rise = 0, list = [SEE, FREE, NOTICE]) {
    const wraps = {}, log = [], rays = [], places = createPlaces({ list: () => list.map(name => ({ name })), wrap(name, fn) { wraps[name] = fn; } });
    createSight({ around: places.around, first: places.first, log: t => log.push(t), ray(...a) { rays.push(a); return a[1] < rise ? { x: 100, y: rise, z: 0, object: false } : null; } });
    return { wraps, log, rays, ask: (name, a, b, head = 0) => wraps[name](a, [b], () => head) };
}

test("a rise of the ground before the head does not hide the hero", () => {
    const g = game(40);
    assert.equal(g.ask(SEE, rat(), hero()), 1);
    assert.deepEqual(g.rays, [[0, 66, 0, 500, 90, 0]], "from the top of the body to the middle of the hero");
    assert.match(g.log[0], /\[sight\] Kretoszczur \(7\), 500 cm from the hero, sees him over what is before its head \(66 cm high\)/);
    assert.equal(g.ask(SEE, rat(), hero()), 1);
    assert.equal(g.log.length, 1, "one line for it");
    assert.equal(game(40).ask(FREE, rat({ rotation: 180 }), hero()), 1, "a free sight has no angle");
});

test("not through a wall, not behind the back, not too far away", () => {
    const wall = game(200), back = game(40), far = game(40);
    assert.equal(wall.ask(SEE, rat(), hero()), 0);
    assert.match(wall.log[0], /the ground or a wall is 100 cm from it/);
    assert.equal(back.ask(SEE, rat({ rotation: 180 }), hero()), 0);
    assert.match(back.log[0], /he is 180 degrees from where it looks/);
    assert.equal(far.ask(SEE, rat(), hero({ x: 1600 })), 0);
    assert.equal(far.ask(SEE, rat({ perceives: () => 300 }), hero()), 0, "its own range");
    assert.equal(far.rays.length, 0);
});

test("what the game sees stays, a man looks as before", () => {
    const g = game(40);
    assert.equal(g.ask(SEE, rat(), hero(), 1), 1);
    assert.equal(g.ask(SEE, rat({ body: box(180) }), hero()), 0);
    assert.equal(g.ask(SEE, hero(), rat()), 0);
    assert.equal(g.ask(SEE, rat({ body: null }), hero()), 0);
    assert.equal(g.rays.length, 0);
    assert.equal(g.ask(SEE, rat(), { ...hero(), id: 9, isPlayer: false }), 1, "an enemy that is not the hero");
    assert.equal(g.log.length, 0, "the log is about the hero");
});

test("the one that notices the hero is in the log, the game does its work", () => {
    const g = game();
    assert.equal(g.wraps[NOTICE](rat(), [hero()], () => 1), undefined, "undefined: the game alone");
    assert.match(g.log[0], /notices him/);
});

test("an older APK without the place, and one without the ray", () => {
    const g = game(40, [FREE]);
    assert.deepEqual(Object.keys(g.wraps), [FREE]);
    createSight({ around() { assert.fail("nothing to do"); }, first() { assert.fail("nothing to do"); }, ray: null });
});
