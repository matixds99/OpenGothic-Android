// A deep fall (oCNpc::CreateFallDamage, mods/union/lib/falls.js), a damage that a plugin sends as a message, and the time that
// oCNpc::ProcessNpc counts with (mods/union/lib/hooks.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createFalls, wayOf, isDeep } = require("../../mods/union/lib/falls.js");
const { createHooks } = require("../../mods/union/lib/hooks.js");
const { Script, createCompiler } = require("../../mods/union/lib/compiler.js");
const SITES = require("../../mods/union/lib/sites.js"), TABLES = require("../../mods/union/lib/tables.js");
const FALL = "oCNpc::CreateFallDamage", CHANGE = "oCNpc::ChangeAttribute", WHOLE = "oCNpc::OnDamage", TURN = "oCNpc::ProcessNpc";
const speedOf = cm => Math.sqrt(cm * 2 * 0.00098);

test("the values of a guild come from the scripts, once for a world", () => {
    const sc = new Script([], () => 0, new Uint8Array(0)), c = createCompiler(sc), calls = [];
    const add = text => { const r = c.compile([{ name: "A.D", text }], { merge: "error" }); assert.ok(r.ok, r.error); };
    add("class C_GILVALUES { var int FALLDOWN_HEIGHT[3]; var int FALLDOWN_DAMAGE[3]; }; instance Gil_Values(C_GILVALUES) { FALLDOWN_HEIGHT[1] = 500; };");
    const f = createFalls({ call: (n, g) => { calls.push(`${n} ${g}`); return g === 2 ? undefined : n === "UNION_FALL_HEIGHT" ? 500 : 20; } }), text = f.script(sc);
    assert.ok(text.includes("if (guild == 2) { return Gil_Values.FALLDOWN_DAMAGE[2]; };") && !text.includes("[3]"));
    add(text);
    assert.deepEqual([f.of(1), f.of(1), f.of(2)], [{ height: 500, damage: 20 }, { height: 500, damage: 20 }, null]);
    assert.equal(calls.length, 4);
    f.enter(); f.of(1);
    assert.equal(calls.length, 6);
    assert.equal(f.script(new Script([], () => 0, new Uint8Array(0))), "");
});

test("the way of a fall, and what a deep fall is", () => {
    assert.equal(Math.round(wayOf(speedOf(900))), 900);
    const plays = n => isDeep({ animation: () => [["S_RUN", 0], [n, 10]] });
    assert.deepEqual([plays("S_FALL"), plays("S_FALLB"), plays("S_FALLDN"), isDeep({ animation: () => null })], [true, true, false, false]);
});

