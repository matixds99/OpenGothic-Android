// The cry of one who is hurt by a plugin (oCNpc::OnDamage_Sound, mods/union/lib/hooks.js, objects.js, scriptcalls.js): the game does not see
// such a hit as its own, and a hook of a plugin may keep him silent
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createHooks } = require("../../mods/union/lib/hooks.js");
const SCRIPTS = require("../../mods/union/lib/scriptcalls.js");
const { machine } = require("./daedalus_machine.js");
const { Script, createCompiler, T, F } = require("../../mods/union/lib/compiler.js");
const SITES = require("../../mods/union/lib/sites.js");
const WHOLE = "oCNpc::OnDamage", CRY = "oCNpc::OnDamage_Sound";

/// a plugin that hits the wolf with 30; `lets`: does its hook of the sound let the original run, undefined: it has no such hook
function hit(gothic, { health = 100, armor = 0, lets, falls } = {}) {
    const S = SITES[gothic], D = S.objects.oSDamageDescriptor, words = new Map(), answers = new Map(), cries = [], seen = [], log = [];
    const at = new Map([WHOLE, CRY].map(n => [S.functions[n][0], n])), WOLF = 0x1000, MAN = 0x2000, DAMAGE = 0x3000;
    const people = new Map([[WOLF, { id: 2, serial: 2, valid: true, name: "Wolf", health, x: 0, y: 0, z: 0 }], [MAN, { id: 1, serial: 1, valid: true, name: "Man", health: 100, x: 0, y: 0, z: 0 }]]);
    let next = 0x5000;
    const u32 = (a, v) => v === undefined ? words.get(a) || 0 : void words.set(a, v >>> 0);
    const union = { version: 6, isPatched: a => lets !== undefined && at.get(a) === CRY, alloc: n => (next += n + 16), free() { }, u32, u16: () => 0, i32: a => u32(a) | 0, str: () => "", ints: () => [], define: (a, how, fn) => answers.set(a, fn),
        call(a, ptr, d) { seen.push([at.get(a), ptr, d]); return lets ? answers.get(a)(ptr, d) | 0 : 0; } };
    const objects = { npcObject: () => WOLF, paint: () => WOLF, repaint() { }, collectOf() { }, inFrame: () => [], character: p => people.get(p), hasHero: () => true, player: () => null, falling: () => null, hit: () => null, protectionOf: () => armor,
        takeHealth(ptr, value) { const c = people.get(ptr); c.health -= value; if (falls) c[falls] = true; }, tell() { }, cry: ptr => { cries.push(ptr); return 0; } };
    const hooks = createHooks({ union, gothic, objects, views: { hasWindow: () => false }, makeText() { }, setText() { }, textOf: () => "", answers: new Map(), watch: () => true, wrap: () => false, guarded: (place, value, fn) => fn(), log: t => log.push(t) });
    hooks.define(); hooks.refresh();
    u32(DAMAGE + D.pNpcAttacker, MAN); u32(DAMAGE + D.aryDamage + 4, 30);
    answers.get(S.functions[WHOLE][0])(WOLF, DAMAGE);
    return { cries: cries.length, seen, log, WOLF, DAMAGE };
}

for (const gothic of ["G2", "G1"]) {
    test(`one who is hurt by a plugin cries, ${gothic}`, () => {
        assert.equal(hit(gothic).cries, 1);
        assert.equal(hit(gothic, { armor: 50 }).cries, 0, "the armor has held it");
        assert.equal(hit(gothic, { falls: "dead" }).cries, 0, "the game has a sound for his end");
        assert.equal(hit(gothic, { falls: "unconscious" }).cries, 0);
    });
    test(`the hook of a plugin decides about the cry, ${gothic}`, () => {
        const silent = hit(gothic, { lets: false }), loud = hit(gothic, { lets: true });
        assert.deepEqual(silent.seen, [[CRY, silent.WOLF, silent.DAMAGE]], "it gets the descriptor of the plugin, with the name of its spell");
        assert.equal(silent.cries, 0);
        assert.equal(loud.cries, 1);
        assert.ok(loud.log.includes(`the hook of ${CRY} runs when a hit of a plugin hurts somebody`), loud.log.join("\n"));
    });
}

test("the scripts tell the voice of a character", () => {
    const sc = new Script([], () => 0, new Uint8Array(0)), c = createCompiler(sc);
    assert.ok(c.compile([{ name: "GAME.D", text: "class C_NPC { var int id; var int voice; };" }], { merge: "error" }).ok);
    const text = SCRIPTS.callScript(sc), r = c.compile([{ name: "UNION.D", text }], { merge: "error" });
    assert.ok(r.ok, r.error);
    assert.equal(machine(sc, {}).call("UNION_VOICE", { "C_NPC.VOICE": [9] }), 9);
});
