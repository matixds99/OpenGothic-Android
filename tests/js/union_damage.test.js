// What a plugin counts the damage of a blow from (mods/union/lib/objects.js, hooks.js, scriptcalls.js): the chance to hit, the type of the
// damage, the true guild and the weapon of the attacker
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { callScript } = require("../../mods/union/lib/scriptcalls.js");
const { createObjects } = require("../../mods/union/lib/objects.js");
const { createHooks } = require("../../mods/union/lib/hooks.js");
const { Script, createCompiler, T, F } = require("../../mods/union/lib/compiler.js");
const { machine } = require("./daedalus_machine.js");
const tables = require("../../mods/union/lib/tables.js");
const engines = require("../../mods/union/lib/engines.js");
const SITES = require("../../mods/union/lib/sites.js");

const external = (name, result, ...args) => [[name, T.FUNC, F.CONST | F.EXTERNAL | F.RETURN, args.length, -1, 0, result], ...args.map((t, i) => [`${name}.PAR${i}`, t, 0, 1, -1, 0, 0])];

test("one function of the scripts gives the true guild and the chances to hit", () => {
    const build = npc => {
        const sc = new Script([external("CONCATSTRINGS", T.STRING, T.STRING, T.STRING), external("INTTOSTRING", T.STRING, T.INT), external("NPC_GETTRUEGUILD", T.INT, T.INSTANCE)].flat(), () => 0, new Uint8Array(0)), c = createCompiler(sc);
        assert.ok(c.compile([{ name: "GAME.D", text: `class C_NPC { var int id; ${npc} };` }], { merge: "error" }).ok);
        const text = callScript(sc), r = c.compile([{ name: "UNION.D", text }], { merge: "error" });
        assert.ok(r.ok, r.error);
        return { sc, text };
    };
    const { sc, text } = build("var int hitchance[5];");
    assert.ok(text.includes("UNION_FIGHT"));
    const m = machine(sc, { CONCATSTRINGS: (a, b) => a + b, INTTOSTRING: String, NPC_GETTRUEGUILD: () => 32 });
    assert.match(String(m.call("UNION_FIGHT", { id: 1 })), /^32( -?\d+){5}$/);
    assert.ok(text.includes("UNION_HIT_CHANCE"));
    // Gothic 1 has no chances in the class, and another size is not the one of the engine
    assert.ok(!build("").text.includes("UNION_FIGHT"));
    assert.ok(!build("var int hitchance[4];").text.includes("UNION_FIGHT"));
    assert.ok(!build("var int hitchance[4];").text.includes("UNION_HIT_CHANCE"));
});

/// objects of the game in a memory, `line`: what the scripts give for a character
function world(line, gothic = "G2") {
    const words = new Map(), bytes = new Map(), asked = [], log = [], taught = [];
    let next = 0x20000000;
    const u32 = (a, v) => v === undefined ? words.get(a) || 0 : void words.set(a, v >>> 0);
    const union = { version: 6, u32, i32: a => u32(a) | 0, f32: (a, v) => v === undefined ? 0 : undefined, u8: (a, v) => v === undefined ? bytes.get(a) || 0 : void bytes.set(a, v), ints: () => [], str: () => "",
        alloc(n) { const a = next; next += (n + 15) & ~15; return a; }, free() { }, allow() { }, define() { }, isPatched: () => false, call: () => 0 };
    const objects = createObjects({ union, gothic, engine: engines[gothic], game: {}, makeText() { }, textOf: () => "", symbol: () => null, weaponMode: () => 0, log: t => log.push(t), sound() { }, nameOf: () => "",
        script: (name, c, ...more) => { asked.push(name); if (name === "UNION_HIT_CHANCE") taught.push([c.id, ...more]); return name === "UNION_FIGHT" ? line(c) : undefined; } });
    union.ints = (a, n) => Array.from({ length: n }, (_, i) => u32(a + i * 4) | 0);
    return { objects, union, asked, taught, N: tables[gothic].fields.oCNpc };
}
const someone = more => Object.assign({ id: 1, serial: 1, valid: true, name: "A", instance: "A", instanceId: 1, health: 10, maxHealth: 10, protection: [0, 5], x: 0, y: 0, z: 0 }, more);

test("the object of a character has the chance to hit, the type of the damage and the true guild", () => {
    let skill = 40;
    const w = world(() => `36 0 ${skill} 20 15 0`), c = someone({ damageType: 2 }), ptr = w.objects.npcObject(c), { N, union } = w;
    w.objects.fight(ptr, c);
    assert.deepEqual([0, 1, 2, 3, 4].map(i => union.u32(ptr + N.hitChance + i * 4)), [0, 40, 20, 15, 0]);
    assert.equal(union.u8(ptr + N.guildTrue), 36);
    assert.equal(w.objects.chanceOf(ptr, 1), 40);
    // many blows of one moment ask the scripts once
    w.objects.fight(ptr, c);
    assert.equal(w.asked.filter(n => n === "UNION_FIGHT").length, 1);
    // he has learned something
    skill = 41;
    const real = Date.now, later = real() + 5000;
    try { Date.now = () => later; w.objects.fight(ptr, c); } finally { Date.now = real; }
    assert.equal(union.u32(ptr + N.hitChance + 4), 41);
});

