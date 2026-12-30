// The small moves of a fight as in the original (mods/union/lib/fightmoves.js): a wait or a turn between two blows is no jump back
"use strict";
const test = require("node:test"), assert = require("node:assert");
const { createFightMoves } = require("../../mods/union/lib/fightmoves.js");
const { createPlaces } = require("../../mods/union/lib/places.js");

const NEXT = "oCNpc::FindNextFightAction", MOVE = "oCNpc::FightAttackMelee";
const body = (half, fightRange, weaponRange = 0) => ({ box: [-half, 0, -half, half, 66, half], scale: [1, 1, 1], fightRange, weaponRange });
// FIGHT_RANGE_BASE 100 + the fists 185: its reach is 285 cm, a quarter of it is 71 cm
const rat = more => ({ id: 7, name: "Kretoszczur", x: 0, y: 0, z: 0, weaponState: 1, body: body(40, [100, 185, 300]), ...more });
const hero = more => ({ id: 1, isPlayer: true, name: "Marvin", x: 160, y: 0, z: 0, weaponState: 3, body: body(30, [120, 90, 300], 100), ...more });

function game(gothic = "G2", list = [NEXT, MOVE]) {
    const wraps = {}, log = [], g = { time: 0, log, wraps }, places = createPlaces({ list: () => list.map(name => ({ name })), wrap(name, fn) { wraps[name] = fn; } });
    createFightMoves({ around: places.around, gothic, log: t => log.push(t), clock: () => g.time });
    /// the steps for a move, "game": the game makes them
    g.steps = (move, a = rat(), b = hero()) => { let own = false; const r = wraps[MOVE](a, [b, move], () => { own = true; return 0; }); return own || r === undefined ? "game" : r; };
    return g;
}

test("near the enemy a wait is a wait and a turn is a turn", () => {
    const g = game();
    assert.deepEqual([19, 23, 24].map(m => g.steps(m)), [11, 11, 11]);
    assert.equal(g.steps(4), 2);
    assert.deepEqual([1, 3, 5, 6, 8, 15, 17].map(m => g.steps(m)), Array(7).fill("game"), "the other moves are the ones of the game");
});

test("it goes back when it is almost in the enemy: a quarter of its reach to his box", () => {
    const g = game();
    assert.equal(g.steps(19, rat(), hero({ x: 100 })), 3);
    assert.equal(g.steps(4, rat(), hero({ x: 100 })), 3);
    assert.equal(g.steps(19, rat(), hero({ x: 102 })), 11, "71.25 cm and the 30 cm of the hero");
    // a short weapon in the hand counts, not the fists
    assert.equal(g.steps(19, rat({ weaponState: 3, body: body(40, [100, 185, 300], 20) }), hero({ x: 70 })), 11);
    assert.equal(g.steps(19, rat(), hero({ x: 70 })), 3);
});

test("farther away, with a bow, without its size, and the hero: the game alone", () => {
    const g = game();
    assert.equal(g.steps(19, rat(), hero({ x: 190 })), "game");
    assert.equal(g.steps(19, rat({ weaponState: 5 })), "game");
    assert.equal(g.steps(19, rat({ body: null })), "game");
    assert.equal(g.steps(19, hero({ x: 0 }), rat({ x: 100 })), "game");
});

test("a blow does not send it to the side first", () => {
    const g = game(), next = self => { let hit = true, asked = 0; const r = g.wraps[NEXT](self, [hero()], () => { ++asked; if (hit) { hit = false; return 5; } return 6; }); return [r, asked]; };
    assert.deepEqual(next(rat()), [6, 2]);
    assert.deepEqual(next(hero()), [5, 1], "the hero is not asked for");
});

test("the log tells what the enemy of the hero does", () => {
    const g = game();
    for (let i = 0; i <= 10; ++i) { g.time = i * 1000; g.steps(i % 2 ? 6 : 19); }
    g.steps(6, rat(), hero({ isPlayer: false }));
    assert.deepEqual(g.log, ["[moves] Kretoszczur (7) in 10 s: wait 6, attack 5"]);
    for (let k = 0; k < 3000; ++k) { g.time += 1000; g.steps(6); }
    assert.equal(g.log.length, 40);
});

test("Gothic 1 and an older APK stay as they are", () => {
    assert.deepEqual(Object.keys(game("G1").wraps), []);
    assert.deepEqual(Object.keys(game("G2", []).wraps), []);
});
