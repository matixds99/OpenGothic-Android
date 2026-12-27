// How far a blow reaches (oCNpc::GetFightRange, IsInFightRange), and the hooks that Union puts in the CALLs of a function
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createObjects } = require("../../mods/union/lib/objects.js");
const { createHooks } = require("../../mods/union/lib/hooks.js");
const { entryOf } = require("../../mods/union/lib/calls.js");
const SITES = require("../../mods/union/lib/sites.js");
const tables = require("../../mods/union/lib/tables.js");
const engines = require("../../mods/union/lib/engines.js");

const [SET_BASE, SET_FIST, SET_G, GET_RANGE, SAME_HEIGHT] = engines.G2.npc.fight;
const HOOK = 0x1035ccb0;                                     // where the plugin has the hook of SetFightRangeBase

/// the few functions of the engine that the ranges need, as the program does them; `scales`: a plugin has changed the CALL of SetFightRangeBase
function world(gothic, scales = false) {
    const N = tables[gothic].fields.oCNpc, words = new Map(), texts = new Map(), at = new Map(), log = [];
    let next = 0x20000000;
    const u32 = (a, v) => v === undefined ? words.get(a) || 0 : void words.set(a, v >>> 0), i32 = a => u32(a) | 0;
    const f = new DataView(new ArrayBuffer(4)), f32 = (a, v) => { if (v === undefined) { f.setUint32(0, u32(a)); return f.getFloat32(0); } f.setFloat32(0, v); u32(a, f.getUint32(0)); };
    const patched = new Set(), call = SITES.G2.calls["oCNpc::SetFightRangeBase"];
    if (scales) { patched.add(call + 1); u32(call, 0xE8); u32(call + 1, HOOK - call - 5); }
    const union = { version: 6, u32, i32, f32, ints: (a, n) => Array.from({ length: n }, (_, i) => i32(a + i * 4)), alloc(n) { const a = next; next += (n + 15) & ~15; return a; }, free() { }, allow() { },
        define: (a, how, fn) => at.set(a, fn), isPatched: a => patched.has(a),
        call(a, ptr, v) {
            if (a === HOOK) v = Math.round(v * (1 + (f32(ptr + N.model_scale + 8) - 1) / 2));
            if (a === SET_BASE || a === HOOK) u32(ptr + N.fightRangeBase, v);
            if (a === SET_FIST) u32(ptr + N.fightRangeFist, v);
            if (a === SET_G) u32(ptr + N.fightRangeG, v);
            if (a === SAME_HEIGHT) return w_.apart ? 0 : 1;
            if (a !== GET_RANGE) return 0;
            const w = w_.objects.weaponOf(ptr);
            return i32(ptr + N.fightRangeBase) + (w === 0 ? i32(ptr + N.fightRangeFist) : i32(w + tables[gothic].fields.oCItem.range));
        } };
    const w_ = {};
    w_.objects = createObjects({ union, gothic, engine: engines[gothic], game: {}, makeText: (p, t) => texts.set(p, t), textOf: p => texts.get(p) || "", symbol: n => n === "ITMW_A" ? { index: 9, value: 0 } : null, weaponMode: () => 0,
        log: t => log.push(t), sound() { }, nameOf: i => i === 9 ? "ITMW_A" : "", script: () => undefined, setText: (p, t) => texts.set(p, t) });
    w_.objects.define();
    const fn = name => at.get(tables[gothic].functions[name][0][0]);
    return Object.assign(w_, { union, fn, log, texts, N, f32, u32 });
}
const MAN = { visual: "HUMANS.MDH", scale: [1, 1, 1], box: [-17, -90, -15, 17, 35, 1], bounds: [-90, -95, -25, 90, 90, 30], fightRange: [60, 50, 100], weaponRange: 0 };
const WOLF = { visual: "WOLF.MDH", scale: [1, 1, 1], box: [-15, -40, -64, 15, 42, 32], bounds: [-20, -45, -80, 20, 45, 75], fightRange: [170, 30, 100], weaponRange: 0 };
const person = (id, body, o) => ({ serial: id, id, valid: true, name: `${id}`, x: 0, y: 0, z: 0, rotation: 90, armor: "", weaponItem: "", rangedItem: "", weaponState: 1, health: 100, maxHealth: 100, anims: [], animation: () => [], body, ...o });

