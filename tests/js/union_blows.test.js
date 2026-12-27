// A hit that a hook of oCNpc::OnDamage_Hit does itself (mods/union/lib/hooks.js, hitPlace): New Balance takes the health and does not call
// the original, the game still shows the hit (the stumble, the blood, the sound) without taking the health again
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createHooks } = require("../../mods/union/lib/hooks.js");
const SITES = require("../../mods/union/lib/sites.js");

const NAMES = ["oCNpc::OnDamage_Hit", "oCNpc::ChangeAttribute", "oCNpc::DropUnconscious", "oCNpc::DoDie"];

function game(work, hooked = NAMES) {
    const at = new Map(NAMES.map(n => [SITES.G2.functions[n][0], n])), places = new Map(), people = new Map(), answers = new Map(), asked = [], falls = [], log = [];
    let next = 0x5000, falling = null;
    const union = { version: 6, isPatched: a => hooked.includes(at.get(a)), alloc: () => (next += 0x200), free() { }, u32: () => 0, u16: () => 0, i32: () => 0, str: () => "", ints: () => [], define: (a, how, fn) => answers.set(a, fn),
        call(a, ptr, ...rest) { asked.push(at.get(a)); return work(at.get(a), people.get(ptr), { original: () => answers.get(a)(ptr, ...rest), answers, people }) | 0; } };
    const npcObject = c => { const ptr = 0x1000 + c.id; people.set(ptr, c); return ptr; };
    const objects = { npcObject, paint: npcObject, collectOf() { }, inFrame: () => [], character: p => people.get(p), hasHero: () => true, player: () => null, fall: (ptr, dies, by) => { falls.push([people.get(ptr), dies, people.get(by)]); return 0; }, isFalling: c => c === falling };
    const hooks = createHooks({ union, gothic: "G2", objects, views: { hasWindow: () => false }, makeText() { }, setText() { }, textOf: () => "", answers: new Map(),
        watch: () => true, wrap: (name, fn) => { places.set(name, fn); return true; }, guarded: (place, value, fn) => fn(), log: t => log.push(t) });
    hooks.define(); hooks.refresh();
    return { hooks, asked, falls, log, fall: c => { falling = c; }, ask: (name, self, args, original) => places.get(name)(self, args, original) };
}
const wolf = () => ({ id: 2, serial: 2, valid: true, name: "Wolf", health: 80, x: 0, y: 0, z: 0 });
const hero = () => ({ id: 1, serial: 1, valid: true, isPlayer: true, name: "Hero", health: 100, x: 0, y: 0, z: 0 });
const DAMAGE = by => [by, 0, 0, 30, 0, 0, 0, 0, 0, 0, 1, 4];

test("the plugin takes the health: the game does its hit once and takes nothing", () => {
    const g = game((name, c) => { if (name === "oCNpc::OnDamage_Hit") c.health -= 60; return 0; }), h = hero(), w = wolf(), done = [];
    assert.equal(g.ask("oCNpc::OnDamage_Hit", h, DAMAGE(w), a => { done.push(a.length); return 25; }), 25);
    assert.deepEqual(done, [12]);
    assert.equal(g.ask("oCNpc::ChangeAttribute", w, [0, -25], () => assert.fail()), 0, "another character: its hook");
    const asked = g.asked.length;
    assert.equal(g.ask("oCNpc::ChangeAttribute", h, [0, -25], () => assert.fail()), 0);
    assert.equal(g.asked.length, asked, "not a thing for the hook");
    g.ask("oCNpc::ChangeAttribute", h, [0, -25], () => 0);
    assert.equal(g.asked.length, asked + 1, "only the one of the hit");
    assert.ok(g.log.some(t => t.startsWith("[hit] Wolf hits the hero: health 100 -> 40")));
});

test("the plugin does no damage, knocks out, or calls the original: the game has nothing to add", () => {
    const h = hero(), w = wolf();
    game(() => 0).ask("oCNpc::OnDamage_Hit", h, DAMAGE(w), () => assert.fail("he has dodged it"));
    game((name, c) => { c.health = 1; c.unconscious = true; return 0; }).ask("oCNpc::OnDamage_Hit", h, DAMAGE(w), () => assert.fail("he lies"));
    const o = hero(); let n = 0;
    assert.equal(game((name, c, { original }) => original()).ask("oCNpc::OnDamage_Hit", o, DAMAGE(w), () => { ++n; o.health -= 5; return 5; }), 5);
    assert.equal(n, 1);
    // no hook of ChangeAttribute: the loss of the health could not be left out
    const p = hero();
    game((name, c) => { c.health -= 60; return 0; }, ["oCNpc::OnDamage_Hit"]).ask("oCNpc::OnDamage_Hit", p, DAMAGE(w), () => assert.fail());
});

test("DoDie and DropUnconscious that a plugin calls go to the game, and its places do not ask the hooks for them", () => {
    const die = SITES.G2.functions["oCNpc::DoDie"][0], drop = SITES.G2.functions["oCNpc::DropUnconscious"][0], h = hero(), w = wolf();
    const g = game((name, c, { answers }) => { answers.get(drop)(0x1001, 0, 0x1002); answers.get(die)(0x1002, 0x1001); return 0; });
    g.ask("oCNpc::OnDamage_Hit", h, DAMAGE(w), () => 0);
    assert.deepEqual(g.falls, [[h, false, w], [w, true, h]]);
    const asked = g.asked.length;
    g.fall(w);
    for (const name of ["oCNpc::DoDie", "oCNpc::DropUnconscious", "oCNpc::ChangeAttribute"]) assert.equal(g.ask(name, w, [0, 0], () => 0), undefined);
    assert.equal(g.asked.length, asked);
});
