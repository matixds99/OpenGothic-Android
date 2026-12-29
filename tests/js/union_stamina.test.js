// The stamina of a plugin: the numbers of the animations of the fight and of the sprint, a blow of the hero that costs or is refused, the
// speed of the animations, and the bar that the scripts show
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createObjects } = require("../../mods/union/lib/objects.js");
const { createHooks } = require("../../mods/union/lib/hooks.js");
const { createStatusBars } = require("../../mods/union/lib/statusbars.js");
const { createExternals } = require("../../mods/union/lib/externals.js");
const tables = require("../../mods/union/lib/tables.js");
const engines = require("../../mods/union/lib/engines.js");
const SITES = require("../../mods/union/lib/sites.js");

/// both parts together: a memory, the objects of the engine and the hooks. `hook(self, message)` is the function of the plugin
function world(gothic, { hooked = [], hook = () => 0, mode = 3 } = {}) {
    const N = tables[gothic].fields.oCNpc, words = new Map(), texts = new Map(), at = new Map(), log = [], places = new Map(), answers = new Map();
    let next = 0x20000000;
    const u32 = (a, v) => v === undefined ? words.get(a) || 0 : void words.set(a, v >>> 0), i32 = a => u32(a) | 0;
    const f = new DataView(new ArrayBuffer(4)), f32 = (a, v) => { if (v === undefined) { f.setUint32(0, u32(a)); return f.getFloat32(0); } f.setFloat32(0, v); u32(a, f.getUint32(0)); };
    const addresses = new Map(hooked.map(n => [SITES[gothic].functions[n][0], n]));
    const union = { version: 6, u32, i32, f32, u16: () => 0, str: () => "", ints: (a, n) => Array.from({ length: n }, (_, i) => i32(a + i * 4)), alloc(n) { const a = next; next += (n + 15) & ~15; return a; }, free() { }, allow() { },
        define: (a, how, fn) => at.set(a, fn), isPatched: a => addresses.has(a), call: (a, ...args) => addresses.has(a) ? hook(...args, addresses.get(a)) : 0 };
    const state = { mode };
    const objects = createObjects({ union, gothic, engine: engines[gothic], game: {}, makeText: (p, t) => texts.set(p, t), textOf: p => texts.get(p) || "", setText: (p, t) => texts.set(p, t),
        symbol: () => null, weaponMode: () => state.mode, log: t => log.push(t), sound() { }, nameOf: () => "", script: () => undefined, particles: () => 1 });
    objects.define();
    const hooks = createHooks({ union, gothic, objects, views: { hasWindow: () => false }, makeText: (p, t) => texts.set(p, t), setText: (p, t) => texts.set(p, t), textOf: p => texts.get(p) || "", answers, watch: () => true,
        wrap: (name, fn) => { places.set(name, fn); return true; }, guarded: (name, normal, fn) => fn(), log: t => log.push(t) });
    hooks.define(); hooks.refresh();
    const fn = (n, part = "") => at.get(tables[gothic].functions[n].find(e => e[2].includes(part))[0]);
    return { N, u32, i32, f32, texts, objects, hooks, places, fn, log, state };
}
function person(more) {
    const c = { serial: 1, id: 1, valid: true, name: "P", isPlayer: true, x: 0, y: 0, z: 0, rotation: 90, armor: "", weaponItem: "", rangedItem: "", weaponState: 2, health: 100, maxHealth: 100, mana: 10, maxMana: 10, setHealth() { }, setMana() { },
        state: "", overlays: [], now: [], animation() { return c.now; }, ...more };
    return c;
}

