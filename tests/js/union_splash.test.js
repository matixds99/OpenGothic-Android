// SplashDamage: a blow of the hero hits the other enemies in reach too (mods/union/lib/addons/rules.js); the program only says when a blow lands.
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const splash = require(path.join(__dirname, "..", "..", "mods", "union", "lib", "addons", "rules.js")).find(a => a.file === "SPLASHDAMAGE.DLL");

function fight(set, others, { weaponState = 2, places = true } = {}) {
    const steps = [], rules = [];
    let place = null, hit = null;
    const npc = (id, o = {}) => ({ id, dead: false, unconscious: false, position: { x: 0, y: 0, z: 0 }, hostile: true, reach: true, seen: true, isHostile() { return this.hostile; }, ...o });
    const all = others.map((o, i) => npc(i + 10, o));
    const hero = { ...npc(1), isPlayer: true, weaponState, hostile: false, reaches: n => n.reach, sees: n => n.seen, strike: (n, part) => { steps.push([n.id, part]); return true; } };
    const settings = { get: (s, k) => set[k] };
    const run = splash.create({ settings, game: { rules: { configure: o => rules.push(o) }, npcs: { nearby: () => all }, around: (name, fn) => { place = name; if (places) hit = fn; return places; } } });
    return { hit: (target, self = hero) => hit(self, [target], () => { steps.push("game"); return 0; }), steps, rules, all, run, set, place: () => place };
}

test("the target first, then the enemies in reach for a part of the damage", () => {
    const f = fight({ splashTargets: -1, damageMultiplier: 0.25 }, [{}, { dead: true }, { unconscious: true }, { reach: false }, { seen: false }, { hostile: false }, { position: { x: 0, y: 300, z: 0 } }, {}]);
    f.hit(f.all[0]);
    assert.deepEqual(f.steps, ["game", [17, 0.25]]);
    assert.equal(f.place(), "oCAniCtrl_Human::CreateHit");
    assert.deepEqual(f.rules, []);
});

test("without a target the nearest one takes the whole blow", () => {
    const f = fight({ splashTargets: 2, damageMultiplier: 0.1 }, [{}, {}, {}]);
    f.hit(null);
    assert.deepEqual(f.steps, ["game", [10, 1], [11, 0.1]]);
    f.steps.length = 0; f.set.splashTargets = 0; f.run.apply();
    f.hit(null);
    assert.deepEqual(f.steps, ["game"]);
});

test("only the hero with a weapon in the hand; a program without the place does it itself", () => {
    const fist = fight({ splashTargets: -1, damageMultiplier: 0.1 }, [{}], { weaponState: 1 });
    fist.hit(null);
    assert.deepEqual(fist.steps, ["game"]);
    const other = fight({ splashTargets: -1, damageMultiplier: 0.1 }, [{}]);
    other.hit(null, { isPlayer: false, weaponState: 2 });
    assert.deepEqual(other.steps, ["game"]);
    const old = fight({ splashTargets: -1, damageMultiplier: 0.1 }, [{}], { places: false });
    assert.deepEqual(old.rules, [{ splashTargets: -1, splashDamage: 0.1 }]);
});
