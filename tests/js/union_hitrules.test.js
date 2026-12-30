// The rules of the hits (mods/union/lib/hitrules.js): the bosses on their feet, the traps, the focus of a fight
"use strict";
const test = require("node:test"), assert = require("node:assert");
const { createHitRules } = require("../../mods/union/lib/hitrules.js");
const { createPlaces } = require("../../mods/union/lib/places.js");

const ANIM = "oCNpc::OnDamage_Anim", ZONE = "zCTouchDamage::FireDamageMessage", REACH = "oCNpc::IsInFightRange", PARADE = "oCAniCtrl_Human::CanParade";
function game({ least = 20, runs = true, gothic } = {}) {
    const wraps = {}, places = createPlaces({ list: () => [ANIM, ZONE, REACH, PARADE].map(name => ({ name })), wrap(name, fn) { wraps[name] = fn; } });
    createHitRules({ around: places.around, own: places.own, number: n => n === "NPC_MINIMAL_DAMAGE" ? least : null, call: (name, c) => name === "UNION_HOLDS" ? c.holds : undefined, ready: () => runs, gothic });
    /// what the game does then: undefined is its own work
    const zone = (who, damage, kinds, always = 0) => wraps[ZONE](who, [damage, kinds, always], a => a ? a[0] : damage);
    const blow = (who, kinds) => { let thrown = false; wraps[ANIM](who, [{ name: "golem" }, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, kinds], () => { thrown = true; return 0; }); return thrown; };
    return { wraps, zone, blow };
}

test("a blow that throws: not the one that no blow stops, and the hero as before", () => {
    const g = game();
    assert.deepEqual([g.blow({ holds: 1 }, 18), g.blow({ holds: 0 }, 18), g.blow({ holds: 1 }, 2), g.blow({ holds: 1, isPlayer: true }, 18)], [false, true, true, true]);
    assert.equal(game({ runs: false }).blow({ holds: 1 }, 18), true, "without a plugin the game alone");
});

test("a jump back saves the one with a weapon in the hands, not an animal, with and without plugins", () => {
    const who = (weaponState, ...names) => ({ weaponState, name: "Bird", animation: () => names.map(n => [n, 0, 0, 0]) }), hero = { isPlayer: true };
    for (const runs of [true, false]) {
        const g = game({ runs }), stops = (c, now = 1) => g.wraps[PARADE](c, [hero], () => now);
        assert.deepEqual([stops(who(1, "S_FISTRUN", "T_FISTPARADEJUMPB")), stops(who(0, "T_FISTPARADEJUMPB"))], [0, 0]);
        assert.deepEqual([stops(who(2, "T_1HPARADEJUMPB")), stops(who(3, "T_2HPARADEJUMPB"))], [1, 1]);
        assert.equal(stops(who(1, "T_FISTPARADE_0")), 1, "a parade with the fists");
        assert.equal(stops(who(1, "T_FISTPARADEJUMPB"), 0), 0, "the game says no");
        assert.equal(stops({ weaponState: 1 }), 1, "an older program");
    }
    assert.equal(game({ gothic: "G1" }).wraps[PARADE], undefined, "Gothic 1 has no such rule");
});

test("a zone hurts the hero at least as much as the scripts say, the armor is not whole", () => {
    const g = game(), at = (n, v) => { const p = Array(8).fill(0); p[n] = v; return p; };
    const hero = protection => ({ isPlayer: true, health: 500, protection });
    assert.equal(g.zone(hero(at(3, 385)), 90, 8), 405, "20 go through the armor of 385");
    assert.equal(g.zone(hero(at(3, 10)), 90, 8), 90, "enough without the rule");
    assert.equal(g.zone(hero(at(3, -1)), 90, 8), 90, "the immune one: as in the game");
    assert.equal(g.zone({ health: 50, protection: at(3, 385) }, 90, 8), 90, "the others as in the game");
    assert.equal(game({ least: null }).zone(hero(at(3, 385)), 90, 8), 90, "scripts without the number");
});

test("the spikes and the ceilings kill everyone, not the immune one", () => {
    const g = game(), all = v => Array(8).fill(v);
    assert.equal(g.zone({ health: 50000, protection: all(300) }, 90, 4, 1), 50300);
    assert.equal(g.zone({ isPlayer: true, health: 700, protection: all(100) }, 90, 2, 1), 800);
    assert.equal(g.zone({ health: 50000, protection: all(-1) }, 90, 4, 1), 90);
    assert.equal(g.zone({ health: 50000, protection: all(300) }, 90, 4, 0), 90, "a zone that waits between its hits is no trap");
    assert.equal(g.zone({ health: 50000, protection: all(300) }, 90, 8, 1), 90, "nor is the lava");
    assert.equal(g.zone({ dead: true, health: 0, protection: all(300) }, 90, 4, 1), 90);
});

test("the focus of a fight: also the one that a blow reaches", () => {
    const g = game(), hero = { reaches: n => n.near };
    const ask = n => g.wraps[REACH](hero, [n, 400], () => 0);
    assert.deepEqual([ask({ near: true }), ask({ near: false })], [1, undefined], "undefined: the game says no");
});