for (const gothic of ["G2", "G1"]) {
    test(`the numbers of the animations are in both objects of a character, those of the weapon in the hand too, ${gothic}`, () => {
        const g = world(gothic), c = person(), ptr = g.objects.paint(c, false), model = g.fn("oCNpc::GetModel")(ptr);
        const name = n => g.texts.get(g.fn("zCModel::GetAniFromAniID")(model, n) + 0x24);
        const id = n => g.fn("zCModel::GetAniIDFromAniName")(model, (g.texts.set(0x7000, n), 0x7000));
        for (const o of [g.u32(ptr + g.N.anictrl), g.u32(ptr + g.N.human_ai)]) {
            assert.equal(g.u32(o + 0x350), id("S_RUNL"));
            assert.equal(g.u32(o + 0x350 + 12), id("S_1HRUNL"));
            assert.equal(g.u32(o + 0xE58 + 12), id("S_1HATTACK"));
            assert.equal(g.u32(o + 0xDE0 + 16), id("T_2HATTACKL"));
            assert.equal(g.u32(o + 0x990 + 12), id("T_1HRUNL_2_JUMP"));
            assert.equal(g.u32(o + 0x9E0 + 12), id("T_JUMP_2_1HRUNL"));
            assert.equal(g.u32(o + 0x1108 - 8), id("S_1HATTACK"), "_t_hitf of the weapon now");
        }
        assert.equal(name(1), undefined, "the object has its text only when it is asked for");
        g.state.mode = 4;
        g.objects.refresh(); g.objects.paint(c, false); g.fn("oCNpc::GetModel")(ptr);
        assert.equal(g.u32(g.u32(ptr + g.N.anictrl) + 0x1100), id("S_2HATTACK"));
        assert.equal(g.objects.blowOf(ptr, 1), id("T_2HATTACKL"));
        assert.equal(g.objects.blowOf(ptr, 7), -1);
        g.state.mode = 0;
        g.objects.refresh(); g.objects.paint(c, false);
        assert.equal(g.objects.blowOf(ptr, 0), -1, "no weapon, no blow");
    });

    test(`every blow of the hero costs, and without stamina there is none, ${gothic}`, () => {
        const ATTACK = "oCNpc::EV_AttackForward", LEFT = "oCNpc::EV_AttackLeft", layout = SITES[gothic].objects.oCMsgAttack;
        let stamina = 30, anis = [], g = null;
        // the hook of the plugin: the first frame of a message takes the stamina and begins the blow
        const hook = (self, msg) => {
            anis.push(g.i32(msg + layout.hitAni));
            if (stamina <= 0) return 1;
            stamina -= 10;
            g.fn("oCAniCtrl_Human::StartHitCombo")(g.u32(self + g.N.human_ai), 1, 0);
            return 0;
        };
        g = world(gothic, { hooked: [ATTACK, LEFT], hook });
        const c = person({ now: [["S_1HRUN", 0]] });
        let games = 0;
        const press = (name, after) => g.places.get(name)(c, [name === LEFT ? 1 : 0, null, "", 0, 0], () => { ++games; if (after) c.now = after; return 1; });
        assert.equal(press(ATTACK, [["S_1HATTACK", 0]]), 1);
        assert.deepEqual([stamina, games], [20, 1]);
        assert.equal(anis[0], g.objects.blowOf(g.objects.npcObject(c), 0));
        c.now = [["S_1HATTACK", 200]];
        press(ATTACK);
        assert.deepEqual([stamina, games], [20, 2], "pressed too soon: the game has begun nothing");
        press(ATTACK, [["S_1HATTACK", 460]]);
        assert.deepEqual([stamina, games], [10, 3], "the next blow of the series");
        press(LEFT, [["T_1HATTACKL", 0]]);
        assert.deepEqual([stamina, games], [0, 4]);
        press(ATTACK, [["S_1HATTACK", 0]]);
        assert.deepEqual([stamina, games], [0, 5]);
        assert.equal(press(ATTACK, [["S_1HATTACK", 460]]), 0, "the series stops");
        c.now = [["S_1HRUN", 0]];
        assert.equal(press(ATTACK, [["S_1HATTACK", 0]]), 0, "and no new one begins");
        assert.equal(games, 5);
        stamina = 10;
        assert.equal(press(ATTACK, [["S_1HATTACK", 0]]), 1, "rested");
        assert.deepEqual([stamina, games], [0, 6]);
    });

    test(`the speed of the animations goes to the game, ${gothic}`, () => {
        const g = world(gothic), told = [], c = person({ setModelSpeed: v => told.push(v) }), ptr = g.objects.paint(c, false);
        g.objects.speedOf(ptr);
        assert.deepEqual(told, [], "no model yet");
        const scale = g.fn("oCNpc::GetModel")(ptr) + (gothic === "G2" ? 0x1FC : 0x1D0);
        assert.equal(g.f32(scale), 1);
        for (const v of [1, 1.004, 1.25, 1.251, 0.85, 0, 0.004]) { g.f32(scale, v); g.objects.speedOf(ptr); }
        assert.deepEqual(told, [1, 1.26, 0.86, 1]);
        g.f32(scale, 1.5); g.objects.speedOf(ptr); g.objects.normalSpeeds();
        assert.deepEqual(told.slice(4), [1.5, 1], "the hooks have stopped");
        // an older app does not have the function
        const old = person({ id: 2, serial: 2 }), p = g.objects.paint(old, false);
        g.fn("oCNpc::GetModel")(p); g.objects.speedOf(p);
    });
}