/// the way on the ground as the game measures it: from the middle of one body to the middle of the other one, `up` cm higher or lower
const MIDDLES = (90 + 95) / 2 - (45 + 45) / 2, over = (way, up = MIDDLES) => Math.round(Math.hypot(way, up));

test("a blow reaches the box of the target: the range of the one who strikes and nothing of the other one", () => {
    const w = world("G2"), hero = person(1, MAN), wolf = person(2, WOLF, { z: 200, rotation: 270 });
    assert.equal(w.objects.reachOf(wolf, hero, false), over(170 + 30 + 30));
    assert.equal(w.objects.reachOf(wolf, hero, true), over(170 + 30 + 30 + 100), "with FIGHT_RANGE_G");
    assert.equal(w.objects.reachOf(hero, wolf, false), over(60 + 50 + 80), "the head of the wolf");
    // from the side the wolf is thin
    const side = person(3, WOLF, { z: 200, rotation: 0 });
    assert.equal(w.objects.reachOf(hero, side, false), over(60 + 50 + 20));
    // a weapon takes the place of the fists at once
    hero.weaponState = 2; hero.weaponItem = "ITMW_A"; hero.body = { ...MAN, weaponRange: 70 };
    assert.equal(w.objects.reachOf(hero, wolf, false), over(60 + 70 + 80));
});

test("on a slope the height does not take the reach away, while the original calls it the same height", () => {
    const w = world("G2"), hero = person(1, MAN), wolf = person(2, WOLF, { z: 200, rotation: 270, y: -80 });
    assert.equal(w.objects.reachOf(hero, wolf, false), over(60 + 50 + 80, MIDDLES + 80));
    assert.equal(w.objects.reachOf(wolf, hero, false), over(170 + 30 + 30, MIDDLES + 80), "from below too");
    w.apart = true;
    assert.equal(w.objects.reachOf(hero, wolf, false), 60 + 50 + 80, "on a rock: the game sees that it is too far");
});

test("a plugin that changes the calls of SetFightRangeBase makes the reach of a big monster longer", () => {
    const hero = person(1, MAN), big = person(2, { ...WOLF, scale: [1.5, 1.5, 1.5] }, { z: 200, rotation: 270 });
    assert.equal(world("G2", false).objects.reachOf(big, hero, false), over(230, 92.5 - 67.5));
    assert.equal(world("G2", true).objects.reachOf(big, hero, false), over(213 + 30 + 30, 92.5 - 67.5));
});

test("an older program, Gothic 1 and a monster without a range: the game counts itself", () => {
    const hero = person(1, MAN), wolf = person(2, WOLF, { z: 200 });
    assert.equal(world("G1").objects.reachOf(wolf, hero, false), undefined);
    assert.equal(world("G2").objects.reachOf(person(3, undefined), hero, false), undefined);
    assert.equal(world("G2").objects.reachOf(person(4, { ...WOLF, fightRange: [0, 0, 0] }), hero, false), undefined);
});

test("oCNpc::IsInFightRange gives the distance to the box, and the model is known by its name", () => {
    const w = world("G2"), hero = person(1, MAN), wolf = person(2, WOLF, { z: 230, rotation: 270 }), a = w.objects.paint(hero, false), b = w.objects.paint(wolf, false), d = 0x5000;
    assert.equal(w.fn("oCNpc::IsInFightRange")(a, b, d), 0);
    assert.ok(Math.abs(w.f32(d) - 150) < 1);
    assert.equal(w.fn("oCNpc::IsInFightRange")(b, a, d), 1);
    assert.equal(w.texts.get(b + w.N.mds_name), "WOLF.MDS");
});

