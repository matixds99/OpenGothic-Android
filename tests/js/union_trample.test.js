// The meatbugs under the feet of the hero and the training dummies of New Balance (mods/union/lib/trample.js, lib/tools.js)
"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createTrample } = require("../../mods/union/lib/trample.js");
const { createTools } = require("../../mods/union/lib/tools.js");

const NB = { GIL_MEATBUG: 22, GIL_SEPERATOR_HUM: 20, AIV_MM_REAL_ID: 43, ID_MEATBUG: 1, ID_TRAINING_AIM: 116 };
const G1 = { GIL_MEATBUG: 23 };

function npc(o) {
    const n = { name: o.instance, guild: 22, dead: false, puppet: false, x: 30, y: 0, z: 0, rotation: 90, kind: 0, visual: "MEATBUG", health: 10, maxHealth: 10, ...o };
    return Object.assign(n, { flags: () => o.flags || 0, aiVar: i => i === 43 ? n.kind : 0, body: { visual: n.visual }, kill(by) { n.dead = true; n.by = by; }, remove() { n.gone = true; }, setHealth(v) { n.health = v; n.healed = (n.healed || 0) + 1; } });
}
function world(list, constants, spawns = true) {
    const all = [...list], made = [], sounds = [], told = [], watching = [];
    const npcs = { nearby: r => all.filter(n => !n.gone && Math.hypot(n.x, n.z) < r) };
    if (spawns) npcs.spawn = (instance, x, y, z, rotation) => { made.push([instance, x, y, z, rotation]); if (spawns === "never") return null; const n = npc({ instance, x, y, z, rotation, kind: 116, visual: "ZIELSCHEIBE" }); all.push(n); return n; };
    const constant = name => name in constants ? constants[name] : null;
    return { all, npcs, constant, made, sounds, told, watching, make: (on = true) => createTrample({ npcs, constant, on: () => on, sound: n => sounds.push(n), watch: fn => watching.push(fn), log: t => told.push(t) }) };
}
const hero = { valid: true, dead: false, guild: 19, x: 0, y: 0, z: 0 };
const walk = (t, guild = 19) => { for (let i = 0; i < 4; ++i) t.tick({ ...hero, guild, x: i * 10 }, 100); };

test("a step kills a meatbug, with its noise, and by the hero", () => {
    const bug = npc({ instance: "MEATBUG", kind: 1 }), w = world([bug], NB);
    walk(w.make());
    assert.deepEqual([bug.dead, w.sounds.length, bug.by.guild], [true, 1, 19]);
});

test("the others of the guild of the meatbugs live: dummies, turtles, snakes, wisps, rats, a barrel", () => {
    const others = [["AIM", 116, "ZIELSCHEIBE"], ["AIM_300", 116, "ZIELSCHEIBE"], ["TURTLE_ISLAND", 83, "TURTLE"], ["RIESENNATTER", 91, "SNAKE"], ["WISP_DETECTOR_AST", 49, "IRRLICHT"], ["SHIP_RAT_01", 0, "GIANT_RAT"], ["SCHWAPUFASS", 1, "SCHWAPUFASS"]]
        .map(([instance, kind, visual]) => npc({ instance, kind, visual }));
    const w = world(others, NB);
    walk(w.make());
    assert.deepEqual(others.filter(n => n.dead).map(n => n.instance), []);
});

test("without the setting, standing, an immortal one, one too high: nothing", () => {
    const bug = o => npc({ instance: "MEATBUG", kind: 1, ...o });
    for (const [n, on, moves] of [[bug({}), false, true], [bug({}), true, false], [bug({ flags: 2 }), true, true], [bug({ y: 100 }), true, true]]) {
        const w = world([n], NB), t = w.make(on);
        if (moves) walk(t); else for (let i = 0; i < 4; ++i) t.tick(hero, 100);
        assert.equal(n.dead, false);
    }
});

test("Gothic 1 has no kind of a monster in its scripts: the guild and the model say it", () => {
    const bug = npc({ instance: "MEATBUG", guild: 23 }), other = npc({ instance: "X", guild: 23, visual: "WARAN" }), w = world([bug, other], G1);
    walk(w.make(), 1);
    assert.deepEqual([bug.dead, other.dead, w.made.length], [true, false, 0]);
});

test("a dummy that is dead in the savegame stands again at its place, once", () => {
    const aim = npc({ instance: "AIM_600", kind: 116, visual: "ZIELSCHEIBE", dead: true, x: 400, y: 5, z: -20, rotation: 33 });
    const alive = npc({ instance: "AIM", kind: 116, visual: "ZIELSCHEIBE", x: 200 }), wolf = npc({ instance: "WOLF", guild: 32, kind: 9, dead: true });
    const w = world([aim, alive, wolf], NB), t = w.make();
    for (let i = 0; i < 50; ++i) t.tick(hero, 100);
    assert.deepEqual([w.made, aim.gone, alive.gone, wolf.gone, w.told.length], [[["AIM_600", 400, 5, -20, 33]], true, undefined, undefined, 1]);
});

