// The life of the characters (mods/union/lib/life.js, 0.9.71): how often the loop of a state runs, a hit that stops nobody, the danger for the
// music, the dead bodies that stay
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createHooks } = require("../../mods/union/lib/hooks.js");
const { createSymbols } = require("../../mods/union/lib/symbols.js");
const SITES = require("../../mods/union/lib/sites.js");
const LOOP = "oCNpc_States::DoAIState", STOP = "oCNpc::Interrupt", DANGER = "oCAIHuman::GetEnemyThreat", BODY = "oCSpawnManager::CheckInsertNpc", WHERE = "oCSpawnManager::UseDeadNpcRoutinePos", FIGHT = "oCNpc::Fighting", EVENT = "zCModel::DoAniEvents";
const CALL_FUNC = 0x7777, FN = 101, STATES = 0x400, PHASE = 0x30;

function game(gothic, work) {
    const S = SITES[gothic], names = [LOOP, STOP, DANGER, BODY, WHERE, FIGHT, EVENT].filter(n => S.functions[n]), at = new Map(names.map(n => [S.functions[n][0], n])), words = new Map(), places = new Map(), defined = new Map();
    let next = 0x50000, frame = 16, plays = 0;
    const u32 = (a, v) => v === undefined ? words.get(a) || 0 : void words.set(a, v >>> 0);
    const people = new Map(), npcObject = c => { const ptr = 0x10000 + c.id * 0x1000; people.set(ptr, c); return ptr; };
    // a call that is patched in the program instead of the begin of the function
    const calls = Object.values(S.calls || {});
    const union = { version: 6, isPatched: a => at.has(a), alloc: n => { const a = next; next += (n + 15) & ~15; return a; }, free() { }, u32, u16: () => 0, i32: a => u32(a) | 0, str: () => "", ints: () => [],
        define: (a, how, fn) => defined.set(a, fn),
        call(a, ptr, ...args) {
            const engine = (name, ...x) => S.functions[name] ? defined.get(S.functions[name][0])(...x) | 0 : 0;
            return work({ play: () => { ++plays; }, text: p => texts.get(p), at: S.objects.zCModel, name: at.get(a), ptr, args, u32, engine, frame, script: i => u32(defined.get(CALL_FUNC)(0, i)), original: () => defined.get(a)(ptr, ...args) }) | 0;
        } };
    assert.ok(calls.every(a => !at.has(a)));
    const objects = { npcObject, paint: npcObject, repaint() { }, collectOf() { }, collectAll() { }, again() { }, inFrame: () => [], character: p => people.get(p), hasHero: () => true, player: () => null, itemObject: () => 0x4000,
        statesOf: p => p + STATES, humanOf: p => p + 0x800, frameOf: (ms, fn) => { const b = frame; frame = ms; try { return fn(); } finally { frame = b; } }, engineObject: () => 0x9000,
        posted: () => plays, lastFrame: () => 16, modelOf: p => p + 0x600 };
    const texts = new Map(), makeText = (p, t) => texts.set(p, t);
    const symbols = createSymbols({ union, objects, makeText, setText: makeText, textOf: p => texts.get(p) || "", answer() { }, parserPtr: 1, callFunc: CALL_FUNC,
        scripts: { symbol: () => null, call: () => assert.fail("the game calls the function of the state itself") } });
    symbols.define();
    const hooks = createHooks({ symbols, union, gothic, objects, views: { hasWindow: () => false }, makeText, setText: makeText, textOf: p => texts.get(p) || "", answers: new Map(), watch: () => true,
        wrap: (name, fn) => { places.set(name, fn); return true; }, guarded: (place, value, fn) => fn(), log() { } });
    hooks.define(); hooks.refresh();
    const who = (id, more) => ({ id, serial: id, valid: true, name: `N${id}`, instance: `N${id}`, health: 100, x: 0, y: 0, z: 0, rotation: 0, weaponState: 0, ...more });
    /// what the game gets and how many times it has worked
    const ask = (name, self, args, gives = 1) => { let ran = 0; hooks.nextFrame(); const r = places.get(name)(self, args, () => { ++ran; return gives; }); return { r: r === undefined ? gives : r, ran: r === undefined ? 1 : ran }; };
    return { ask, texts, hero: who(1, { isPlayer: true }), man: who(2) };
}