test("a death that a plugin causes is done once, whatever the scripts of the game ask in the middle of it", () => {
    const w = world("G2"), hero = person(1, MAN, { isPlayer: true }), ptr = w.objects.paint(hero, true);
    let kills = 0;
    hero.setHealth = v => { hero.health = v; }; hero.setMana = () => { };
    hero.kill = () => { if (++kills > 5) return; w.objects.collectOf(hero); w.objects.fall(ptr, true, 0); w.objects.settleAll(); hero.dead = true; hero.health = 0; };
    w.objects.fall(ptr, true, 0); w.objects.collectOf(hero); w.objects.settleAll(); w.objects.collectOf(hero);
    assert.equal(kills, 1);
    assert.equal(w.log.filter(t => t.includes("killed by a plugin")).length, 1);
});

/// the hooks of createHooks with a program where only the CALL of a function is changed
function hooksOf(name, target, { reachOf, originalReach } = {}) {
    const at = SITES.G2.calls[name], places = new Map(), asked = [], log = [];
    const word = a => a === at ? 0xE8 : a === at + 1 ? (target - at - 5) >>> 0 : 0;
    const union = { version: 6, isPatched: (a, n) => a <= at + 1 && a + n > at + 1, alloc: () => 0x5000, free() { }, u32: word, u16: () => 0, i32: () => 0, str: () => "", ints: () => [], define() { }, call(a) { asked.push(a); return 1; } };
    const objects = { npcObject: c => 0x1000 + c.id, paint: c => 0x1000 + c.id, collectOf() { }, inFrame: () => [], character: () => undefined, hasHero: () => true, player: () => null, reachOf };
    const hooks = createHooks({ union, gothic: "G2", objects, views: { hasWindow: () => false }, makeText() { }, setText() { }, textOf: () => "", answers: new Map(), originalReach,
        watch: () => true, wrap: (n, fn) => { places.set(n, fn); return true; }, guarded: (place, value, fn) => fn(), log: t => log.push(t) });
    hooks.define(); hooks.refresh();
    return { hooks, places, asked, log, union, at };
}

test("a hook in the CALLs of a function: the game asks the hook, not the function that is as it was", () => {
    const name = "oCNpc::AssessEnemy_S", g = hooksOf(name, 0x103eb720), wolf = person(2, WOLF), hero = person(1, MAN);
    assert.equal(entryOf(g.union, "G2", name, SITES.G2.functions[name][0]), 0x103eb720);
    assert.equal(entryOf(g.union, "G2", "oCNpc::IsHuman", 0x742640), 0x742640);
    g.places.get(name)(wolf, [hero], () => 0);
    assert.deepEqual(g.asked, [0x103eb720]);
    assert.ok(g.hooks.isServed([g.at + 1, 4]));
    assert.ok(!g.hooks.isServed([SITES.G2.calls["oCNpc::AssessBody_S"] + 1, 4]));
});

test("the game asks for the reach, and [Union] bOriginalReach=0 leaves it to the game", () => {
    const hero = person(1, MAN, { isPlayer: true }), wolf = person(2, WOLF), g = hooksOf("oCNpc::AssessEnemy_S", 0x103eb720, { reachOf: (a, b, walking) => walking ? 330 : 230 });
    const ask = g.places.get("oCNpc::GetFightRange");
    assert.equal(ask(wolf, [hero, 260, 0], () => 260), 230);
    assert.equal(ask(wolf, [hero, 260, 0], () => 260), 230);
    assert.equal(ask(wolf, [hero, 360, 100], () => 360), 330);
    assert.equal(ask(wolf, [null, 260, 0], () => 260), undefined);
    assert.equal(g.log.filter(t => t.startsWith("[range]")).length, 1, "told once");
    g.hooks.stop();
    assert.equal(g.places.get("oCNpc::GetFightRange"), null);
    assert.ok(!hooksOf("oCNpc::AssessEnemy_S", 0x103eb720, { reachOf: () => 1, originalReach: () => false }).places.has("oCNpc::GetFightRange"));
});
