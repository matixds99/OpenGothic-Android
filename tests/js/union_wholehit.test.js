// A whole hit, oCNpc::OnDamage: its hooks run around the hit of the game, and the parts of it (OnDamage_Script, OnDamage_Hit...) have the same
// oSDamageDescriptor (mods/union/lib/hooks.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createHooks } = require("../../mods/union/lib/hooks.js");
const SITES = require("../../mods/union/lib/sites.js");
const WHOLE = "oCNpc::OnDamage", PART = "oCNpc::OnDamage_Script";

function game(gothic, { inTable = false, work }) {
    const S = SITES[gothic], at = new Map([WHOLE, PART].map(n => [S.functions[n][0], n])), D = S.objects.oSDamageDescriptor, words = new Map(), places = new Map(), answers = new Map(), log = [], people = new Map();
    const SLOT = 0x900, HOOK = 0x10000000;
    let next = 0x5000;
    const u32 = (a, v) => v === undefined ? words.get(a) || 0 : void words.set(a, v >>> 0);
    const npcObject = c => { const ptr = 0x1000 + c.id; people.set(ptr, c); return ptr; };
    u32(SLOT, inTable ? HOOK : S.functions[WHOLE][0]);
    const union = { version: 6, isPatched: a => at.get(a) === PART || !inTable && at.get(a) === WHOLE, alloc: n => { const a = next; next += (n + 15) & ~15; return a; }, free() { }, u32, u16: () => 0, i32: a => u32(a) | 0, str: () => "", ints: () => [],
        define: (a, how, fn) => answers.set(a, fn),
        call(a, ptr, d) { const name = a === HOOK ? WHOLE : at.get(a); return work({ name, d, D, u32, original: () => answers.get(S.functions[name][0])(ptr, d) }) | 0; } };
    const own = [], objects = { npcObject, paint: npcObject, ownDamage: (ptr, list) => own.push([ptr, ...list]), repaint() { }, collectOf() { }, inFrame: () => [], character: p => people.get(p), hasHero: () => true, player: () => null, fall() { }, falling: () => null };
    const hooks = createHooks({ union, gothic, slots: { [WHOLE]: SLOT }, objects, views: { hasWindow: () => false }, makeText() { }, setText() { }, textOf: () => "", answers: new Map(), watch: () => true,
        wrap: (name, fn) => { places.set(name, fn); return true; }, guarded: (place, value, fn) => fn(), log: t => log.push(t) });
    hooks.define(); hooks.refresh();
    const man = { id: 1, serial: 1, valid: true, name: "Man", health: 100, x: 0, y: 0, z: 0 }, wolf = { id: 2, serial: 2, valid: true, name: "Wolf", health: 80, x: 0, y: 0, z: 0 };
    const args = [man, 0, 0, 30, 0, 0, 0, 0, 0, 0, 0, 4];
    return { hooks, log, places, own, args, man, wolf, hit: original => places.get(WHOLE)(wolf, args, original), part: () => places.get(PART)(wolf, args, () => 0) };
}

for (const gothic of ["G2", "G1"]) for (const inTable of [false, true]) {
    test(`the hook runs around the hit, its parts have the same descriptor, ${gothic}${inTable ? ", the hook is in the table of the functions" : ""}`, () => {
        const order = [], seen = [];
        const g = game(gothic, { inTable, work: ({ name, d, original }) => { seen.push(d); order.push(name); const r = original(); order.push(`end ${name}`); return r; } });
        assert.ok(g.hooks.isOn(WHOLE));
        g.hit(() => { order.push("the game"); g.part(); return 1; });
        assert.deepEqual(order, [WHOLE, "the game", PART, `end ${PART}`, `end ${WHOLE}`]);
        assert.equal(seen[0], seen[1]);
        g.part();
        assert.notEqual(seen[2], seen[0], "a part without its whole has its own");
    });
}

test("a hook that does not call the original stops the hit", () => {
    const g = game("G2", { work: ({ name, original }) => name === WHOLE ? 0 : original() });
    let ran = 0;
    assert.notEqual(g.hit(() => ++ran), undefined, "the place has its answer, the game does nothing");
    assert.equal(ran, 0);
    assert.ok(g.log.some(t => t === "[hit] a plugin does not let Man hurt Wolf"), g.log.join("\n"));
});

test("a hook that changes the damages: the game gets them", () => {
    const g = game("G2", { work: ({ name, d, D, u32, original }) => { if (name === WHOLE) u32(d + D.aryDamage + 2 * 4, 55); return original(); } });
    let given = null;
    g.hit(a => { given = a; return 1; });
    assert.equal(given[1 + 2], 55);
});

test("the damages of its own are in the attacker only when it has no weapon, a part of the hit does not write them again", () => {
    const g = game("G2", { work: ({ original }) => original() });
    const list = g.args.slice(1, 9), none = list.map(() => 0);
    for (const [state, spell, seen] of [[0, 0, list], [1, 0, list], [undefined, 0, list], [2, 0, none], [3, 0, none], [5, 0, none], [6, 30, none], [1, 30, none]]) {
        g.own.length = 0; g.man.weaponState = state; g.args[9] = spell;
        g.hit(() => { g.part(); return 1; });
        assert.deepEqual(g.own, [[0x1001, ...seen]], `${state} ${spell}`);
    }
});
