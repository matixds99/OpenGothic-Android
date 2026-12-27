// The frame of a blow of the hero that hits (oCAniCtrl_Human::HitCombo, mods/union/lib/hitframe.js, hooks.js): the hook of a plugin sees an
// animation that hits now, hits the others around the hero, and the game does the hit of its target itself
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createHitFrame } = require("../../mods/union/lib/hitframe.js");
const { createHooks } = require("../../mods/union/lib/hooks.js");
const SITES = require("../../mods/union/lib/sites.js");

const L = SITES.G2.objects.oCAniCtrl_Human, CTRL = 0x9000, TRAFO = 0x3C;
function memory() {
    const words = new Map(), bits = new DataView(new ArrayBuffer(4));
    const u32 = (a, v) => v === undefined ? words.get(a) || 0 : void words.set(a, v >>> 0);
    return { words, u32, f32(a, v) { if (v === undefined) { bits.setUint32(0, u32(a)); return bits.getFloat32(0); } bits.setFloat32(0, v); u32(a, bits.getUint32(0)); } };
}
function field(animation = "S_1HATTACK") {
    const m = memory(), health = new Map(), collected = [], log = [], ptrOf = c => 0x1000 * c.id;
    const objects = { trafo: TRAFO, repaint: ptrOf, humanOf: () => CTRL, listAround: () => [0x2000, 0x3000], animated: (p, fn) => fn(), playing: () => [{ name: animation, id: 77, frame: 5 }],
        healthOf: p => health.get(p) ?? 100, collectOf: p => collected.push(p) };
    return { m, health, collected, log, frame: createHitFrame({ union: m, objects, layout: L, log: t => log.push(t) }) };
}
const HERO = { id: 1, isPlayer: true, valid: true, weaponState: 2 }, WOLF = { id: 2, isPlayer: false, valid: true };

test("the hook sees a blow that hits now, the target of the game is away for it, and everything is as before afterwards", () => {
    const { m, health, collected, log, frame } = field();
    m.u32(CTRL + L.hitAniID, 5); m.u32(CTRL + L.comboNr, 3); m.u32(CTRL + L.comboNr - 4, 0xF1);
    m.f32(0x2000 + TRAFO + 0xC, 120); m.f32(0x2000 + TRAFO + 0x1C, 7);
    const before = new Map(m.words);
    let seen = null;
    assert.equal(frame.run(HERO, WOLF, (ctrl, end) => {
        seen = { ctrl, end, bits: m.u32(ctrl + L.comboNr - 4), nr: m.u32(ctrl + L.comboNr), ani: m.u32(ctrl + L.hitAniID), target: m.u32(ctrl + L.hitTarget), hit: m.u32(ctrl + L.comboInfo + 4), x: m.f32(0x2000 + TRAFO + 0xC) };
        health.set(0x3000, 60);
    }), true);
    assert.deepEqual({ ...seen, x: seen.x > 900000 }, { ctrl: CTRL, end: 0, bits: 0xF4, nr: 0, ani: 77, target: 0x2000, hit: 0, x: true });
    for (const [a, v] of m.words) assert.equal(v, before.get(a) || 0, a.toString(16));
    assert.deepEqual(collected, [0x1000, 0x2000, 0x2000, 0x3000]);
    assert.match(log[0], /2 around him, 1 hurt/);
});

test("a hook that stops leaves nothing behind; without a blow in the model it is not asked", () => {
    const { m, frame } = field();
    m.f32(0x2000 + TRAFO + 0xC, 120);
    assert.throws(() => frame.run(HERO, WOLF, () => { throw new Error("stop"); }), /stop/);
    assert.equal(m.f32(0x2000 + TRAFO + 0xC), 120);
    assert.equal(m.u32(CTRL + L.hitAniID), 0);
    assert.equal(field("S_1HRUN").frame.run(HERO, WOLF, () => assert.fail()), false);
});

test("only a blow of the hero with a weapon of the hand asks the hook, and the game goes on with its own hit", () => {
    const [address] = SITES.G2.functions["oCAniCtrl_Human::HitCombo"], m = memory(), firsts = new Map(), asked = [];
    let next = 0x100000;
    const ptrOf = c => 0x1000 * c.id;
    const union = { version: 6, ...m, isPatched: a => a === address, alloc: () => (next += 0x200), free() { }, u16: () => 0, i32: a => m.u32(a) | 0, str: () => "", ints: () => [], define() { }, call: (a, ...args) => { asked.push([a, ...args]); return 0; } };
    const objects = { trafo: TRAFO, npcObject: ptrOf, paint: ptrOf, repaint: ptrOf, humanOf: () => CTRL, listAround: () => [], animated: (p, fn) => fn(), playing: () => [{ name: "T_1HATTACKL", id: 9, frame: 1 }], healthOf: () => 1, collectOf() { }, inFrame: () => [], character: () => undefined, hasHero: () => true, player: () => null };
    const hooks = createHooks({ union, gothic: "G2", objects, views: { hasWindow: () => false }, makeText() { }, setText() { }, textOf: () => "", answers: new Map(), watch: () => true, wrap: () => true,
        first: (name, fn) => { firsts.set(name, fn); return true; }, guarded: (place, value, fn) => fn(), log() { } });
    hooks.define(); hooks.refresh();
    const place = firsts.get("oCNpc::IsInFightFocus");
    assert.equal(typeof place, "function");
    assert.equal(place(HERO, [WOLF]), undefined);
    assert.deepEqual(asked, [[address, CTRL, 0]]);
    for (const c of [{ ...HERO, weaponState: 1 }, { ...HERO, weaponState: 4 }, { ...HERO, isPlayer: false }]) assert.equal(place(c, [WOLF]), undefined);
    assert.equal(asked.length, 1);
    hooks.stop?.();
});
