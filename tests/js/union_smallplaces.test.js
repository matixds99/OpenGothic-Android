// The small places of 0.9.69 (mods/union/lib/hooks.js): a character that a hook holds (the web of a spider) neither turns nor walks, the hero has
// the dead body in his focus while he takes something from it, a transformation that ends is one for the hooks
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createHooks } = require("../../mods/union/lib/hooks.js");
const SITES = require("../../mods/union/lib/sites.js");
const TURN = "oCAniCtrl_Human::TurnDegrees", TRACE = "oCNpc::EV_RobustTrace", FOLLOW = "oCNpc::RbtGotoFollowPosition", TAKE = "oCNpc::PutInInv", END = "oCSpell::EndTimedEffect", STATE = "oCItem::GetStateEffectFunc";

function game(gothic, work) {
    const S = SITES[gothic], names = [TURN, TRACE, FOLLOW, TAKE, END, STATE], at = new Map(names.map(n => [S.functions[n][0], n])), words = new Map(), places = new Map(), answers = new Map(), people = new Map();
    let next = 0x5000, focus = null, calls = 0;
    const u32 = (a, v) => v === undefined ? words.get(a) || 0 : void words.set(a, v >>> 0);
    const npcObject = c => { const ptr = 0x1000 + c.id * 16; people.set(ptr, c); return ptr; };
    const union = { version: 6, isPatched: a => at.has(a), alloc: n => { const a = next; next += (n + 15) & ~15; return a; }, free() { }, u32, u16: () => 0, i32: a => u32(a) | 0, str: () => "", ints: () => [],
        define: (a, how, fn) => answers.set(a, fn),
        call(a, ptr, ...args) { ++calls; return work({ name: at.get(a), ptr, args, S, u32, focus, original: () => answers.get(a)(ptr, ...args) }) | 0; } };
    const objects = { npcObject, paint: npcObject, repaint() { }, collectOf() { }, inFrame: () => [], character: p => people.get(p), hasHero: () => true, player: () => null, itemObject: () => 0x4000, usesFunction: (item, state, index) => u32(item + 0x1F0 + state * 4, index),
        animated: (list, fn) => { assert.ok(list.every(p => people.has(p)), "only characters have animations"); return fn(); }, ctrlOf: p => p + 8,
        inFocus: (c, fn) => { const before = focus; focus = c; try { return fn(); } finally { focus = before; } } };
    const hooks = createHooks({ union, gothic, objects, views: { hasWindow: () => false }, makeText() { }, setText() { }, textOf: () => "", answers: new Map(), watch: () => true,
        wrap: (name, fn) => { places.set(name, fn); return true; }, guarded: (place, value, fn) => fn(), log() { } });
    hooks.define(); hooks.refresh();
    const who = (id, more) => ({ id, serial: id, valid: true, name: `N${id}`, instance: `N${id}`, health: 100, x: 0, y: 0, z: 0, rotation: 0, weaponState: 0, ...more });
    for (const [name, fn] of places) places.set(name, (...a) => { hooks.nextFrame(); return fn(...a); });     // each call in a frame of its own: a busy computer has time for all of them
    return { hero: who(1, { isPlayer: true }), man: who(2), places, calls: () => calls };
}

for (const gothic of ["G2", "G1"]) {
    test(`a hook that does not call the original holds the character, ${gothic}`, () => {
        for (const held of [true, false]) {
            const g = game(gothic, ({ original }) => held ? 1 : original());
            for (const [name, args] of [[TURN, [5.5, 0]], [TRACE, []], [FOLLOW, []]]) assert.equal(g.places.get(name)(g.man, args, () => 1), held ? 0 : 1, name);
        }
    });

    test(`the hooks are asked once in half a second, whatever the angle is, ${gothic}`, () => {
        const g = game(gothic, ({ original }) => original());
        for (let i = 0; i < 20; ++i) assert.equal(g.places.get(TURN)(g.man, [i * 1.5, 0], () => 1), 1);
        assert.equal(g.calls(), 1);
    });

    test(`the body is in the focus of the hero while the hooks of the taken item run, ${gothic}`, () => {
        const seen = [], fur = { instance: "ITAT_WOLFFUR", count: 1 };
        const g = game(gothic, ({ args, focus, original }) => { seen.push([args[0], focus]); return original(); });
        g.places.get(TAKE)(g.hero, [fur, g.man], () => 1);
        assert.deepEqual(seen, [[0x4000, g.man]]);
    });

    test(`the end of a transformation: the hooks see its spell and the hero behind it, the game always ends it, ${gothic}`, () => {
        let ran = 0, seen = null;
        const g = game(gothic, ({ ptr, S, u32 }) => { const L = S.objects.oCSpell; seen = [u32(ptr + L.spellID), u32(ptr + L.saveNpc), u32(ptr + L.spellTargetNpc)]; return 0; });
        g.places.get(END)(g.hero, [-1, g.hero, 1, 0], () => { ++ran; return 0; });
        assert.deepEqual(seen, [47, 0x1010, 0x1010]);
        assert.equal(ran, 1);
    });

    test(`a hook sees the item that is used and may name another function of it, ${gothic}`, () => {
        const seen = [], book = { instance: "ITWR_BOOK", count: 1 };
        let other = 0;
        const g = game(gothic, ({ ptr, args, original }) => { seen.push([ptr, args[0]]); return other || original(); });
        assert.equal(g.places.get(STATE)(g.hero, [book, 0], () => 77), 77);
        other = 55;
        assert.equal(g.places.get(STATE)(g.hero, [book, 0], () => 77), 55);
        assert.deepEqual(seen, [[0x4000, 0], [0x4000, 0]]);
        // New Balance reads the function in the item, -1 without one: no letter opened
        const own = game(gothic, ({ ptr, args, u32 }) => u32(ptr + 0x1F0 + args[0] * 4) || -1);
        assert.equal(own.places.get(STATE)(own.hero, [book, 0], () => 77), 77);
        assert.equal(own.places.get(STATE)(own.hero, [book, 0], () => 0), -1, "a thing without a function");
    });
}