test("a skill with a weapon that a plugin raises in the memory goes to the game once", () => {
    let skill = 40;
    const w = world(() => `0 0 ${skill} 20 15 0`), c = someone({ isPlayer: true, setHealth() { }, setMana() { } }), ptr = w.objects.npcObject(c), { N, union } = w, at = ptr + N.hitChance + 4, real = Date.now;
    w.objects.repaint(c, true);
    w.objects.later(ptr);
    w.objects.collectAll();
    assert.deepEqual(w.taught, [], "what the game has said itself is not a change");
    union.u32(at, 41);
    w.objects.collectAll();
    w.objects.collectAll();
    assert.deepEqual(w.taught, [[1, 1, 41]]);
    assert.equal(w.objects.chanceOf(ptr, 1), 41);
    // it is changed just before the scripts are asked again: the new number is not lost, and one of the game wins later
    union.u32(at, 43);
    skill = 43;
    try {
        Date.now = () => real() + 5000;
        w.objects.fight(ptr, c);
        assert.deepEqual(w.taught.at(-1), [1, 1, 43]);
        skill = 50;
        Date.now = () => real() + 10000;
        w.objects.fight(ptr, c);
    } finally { Date.now = real; }
    w.objects.collectAll();
    assert.equal(union.u32(at), 50);
    assert.equal(w.taught.length, 2);
});

test("scripts without the function, or with a strange answer, leave the object as it is", () => {
    for (const line of [undefined, null, "", "1 2 3", "a b c d e f"]) {
        const w = world(() => line), c = someone(), ptr = w.objects.npcObject(c);
        w.objects.fight(ptr, c);
        assert.equal(w.union.u32(ptr + w.N.hitChance + 4), 0);
        assert.equal(w.objects.chanceOf(ptr, 1), undefined);
    }
});

test("the descriptor of a hit has the weapon of a blow, not of a shot, a spell or a fist", () => {
    const D = SITES.G2.objects.oSDamageDescriptor, at = SITES.G2.functions["oCNpc::OnDamage_Hit"][0], words = new Map(), places = new Map(), log = [], fought = [];
    let next = 0x5000, seen = null;
    const u32 = (a, v) => v === undefined ? words.get(a) || 0 : void words.set(a, v >>> 0), people = new Map();
    const npcObject = c => { const ptr = 0x1000 + c.id; people.set(ptr, c); return ptr; };
    const union = { version: 6, isPatched: a => a === at, alloc: n => { const a = next; next += (n + 15) & ~15; return a; }, free() { }, u32, u16: () => 0, i32: a => u32(a) | 0, str: () => "", ints: () => [], define() { },
        call(a, ptr, d) { seen = d; return 0; } };
    const objects = { npcObject, paint: npcObject, collectOf() { }, inFrame: () => [], character: p => people.get(p), hasHero: () => true, player: () => null, fall() { }, falling: () => null,
        weaponOf: () => 0x7777, fight: (ptr, c) => fought.push(c.id), chanceOf: (ptr, talent) => talent === 1 ? 40 : 0 };
    const hooks = createHooks({ union, gothic: "G2", objects, views: { hasWindow: () => false }, makeText() { }, setText() { }, textOf: () => "", answers: new Map(), watch: () => true,
        wrap: (name, fn) => { places.set(name, fn); return true; }, guarded: (place, value, fn) => fn(), log: t => log.push(t) });
    hooks.define(); hooks.refresh();
    const hero = { id: 1, serial: 1, valid: true, isPlayer: true, name: "H", health: 100, strength: 81, dexterity: 10, x: 0, y: 0, z: 0 }, wolf = { id: 2, serial: 2, valid: true, name: "Wolf", health: 80, x: 0, y: 0, z: 0 };
    const weaponIn = (state, spell = 0) => { hero.weaponState = state; places.get("oCNpc::OnDamage_Hit")(wolf, [hero, 0, 10, 0, 0, 0, 0, 0, 0, spell, 0, 2], () => 0); return u32(seen + (D.pItemWeapon)); };
    assert.deepEqual([weaponIn(2), weaponIn(3), weaponIn(1), weaponIn(4), weaponIn(5), weaponIn(2, 30)], [0x7777, 0x7777, 0, 0, 0, 0]);
    assert.deepEqual(fought.slice(0, 2), [1, 2]);
    assert.match(log.find(t => t.startsWith("[hit]")), /strength 81, dexterity 10, chance to hit 40 %/);
});