const size = { width: 1280, height: 720, gap: { x: 3000, y: 7700, width: 2200, height: 200 } };
function bars(o = {}) {
    const hero = { talking: false }, state = { gap: true, under: true, digits: true, ...o };
    const b = createStatusBars({ display: { size: () => ({ ...size, gap: state.gap ? size.gap : null }), textSize: t => ({ width: t.length * 80, height: 160 }) }, player: () => state.hero === null ? null : hero, under: () => state.under, write: (b, p) => state.digits ? [{ text: `${b.value}/${b.max}`, over: p.y }] : [], own: () => state.own || null, wanted: () => state.wanted !== false });
    return { ...b, hero, state };
}

test("the bar of the stamina: the scripts show it, over the bar of the experience", () => {
    const b = bars(), e = b.externals;
    assert.deepEqual(b.tick(), []);
    assert.equal(e.BAR_GETSHOW(1), 0);
    e.BAR_SETSHOW(1, 1); e.BAR_SETBARTEX(1, "BAR_Stamina.tga"); e.BAR_SETVALUE(1, 245); e.BAR_SETMAXRANGE(1, 500);
    assert.equal(e.BAR_GETSHOW(1), 1);
    const [back, bar, text] = b.tick();
    assert.deepEqual([back.image, bar.image, text.text, text.over], ["BAR_BACK.TGA", "BAR_STAMINA.TGA", "245/500", back.y]);
    assert.deepEqual(b.first(), { value: 245, max: 500, image: "BAR_STAMINA.TGA" });
    b.state.own = { x: 10, y: 20, width: 1000, height: 100 };
    assert.deepEqual([b.tick()[0].x, b.tick()[0].y, b.place().x], [10, 20, back.x], "where the player has put it");
    b.state.own = null;
    assert.ok(back.y + back.height < size.gap.y - 160 * 1.5, "not over the text of the experience");
    assert.ok(back.x > size.gap.x && back.x + back.width < size.gap.x + size.gap.width);
    assert.ok(Math.abs(bar.width / (back.width * 0.9) - 0.49) < 0.01);
    b.state.under = false;
    assert.ok(b.tick()[0].y >= size.gap.y, "without the bar of the experience it is in its place");
    b.state.gap = false;
    assert.equal(b.tick()[0].x, 3546);
    b.state.digits = false;
    assert.equal(b.tick().length, 2);
    b.hero.talking = true;
    assert.deepEqual(b.tick(), []);
    b.hero.talking = false; b.state.wanted = false;
    assert.deepEqual(b.tick(), []);
    b.state.wanted = true; b.state.hero = null;
    assert.deepEqual(b.tick(), []);
});

test("the bar: strange numbers, another picture, off, a new world", () => {
    const b = bars({ digits: false }), e = b.externals;
    for (const i of [-1, 99]) { e.BAR_SETSHOW(i, 1); e.BAR_SETMAXRANGE(i, 5); }
    assert.deepEqual(b.tick(), []);
    e.BAR_SETSHOW(1, 1); e.BAR_SETVALUE(1, -20);
    assert.deepEqual(b.tick(), [], "without the most there is nothing to draw");
    e.BAR_SETMAXRANGE(1, 100);
    assert.equal(b.tick()[1].width, 0);
    e.BAR_SETVALUE(1, 900); e.BAR_SETBARTEX(1, "BAR_Poison.tga");
    assert.equal(b.tick()[1].image, "BAR_POISON.TGA");
    assert.ok(b.tick()[1].width <= b.tick()[0].width);
    e.BAR_SETSHOW(1, 0);
    assert.deepEqual(b.tick(), []);
    e.BAR_SETSHOW(1, 1); b.newGame();
    assert.equal(e.BAR_GETSHOW(1), 0);
});

test("the functions of the bars answer instead of the plugin, only when a plugin has them", () => {
    const at = new Map(), asked = [], b = bars();
    const parser = { defineExternal: 1, takeInt: 2, takeFloat: 3, takeText: 4, takeInstance: 5, giveInt: 6, giveFloat: 7, giveInstance: 8, giveText: 9 };
    const x = createExternals({ instead: b.externals, union: { define: (a, how, fn) => at.set(a, fn), call: a => { asked.push(a); return 0; }, u32: () => 0, f32: () => 0 }, parser, objects: {}, symbols: { pull() { }, push() { }, restore() { } }, textOf: t => t, setText() { }, owner: () => "A.DLL", failed() { } });
    x.define();
    assert.equal(x.run("BAR_GETSHOW", [1]), undefined);
    for (const n of ["Bar_SetShow", "Bar_GetShow", "Other"]) at.get(1)(0, n, 0x500, 0, 2, 0);
    x.run("BAR_SETSHOW", [1, 1]);
    assert.equal(x.run("BAR_GETSHOW", [1]), 1);
    assert.deepEqual(asked, []);
    x.run("OTHER", [1]);
    assert.deepEqual(asked, [0x500]);
});