for (const gothic of ["G2", "G1"]) {
    test(`a loop that a hook calls every 900 ms runs so often, with the time that has passed, ${gothic}`, () => {
        // as the hook of New Balance: the second call after the interval begins to count again
        let timer = 0;
        const g = game(gothic, ({ frame, script }) => { const first = timer === 0; timer += frame; if (timer >= 900) { timer = 0; script(FN); } else if (first) script(FN); return 1; });
        const at = [];
        for (let t = 0; t < 10000; t += 100) if (g.ask(LOOP, g.man, [0, 1000 + t, FN], 0).ran) at.push(t);
        assert.ok(at.length >= 14 && at.length <= 24, `${at.length} times: ${at}`);
        assert.ok(at.every((t, i) => i < 2 || t - at[i - 2] >= 900), `${at}`);
    });

    test(`a loop that a hook lets run always is asked seldom and never waits, ${gothic}`, () => {
        let asked = 0;
        const g = game(gothic, ({ script }) => { ++asked; return script(FN); });
        for (let t = 0; t < 10000; t += 100) assert.equal(g.ask(LOOP, g.man, [0, 1000 + t, FN], 0).ran, 1);
        assert.ok(asked < 25, `${asked} times`);
    });

    test(`the end of a loop goes to the game, from the loop and from a hook that ends the state itself, ${gothic}`, () => {
        assert.deepEqual(game(gothic, ({ script }) => { script(FN); return 1; }).ask(LOOP, { id: 2, valid: true, x: 0 }, [0, 1000, FN], 1), { r: 1, ran: 1 });
        assert.deepEqual(game(gothic, ({ ptr, u32 }) => { u32(ptr + PHASE, 1); return 1; }).ask(LOOP, { id: 2, valid: true, x: 0 }, [0, 1000, FN], 0), { r: 1, ran: 0 });
    });

    test(`the hooks see the begin of a state, and the game begins it, ${gothic}`, () => {
        let phase = null;
        const g = game(gothic, ({ ptr, u32, script }) => { phase = u32(ptr + PHASE) | 0; script(FN); return 1; });
        assert.deepEqual(g.ask(LOOP, g.man, [-1, 1000, FN], 0), { r: 0, ran: 1 });
        assert.equal(phase, -1);
        // the states of the hero are the ones of the game
        phase = null;
        assert.equal(g.ask(LOOP, g.hero, [0, 1000, FN], 0).ran, 1);
        assert.equal(phase, null);
    });

    test(`a hit stops the character only when a hook does the work of the original, ${gothic}`, () => {
        const does = game(gothic, ({ ptr, engine }) => { engine("oCNpc::RbtReset", ptr); engine("oCNpc::RbtReset", ptr); return 0; });
        assert.equal(does.ask(STOP, does.man, [0, 0]).ran, 1);
        const calls = game(gothic, ({ original }) => original());
        assert.equal(calls.ask(STOP, calls.man, [0, 0]).ran, 1);
        const leaves = game(gothic, () => 0);
        assert.equal(leaves.ask(STOP, leaves.man, [0, 0]).ran, 0);
    });

    test(`the danger for the music comes from the hook, with the room of the hero, ${gothic}`, () => {
        let room = null;
        const g = game(gothic, ({ engine }) => { room = engine("zCVob::GetSectorNameVobIsIn", 0); assert.equal(engine("oCNpc::IsConditionValid", 0), 1); return room === 0 ? 0 : 1; });
        assert.equal(g.ask(DANGER, g.hero, [2, ""], 2).r, 0);
        assert.equal(g.ask(DANGER, g.hero, [0, "WALD_01"], 0).r, 1);
        assert.equal(g.texts.get(room), "WALD_01");
        assert.equal(game(gothic, () => 77).ask(DANGER, g.hero, [2, ""], 2).r, 2);
    });

}

test("a dead body goes away when the hook takes it out of the world, else it stays", () => {
    // Gothic 2: the call of the function is patched there, not its begin, so the address of the hook is read from the call
    const patched = SITES.G2.calls[BODY];
    assert.equal(typeof patched, "number");
    for (const gothic of ["G1"]) {
        const S = SITES[gothic].functions, remove = game(gothic, ({ ptr, u32, engine }) => { const body = u32(u32(u32(ptr))); assert.equal(u32(ptr + 8), 1); engine("oCSpawnManager::DeleteNpc", ptr, body); return 0; });
        assert.ok(S[BODY]);
        assert.deepEqual(remove.ask(BODY, remove.man, []), { r: 1, ran: 1 });
        const keep = game(gothic, () => 0);
        assert.deepEqual(keep.ask(BODY, keep.man, []), { r: 0, ran: 0 });
    }
});

test("where a body lies: the answer of the hook", () => {
    const stays = game("G2", () => 0), goes = game("G2", ({ original }) => original());
    assert.equal(stays.ask(WHERE, stays.man, []).r, 0);
    assert.equal(goes.ask(WHERE, goes.man, []).r, 1);
});

for (const gothic of ["G2", "G1"]) {
    test(`a fighter for whom a hook does nothing is asked seldom, one who throws something waits, ${gothic}`, t => {
        if (SITES[gothic].functions[FIGHT] === undefined) return t.skip("not in this game");
        t.mock.timers.enable({ apis: ["Date"], now: 100000 });
        let asked = 0; const times = [];
        const g = game(gothic, ({ frame, play }) => { ++asked; times.push(frame); if (asked === 5) play(); return 0; }), got = [];
        for (let i = 0; i < 300; ++i) { t.mock.timers.tick(16); got.push(g.ask(FIGHT, g.man, [g.hero], 1).r); }
        assert.ok(asked >= 8 && asked <= 11, `${asked} times in 4.8 s`);
        assert.equal(got.filter(r => r === 0).length, 1);
        assert.ok(times.slice(1).every(v => v >= 500 && v < 600), `the time that has passed: ${times}`);
    });

    test(`an event of an animation with the name of a plugin, ${gothic}`, () => {
        const seen = [], g = game(gothic, ({ ptr, args, u32, text, at }) => {
            const list = u32(ptr + at.occuredAniEvents), event = u32(list);
            seen.push([text(event + 8), u32(ptr + at.occuredAniEvents + 8), text(u32(args[0]) + 0x24), u32(event), u32(ptr + at.homeVob) !== 0]);
            return 1;
        });
        const troll = { ...g.man, animation: () => [["T_STONETHROW", 0.5]] };
        for (const tag of ["TRO_STONETAKE", "TRO_STONETHROW"]) g.ask(EVENT, troll, [tag], 1);
        assert.deepEqual(seen, [["TRO_STONETAKE", 1, "T_STONETHROW", 0, true], ["TRO_STONETHROW", 1, "T_STONETHROW", 0, true]]);
    });
}
