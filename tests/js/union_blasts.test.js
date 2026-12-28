// The spells that hit around the place of the hit: the effect of a spell for the hooks of the plugins (mods/union/lib/hooks.js, shots.js) and whom
// the blast of the hero spares (blasts.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createBlasts } = require("../../mods/union/lib/blasts.js");

test("the blast of the hero: only enemies, not his company, not his creatures, the hit itself and the others are as they were", () => {
    const spares = createBlasts({ partyMember: 15, summonId: () => 700 }), hero = { isPlayer: true }, other = { isPlayer: false };
    const npc = (attitude, vars = {}, target = null) => ({ attitude: () => attitude, aiVar: i => vars[i] || 0, target });
    const ask = (who, n, fx = "SPELLFX_FIRESTORM_SPREAD") => spares(who, [fx, n, 24]);
    assert.equal(ask(hero, npc(0)), undefined, "an enemy is hit");
    assert.equal(ask(hero, npc(2)), 0);
    assert.equal(ask(hero, npc(3)), 0);
    assert.equal(ask(hero, npc(2, {}, hero)), undefined, "he fights with the hero");
    assert.equal(ask(hero, npc(0, { 15: 1 })), 0, "the company");
    assert.equal(ask(hero, npc(0, { 91: 700 })), 0, "a summoned creature");
    assert.equal(ask(hero, npc(2), "SPELLFX_FIRESTORM"), undefined, "the ball itself");
    assert.equal(ask(other, npc(2)), undefined, "the game looks at the friends of the others itself");
    assert.equal(createBlasts({})(hero, ["X_SPREAD", npc(0, { 91: 0 }), 0]), undefined, "scripts without RX_SUMMON_ID");
});