function game(gothic, { work = () => 0, on = [FALL, CHANGE, WHOLE], values = { height: 500, damage: 20 } } = {}) {
    const S = SITES[gothic], at = new Map([FALL, CHANGE, WHOLE, TURN].map(n => [S.functions[n][0], n])), D = S.objects.oSDamageDescriptor, bytes = new DataView(new ArrayBuffer(0x20000)), places = new Map(), people = new Map(), log = [], told = [], frames = [];
    let next = 0x8000;
    const u32 = (a, v) => v === undefined ? bytes.getUint32(a, true) : void bytes.setUint32(a, v >>> 0, true), f32 = (a, v) => v === undefined ? bytes.getFloat32(a, true) : void bytes.setFloat32(a, v, true);
    const npcObject = c => { const ptr = 0x1000 + c.id * 4; people.set(ptr, c); return ptr; };
    const union = { version: 6, isPatched: a => on.includes(at.get(a)), alloc: n => { const a = next; next += (n + 15) & ~15; return a; }, free() { }, u32, f32, u16: () => 0, i32: a => u32(a) | 0, str: () => "", ints: () => [], define: () => { },
        call(a, ptr, ...rest) { return work({ name: at.get(a), ptr, rest, D, u32, f32, way: a => { u32(0, a); return f32(0); }, hooks }) | 0; } };
    const objects = { npcObject, paint: npcObject, repaint() { }, collectOf() { }, inFrame: () => [...people.keys()], character: p => people.get(p), hasHero: () => true, player: () => null, fall() { }, falling: () => null,
        hit: () => null, protectionOf: () => 5, takeHealth: (ptr, n) => { people.get(ptr).health -= n; }, fallsFrom: (ptr, h, d) => { told.push([h, d]); }, frameOf: (ms, fn) => { frames.push(ms); return fn(); }, tell: (...a) => told.push(a) };
    const hooks = createHooks({ union, gothic, objects, views: { hasWindow: () => false }, makeText() { }, answers: new Map(), falls: { of: () => values }, watch: () => true,
        wrap: (name, fn) => { places.set(name, fn); return true; }, guarded: (place, value, fn) => fn(), log: t => log.push(t) });
    hooks.define(); hooks.refresh();
    const man = { id: 1, serial: 1, valid: true, name: "Man", guild: 1, health: 400, x: 0, y: 0, z: 0, animation: () => [["S_FALL", 10]] };
    npcObject(man);
    // the game: its own damage goes through the place of the attributes, as in the C++ of OpenGothic
    const lands = [];
    const land = () => { lands.push("lands"); const own = places.get(CHANGE)(man, [0, -77, 0], () => { man.health -= 77; return 0; }); if (own === undefined) man.health -= 77; return 0; };
    return { hooks, log, told, frames, places, man, lands, fall: cm => places.get(FALL)(man, [speedOf(cm)], land) };
}
/// a hook as the one of New Balance: a message with the sum of the damage
const sends = total => ({ name, ptr, rest, D, u32, f32, way, hooks }) => {
    if (name !== FALL) return 0;
    const d = 0x100;
    for (let i = 0; i < D.size; i += 4) u32(d + i, 0);
    u32(d + D.enuModeDamage, 0x80); f32(d + D.fDamageTotal, total(way(rest[0])));
    hooks.damaged(ptr, d);
    return 0;
};

for (const gothic of ["G2", "G1"]) test(`the hook of a fall gets the way in cm, the game lands without its own damage, ${gothic}`, () => {
    const ways = [], g = game(gothic, { on: [FALL, CHANGE], work: sends(way => { ways.push(Math.round(way)); return 100; }) });
    assert.notEqual(g.fall(900), undefined);
    assert.deepEqual([ways, g.lands, g.man.health, g.told[0]], [[900], ["lands"], 305, [500, 20]]);        // 100 without the protection of 5
    assert.ok(g.log.includes("[hit] Man has fallen 900 cm: health 400 -> 305"), g.log.join("\n"));
    assert.equal(SITES[gothic].objects.oCMsgDamage.descDamage, 0x44);
    assert.ok(TABLES[gothic].functions["oCMsgDamage::oCMsgDamage"] && TABLES[gothic].functions["oCNpc::AssessDamage_S"]);
});

test("a small fall, scripts without the values and no hook of the attributes: the game does it alone", () => {
    const small = game("G2", { work: sends(() => 100) });
    small.man.animation = () => [["S_FALLDN", 10]];
    assert.equal(small.fall(300), undefined);
    assert.equal(game("G2", { work: sends(() => 100), values: null }).fall(900), undefined);
    assert.equal(game("G2", { work: sends(() => 100), on: [FALL] }).fall(900), undefined);
});

test("one damage is felt once", () => {
    const g = game("G2"), by = { id: 2, serial: 2, valid: true, health: 10 };
    g.hooks.feels(by, g.man); g.hooks.feels(by, g.man); g.hooks.feels(by, { ...g.man, isPlayer: true, serial: 3 }); g.hooks.feels(undefined, { ...g.man, serial: 4 });
    assert.equal(g.told.length, 1);
    assert.deepEqual(g.told[0].slice(0, 1).concat(g.told[0][3]), ["UNION_SINGLE_PERC", 8]);
});

test("a turn of oCNpc::ProcessNpc has the time since the last one", async () => {
    const g = game("G2", { on: [TURN] });
    g.man.isPlayer = true;
    g.hooks.turns(20);
    await new Promise(r => setTimeout(r, 60));
    g.hooks.turns(20);
    assert.equal(g.frames.length, 1);
    assert.ok(g.frames[0] >= 50 && g.frames[0] <= 1000, String(g.frames[0]));
});
