// What the damage of a plugin grows with (mods/union/lib/hooks.js, objects.js): a shot adds the strength or the dexterity once and knows the
// arrow, and the things in the bags have their weight and their damage (the stamina and the bleeding are counted from them)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createHooks } = require("../../mods/union/lib/hooks.js");
const { createObjects } = require("../../mods/union/lib/objects.js");
const tables = require("../../mods/union/lib/tables.js");
const SITES = require("../../mods/union/lib/sites.js");
const WHOLE = "oCNpc::OnDamage", PART = "oCNpc::OnDamage_Hit", POINT = 6, BOW = 1 << 19, CROSSBOW = 1 << 20;

/// the hooks of a hit, `work` is the plugin: {name, ary: the damages of the descriptor, weapon, kinds, set(i, v), original}
function hits(work, gothic = "G2") {
    const S = SITES[gothic], D = S.objects.oSDamageDescriptor, at = new Map([WHOLE, PART].map(n => [S.functions[n][0], n])), words = new Map(), places = new Map(), answers = new Map(), people = new Map(), arrows = [];
    let next = 0x5000;
    const u32 = (a, v) => v === undefined ? words.get(a) || 0 : void words.set(a, v >>> 0);
    const npcObject = c => { const ptr = 0x1000 + c.id; people.set(ptr, c); return ptr; };
    const union = { version: 6, isPatched: a => at.has(a), alloc: n => { const a = next; next += (n + 15) & ~15; return a; }, free() { }, u32, u16: () => 0, i32: a => u32(a) | 0, str: () => "", ints: () => [], define: (a, how, fn) => answers.set(a, fn),
        call(a, ptr, d) {
            return work({ name: at.get(a), ary: Array.from({ length: 8 }, (_, i) => u32(d + D.aryDamage + i * 4) | 0), weapon: u32(d + D.pItemWeapon), kinds: u32(d + D.enuModeDamage), set: (i, v) => u32(d + D.aryDamage + i * 4, v),
                original: () => answers.get(a)(ptr, d) }) | 0;
        } };
    const objects = { npcObject, paint: npcObject, repaint() { }, collectOf() { }, inFrame: () => [], character: p => people.get(p), hasHero: () => true, player: () => null, fall() { }, falling: () => null,
        weaponOf: () => 0x7777, munitionOf: (name, damage, crossbow) => { arrows.push([name, damage[POINT], crossbow]); return 0x8888; } };
    const hooks = createHooks({ union, gothic, objects, views: { hasWindow: () => false }, makeText() { }, setText() { }, textOf: () => "", answers: new Map(), watch: () => true,
        wrap: (name, fn) => { places.set(name, fn); return true; }, guarded: (place, value, fn) => fn(), log() { } });
    hooks.define(); hooks.refresh();
    const hero = { id: 1, serial: 1, valid: true, isPlayer: true, name: "H", health: 100, strength: 100, dexterity: 40, weaponState: 4, x: 0, y: 0, z: 0 }, wolf = { id: 2, serial: 2, valid: true, name: "Wolf", health: 80, x: 0, y: 0, z: 0 };
    /// `more`: the arrow and the attribute, nothing in an older APK. Gives what the damage of the game gets at the end
    const shoot = (damage, more, state = 4) => {
        hero.weaponState = state;
        let given = null;
        const list = n => Array.isArray(n[0]) ? n[0] : n;
        places.get(WHOLE)(wolf, [hero, 0, 0, 0, 0, 0, 0, damage, 0, 0, 0, 64, ...more], (...n) => {
            places.get(PART)(wolf, list(n), (...m) => { given = list(m)[1 + POINT]; return 1; });
            return 1;
        });
        return given;
    };
    return { shoot, arrows };
}

test("a shot comes to the plugin as in the original: an empty list and the arrow with the damage of the bow; the game keeps its numbers", () => {
    const seen = [], g = hits(h => { seen.push([h.name, h.ary[POINT], h.weapon, h.kinds]); return h.original(); });
    assert.equal(g.shoot(100, ["ITRW_ARROW", 40]), 100);
    assert.deepEqual(seen, [[WHOLE, 0, 0x8888, 64], [PART, 0, 0x8888, 64]]);
    assert.deepEqual(g.arrows, [["ITRW_ARROW", 60, false], ["ITRW_ARROW", 60, false]]);
    g.arrows.length = 0;
    g.shoot(100, ["ITRW_BOLT", 40], 5);
    assert.deepEqual(g.arrows[0], ["ITRW_BOLT", 60, true]);
});

test("what a hook of the whole hit adds is in the list of its part once, and in the damage of the game", () => {
    const seen = [], g = hits(h => { if (h.name === WHOLE) h.set(POINT, 15); else seen.push(h.ary[POINT]); return h.original(); });
    assert.equal(g.shoot(100, ["ITRW_ARROW", 40]), 115);
    assert.deepEqual(seen, [15]);
    assert.deepEqual(g.arrows.map(a => a[1]), [60, 60], "the bow stays the same");
});