test("a dummy that cannot be made stays, and it is asked once in a game", () => {
    const aim = npc({ instance: "AIM", kind: 116, dead: true }), w = world([aim], NB, "never"), t = w.make();
    for (let i = 0; i < 50; ++i) t.tick(hero, 100);
    assert.deepEqual([w.made.length, aim.gone, w.told.length], [1, undefined, 1]);
    t.newGame(); t.tick(hero, 100);
    assert.equal(w.made.length, 2);
    // an older program, or the scripts of another game
    const old = world([npc({ instance: "AIM", kind: 116, dead: true })], NB, false); old.make().tick(hero, 5000);
    const constants = { ...NB }; delete constants.ID_TRAINING_AIM;
    const plain = world([npc({ instance: "X", kind: 116, dead: true })], constants); plain.make().tick(hero, 5000);
    assert.deepEqual([old.told.length, plain.made.length], [0, 0]);
});

test("every blow begins with all of the health, what its effects take stays until the next one", () => {
    const aim = npc({ id: 7, instance: "AIM", kind: 116, health: 50000, maxHealth: 50000, x: 200 }), wolf = npc({ id: 8, instance: "WOLF", guild: 32, kind: 9, health: 1 }), w = world([aim, wolf], NB), t = w.make(), starts = [], ends = [];
    t.tick(hero, 16);
    assert.equal(w.watching.length, 1);
    for (let i = 0; i < 4; ++i) {
        w.watching[0](aim); w.watching[0](wolf);
        starts.push(aim.health);
        aim.health -= 1000; t.tick(hero, 100);
        aim.health -= 500; t.tick(hero, 100);
        // the plugin heals it once in a second: that does not stay
        for (let k = 0; k < 30; ++k) { if (k % 10 === 0) aim.health = 50000; t.tick(hero, 100); }
        ends.push(aim.health);
    }
    assert.deepEqual([starts, ends, wolf.health], [[50000, 50000, 50000, 50000], [48500, 48500, 48500, 48500], 1]);
    assert.match(w.told[0], /a new blow, health 50000 -> 50000/);
    assert.match(w.told[1], /100 ms after the blow, health 50000 -> 49000/);
    for (let i = 0; i < 200; ++i) { w.watching[0](aim); aim.health = 1; t.tick(hero, 100); }
    assert.equal(w.told.length, 120);
});

test("the damage of the blow itself stays too, though the plugin heals it at once", () => {
    const aim = npc({ id: 7, instance: "AIM", kind: 116, health: 50000, maxHealth: 50000, x: 200 }), wolf = npc({ id: 8, instance: "WOLF", guild: 32, kind: 9, health: 5 }), w = world([aim, wolf], NB), t = w.make();
    t.tick(hero, 16);
    for (let i = 0; i < 3; ++i) {
        w.watching[0](aim); t.healed(aim, 320); t.healed(wolf, 3); t.tick(hero, 16);
        assert.deepEqual([aim.health, wolf.health], [49680, 5]);
        aim.health -= 50; t.tick(hero, 500); aim.health = 50000; t.tick(hero, 500);
        assert.equal(aim.health, 49630);
    }
    assert.match(w.told[1], /the blow itself takes 320, health 50000 -> 49680/);
    w.watching[0](aim); t.healed(aim, 90000); t.tick(hero, 16);
    assert.deepEqual([aim.health, aim.dead], [1, false]);
});

test("a dummy without a blow is left alone, and so is one after a new game", () => {
    const aim = npc({ id: 7, instance: "AIM", kind: 116, health: 100, maxHealth: 50000, x: 200 }), w = world([aim], NB), t = w.make();
    for (let i = 0; i < 30; ++i) t.tick(hero, 100);
    assert.deepEqual([aim.health, aim.healed], [100, undefined]);
    w.watching[0](aim); aim.health = 48000; t.tick(hero, 100); t.newGame();
    aim.health = 50000; t.tick(hero, 100);
    assert.equal(aim.health, 50000);
    // nobody looks at the hits of a game without dummies
    const other = world([npc({ instance: "MEATBUG", kind: 1 })], NB);
    walk(other.make());
    assert.equal(other.watching.length, 0);
});

test("the tools of the module: blows at a dummy do not kill it, a meatbug beside it dies", () => {
    const aim = npc({ instance: "AIM", kind: 116, visual: "ZIELSCHEIBE", x: 40 }), bug = npc({ instance: "MEATBUG", kind: 1, x: 20 }), w = world([aim, bug], NB), sounds = [];
    const player = { ...hero, ammo: null, aiVar: () => 0, talent: () => 0 };
    const tools = createTools({
        gothic: "G2", language: () => "pl", seen() { }, value: () => null,
        game: {
            player, npcs: w.npcs, inventory: undefined, touch: { speed: () => 1 }, savegame: { age: () => 0 }, hud: { configure() { }, refreshLabels() { } }, effects: { sound: (...a) => sounds.push(a) },
            screen: { size: () => ({ width: 1920, height: 1080 }), textSize: () => ({ width: 10, height: 20 }) }, world: { isPaused: () => false, symbol: n => n in NB ? { value: NB[n] } : null, time: () => ({ day: 1, hour: 1, minute: 1 }) }
        }
    });
    for (let i = 0; i < 6; ++i) { player.x = i * 8; tools.tick(100); }
    assert.deepEqual([aim.dead, bug.dead, sounds.length], [false, true, 1]);
});
