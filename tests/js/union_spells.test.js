// The spells of the characters (mods/union/lib/spells.js, 0.9.72). The hooks of New Balance do the whole work of oCSpell::Invest and Cast with
// the smaller functions of the engine and leave the answer in the oCSpell: without its effect nobody could cast a spell
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createHooks } = require("../../mods/union/lib/hooks.js");
const SITES = require("../../mods/union/lib/sites.js");
const INVEST = "oCSpell::Invest", CAST = "oCSpell::Cast", STEP = 20;

function game(gothic, work, shots = { known: () => false, spellEffect: () => 0x8000 }) {
    const S = SITES[gothic], F = S.objects.oCSpell, at = new Map([INVEST, CAST].map(n => [S.functions[n][0], n])), words = new Map(), places = new Map(), defined = new Map(), texts = new Map(), people = new Map();
    let next = 0x50000;
    const u32 = (a, v) => v === undefined ? words.get(a) || 0 : void words.set(a, v >>> 0), npcObject = c => { const p = 0x10000 + c.id * 0x1000; people.set(p, c); return p; };
    const calls = Object.values(S.calls || {});
    const union = { version: 6, isPatched: a => at.has(a) && !calls.includes(a), alloc: n => { const a = next; next += (n + 15) & ~15; return a; }, free() { }, u32, u16: () => 0, u8: () => 0, i32: a => u32(a) | 0, str: () => "", ints: () => [], f32: () => 0,
        define: (a, how, fn) => defined.set(a, fn),
        call(a, ptr, ...args) {
            const engine = (name, ...x) => defined.get(S.functions[name][0])(...x) | 0;
            return work({ name: at.get(a), spell: ptr, get: f => u32(ptr + F[f]) | 0, set: (f, v) => u32(ptr + F[f], v), engine, original: () => defined.get(a)(ptr, ...args) }) | 0;
        } };
    const objects = { npcObject, paint: npcObject, repaint() { }, collectOf() { }, collectAll() { }, again() { }, inFrame: () => [], character: p => people.get(p), hasHero: () => true, player: () => null, statesOf: () => 0, humanOf: () => 0, frameOf: (ms, fn) => fn(), engineObject: () => 0x9000 };
    const hooks = createHooks({ union, gothic, objects, shots, views: { hasWindow: () => false }, makeText: (p, t) => texts.set(p, t), textOf: p => texts.get(p) || "", answers: new Map(), watch: () => true,
        wrap: (name, fn) => { places.set(name, fn); return true; }, guarded: (place, value, fn) => fn(), log() { } });
    hooks.define(); hooks.refresh();
    const who = (id, more) => ({ id, serial: id, valid: true, name: `N${id}`, instance: `N${id}`, health: 100, mana: 100, x: 0, y: 0, z: 0, rotation: 0, weaponState: 7, ...more });
    const ask = (name, self, args, gives) => { let ran = 0, got; hooks.nextFrame(); const r = places.get(name)(self, args, a => { ++ran; got = a; return gives; }); return { r: r === undefined ? gives : r, ran, mana: got && got[3] }; };
    return { ask, mage: who(2), hero: who(1, { isPlayer: true }) };
}
/// oCSpell::Invest as a plugin does it: without the effect it gives up, the answer is the status
const invest = ({ spell, get, set, engine }) => {
    if (get("effect") === 0) return 0;
    if (get("spellStatus") === 3) return 0;
    set("manaInvested", get("manaInvested") + STEP);
    engine("oCSpell::CallScriptInvestedMana", spell);
    if (get("spellStatus") === 4) set("spellStatus", 1);
    return 1;
};

for (const gothic of ["G2", "G1"]) {
    test(`the answer of the scripts goes to the game: ready, more, the next level, stop, ${gothic}`, () => {
        const g = game(gothic, invest);
        for (const c of [g.mage, g.hero]) for (const code of [2, 1, 4, 8, 3, 0]) assert.deepEqual(g.ask(INVEST, c, [62, g.hero, 1, 0], code), { r: code, ran: 1, mana: STEP }, `${code}`);
    });

    test(`the mana of a plugin goes on from step to step, and begins again with another spell, ${gothic}`, () => {
        const g = game(gothic, invest), at = (spell, n) => g.ask(INVEST, g.mage, [spell, g.hero, 1, n], 1).mana;
        // the game takes the sum of the plugin and counts one more before it asks again
        assert.deepEqual([at(34, 0), at(34, 21), at(34, 41), at(34, 0), at(62, 0)], [20, 40, 60, 20, 20]);
    });

    test(`no mana: the spell flies with what it has got, or it stops, and the scripts are not asked, ${gothic}`, () => {
        const flies = game(gothic, ({ spell, engine }) => { engine("oCSpell::SetReleaseStatus", spell); return 1; }), stops = game(gothic, () => 0);
        assert.deepEqual([flies, stops].map(g => { const a = g.ask(INVEST, g.mage, [34, g.hero, 1, 3], 1); return [a.r, a.ran]; }), [[2, 0], [3, 0]]);
    });

    test(`the cast is done once by the game, when the hook has come to it, ${gothic}`, () => {
        const cast = ({ get, spell, engine }) => { if (get("effect") === 0) return 0; engine("oCSpell::CastSpecificSpell", spell); return 1; };
        const g = game(gothic, cast), never = game(gothic, () => 0);
        assert.deepEqual([g.ask(CAST, g.mage, [62, g.hero, 1, 1], 1), never.ask(CAST, never.mage, [62, null, 1, 1], 1)].map(a => [a.r, a.ran]), [[1, 1], [0, 0]]);
    });

    test(`a spell that is cast at once has its first step of mana: the plugin shoots it, ${gothic}`, () => {
        const seen = [], g = game(gothic, ({ get, spell, engine }) => { seen.push(get("manaInvested")); if (get("manaInvested") <= 0) return 1; engine("oCSpell::CastSpecificSpell", spell); return 1; });
        assert.equal(g.ask(CAST, g.mage, [62, g.hero, 1, 0], 1).ran, 1);
        g.ask(CAST, g.mage, [38, g.hero, 1, 25], 1);
        assert.deepEqual(seen, [1, 25]);
    });
}