test("an older APK tells no arrow, a blow has none: as before", () => {
    for (const [more, state, weapon] of [[[], 4, 0], [["", 0], 2, 0x7777]]) {
        const seen = [], g = hits(h => { seen.push([h.ary[POINT], h.weapon]); return h.original(); });
        assert.equal(g.shoot(100, more, state), 100);
        assert.deepEqual(seen, [[100, weapon], [100, weapon]]);
        assert.deepEqual(g.arrows, []);
    }
});

/// the objects with scripts that tell weight, damage, the type and a text. Every reading takes 100 ms
function bags(run) {
    const words = new Map(), texts = new Map(), known = new Set(), read = [], now = Date.now, I = tables.G2.fields.oCItem;
    let next = 0x20000000, clock = 0, bad = false;
    Date.now = () => clock;
    const u32 = (a, v) => v === undefined ? words.get(a) || 0 : void words.set(a, v >>> 0);
    const union = { version: 5, u32, i32: a => u32(a) | 0, ints: () => [], f32() { }, alloc(n) { const a = next; next += (n + 15) & ~15; return a; }, free() { }, str: () => "", allow() { }, define() { } };
    const field = (at, number, text = null) => ({ at: at - I.idx, text, number });
    const itemData = { has: i => known.has(i), of(i) { read.push(i); if (bad) return null; if (!known.has(i)) { known.add(i); clock += 100; }
        return { instance: `ITEM${i}`, fields: [field(I.weight, 7), field(I.value, 1), field(I.damageTypes, 4), field(I.damageTotal, 60), field(I.damage + 8, 60), field(I.flags, 99), field(I.text, 0, "Obrażenia")] }; } };
    try {
        const objects = createObjects({ itemData, setText: (p, t) => texts.set(p, t), makeText: (p, t) => texts.set(p, t), textOf: p => texts.get(p) || "", union, gothic: "G2", game: {},
            engine: { npc: { size: 0x9B0, aiVarCount: 100 }, view: { functions: {} } }, symbol: n => n === "ITRW_ARROW" ? { index: 601 } : null, weaponMode: () => 0, log() { }, sound: null, nameOf: i => `Item${i}` });
        const thing = (id, more) => ({ instance: `ITEM${id}`, instanceId: id, count: 1, category: 2, flags: 0x4000, value: 500, name: `Item ${id}`, ...more });
        run({ objects, u32, texts, thing, I, read, fail: () => { bad = true; } });
    } finally { Date.now = now; }
}

test("a weapon that is worn has its weight and its damage at once, and keeps what the game has told", () => bags(({ objects, u32, texts, thing, I }) => {
    const ptr = objects.itemObject(thing(1, { equipped: true }), "hero");
    assert.deepEqual([I.weight, I.damageTypes, I.damageTotal, I.damage + 8, I.value].map(a => u32(ptr + a)), [7, 4, 60, 60, 500]);
    assert.equal(u32(ptr + I.flags), 0x4002 | 1 << 30);
    assert.equal(texts.get(ptr + I.text), "Obrażenia");
    assert.equal(texts.get(ptr + I.name), "Item 1");
    // a plugin has made it better: it is not written again
    u32(ptr + I.damageTotal, 80);
    objects.itemObject(thing(1, { equipped: true }), "hero");
    objects.countFrame(16);
    assert.equal(u32(ptr + I.damageTotal), 80);
}));

test("the rest of the bag is read one after the other, a chest only when its things are known", () => bags(({ objects, u32, thing, I, read }) => {
    const all = [1, 2, 3].map(i => objects.itemObject(thing(i), "hero")), weights = () => all.map(p => u32(p + I.weight));
    assert.deepEqual(weights(), [0, 0, 0]);
    objects.countFrame(16);
    assert.deepEqual(weights(), [7, 0, 0]);
    objects.countFrame(16); objects.countFrame(16);
    assert.deepEqual(weights(), [7, 7, 7]);
    const [known, unknown] = [1, 9].map(i => objects.itemObject(thing(i), "chest"));
    objects.countFrame(16);
    assert.deepEqual([known, unknown].map(p => u32(p + I.weight)), [7, 0]);
    assert.ok(!read.includes(9));
}));

test("an item that the scripts do not tell is not asked for ever", () => bags(({ objects, thing, read, fail }) => {
    fail();
    for (let i = 0; i < 10; ++i) { objects.itemObject(thing(1, { equipped: true }), "hero"); objects.countFrame(16); }
    assert.equal(read.length, 3);
}));

test("the arrow of a shot has the damage of the bow, and tells a bow from a crossbow", () => bags(({ objects, u32, I }) => {
    const damage = [0, 0, 0, 0, 0, 0, 45, 0], ptr = objects.munitionOf("ITRW_ARROW", damage, false, { id: 1, isPlayer: true });
    assert.deepEqual([I.damageTypes, I.damageTotal, I.damage + 8, I.damage + 24].map(a => u32(ptr + a)), [64, 45, 0, 45]);
    assert.equal(u32(ptr + I.flags) & (BOW | CROSSBOW), BOW);
    assert.equal(objects.munitionOf("ITRW_ARROW", [0, 0, 0, 10, 0, 0, 0, 0], false), ptr);
    assert.deepEqual([I.damageTypes, I.damageTotal, I.damage + 24].map(a => u32(ptr + a)), [8, 10, 0]);
    assert.equal(objects.munitionOf("NOTHING", damage, true), 0);
}));
