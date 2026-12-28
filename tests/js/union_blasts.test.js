// The spells that hit around the place of the hit: the effect of a spell for the hooks of the plugins (mods/union/lib/hooks.js, shots.js) and whom
// the blast of the hero spares (blasts.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createBlasts, isSpread, reachOf } = require("../../mods/union/lib/blasts.js");

const npc = (attitude, vars = {}, more = {}) => ({ attitude: () => attitude, aiVar: i => vars[i] || 0, target: null, ...more });
const hero = { isPlayer: true }, FX = "SPELLFX_FIRESTORM_SPREAD";

test("the blast of the hero: only enemies, not his company, not his creatures; the ball itself is as it was", () => {
    const spares = createBlasts({ partyMember: 15, summonId: () => 700 }), ask = (n, blast = 1, fx = FX) => spares(hero, [fx, n, 24, blast]);
    assert.equal(ask(npc(0)), undefined, "an enemy is hit");
    assert.deepEqual([ask(npc(2)), ask(npc(3))], [0, 0]);
    assert.equal(ask(npc(2, {}, { target: hero })), undefined, "he fights with the hero");
    assert.equal(ask(npc(0, { 15: 1 })), 0, "the company");
    assert.equal(ask(npc(0, { 91: 700 })), 0, "a summoned creature");
    assert.equal(ask(npc(2), 0), undefined, "no blast: the game tells it, not the name");
    assert.equal(createBlasts({})(hero, ["X_SPREAD", npc(0, { 91: 0 }), 0, 1]), undefined, "scripts without RX_SUMMON_ID");
});

test("the one whom the spell itself has hit is not hit again by its blast", () => {
    const spares = createBlasts({});
    assert.equal(spares(hero, [FX, npc(0), 24, 2]), 0);
    assert.equal(spares(npc(0), [FX, npc(0), 24, 2]), 0);
});

test("the blast of the others: not their friends, the company of the hero does not hurt him", () => {
    const spares = createBlasts({ partyMember: 15 }), him = npc(0, {}, { isPlayer: true });
    assert.equal(spares(npc(3), [FX, npc(0), 24, 1]), 0, "a friend");
    assert.equal(spares(npc(2), [FX, npc(0), 24, 1]), undefined);
    assert.equal(spares(npc(0), [FX, him, 24, 1]), undefined, "an enemy of the hero");
    assert.equal(spares(npc(2, { 15: 1 }), [FX, him, 24, 1]), 0);
});

test("a program that does not tell a blast: its name tells it; how far a blast goes", () => {
    const spares = createBlasts({});
    assert.deepEqual([spares(hero, [FX, npc(2), 24]), spares(hero, ["SPELLFX_FIRESTORM", npc(2), 24])], [0, undefined]);
    assert.deepEqual([reachOf(isSpread(FX)), reachOf(isSpread("SPELLFX_FIRESTORM")), reachOf(isSpread(undefined))], [600, 0, 0]);
});
