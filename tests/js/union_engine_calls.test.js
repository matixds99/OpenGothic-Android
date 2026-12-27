// The functions of the engine that the game does through its scripts and the functions of a character (mods/union/lib/scriptcalls.js,
// objects.js): seeing, standing up, the perceptions, the things that are worn, the characters that a plugin calls
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { callScript, createScriptCalls } = require("../../mods/union/lib/scriptcalls.js");
const { createObjects } = require("../../mods/union/lib/objects.js");
const { Script, createCompiler, T, F } = require("../../mods/union/lib/compiler.js");
const { machine } = require("./daedalus_machine.js");
const tables = require("../../mods/union/lib/tables.js");
const engines = require("../../mods/union/lib/engines.js");

const external = (name, result, ...args) => [[name, T.FUNC, F.CONST | F.EXTERNAL | (result === T.VOID ? 0 : F.RETURN), args.length, -1, 0, result], ...args.map((t, i) => [`${name}.PAR${i}`, t, 0, 1, -1, -1, T.VOID])];

test("the functions for the scripts call the ones of the engine", () => {
    const N = T.INSTANCE, I = T.INT, V = T.VOID;
    const all = [["NPC_CANSEENPC", I, N, N], ["NPC_CANSEENPCFREELOS", I, N, N], ["AI_STANDUPQUICK", V, N], ["NPC_SENDPASSIVEPERC", V, N, I, N, N], ["NPC_SETTALENTVALUE", V, N, I, I]];
    const build = list => {
        const sc = new Script(list.flatMap(e => external(...e)), () => 0, new Uint8Array(0)), c = createCompiler(sc);
        assert.equal(callScript(sc), "", "scripts without characters");
        assert.ok(c.compile([{ name: "GAME.D", text: "class C_NPC { var int id; };" }], { merge: "error" }).ok);
        const text = callScript(sc), r = c.compile([{ name: "UNION.D", text }], { merge: "error" });
        assert.ok(r.ok, r.error);
        assert.equal(callScript(sc), "", "only once");
        return { sc, text };
    };
    const { sc } = build(all), got = [], put = (n, r) => (...a) => { got.push([n, ...a]); return r; };
    const m = machine(sc, { NPC_CANSEENPC: put("see", 1), NPC_CANSEENPCFREELOS: put("free", 0), AI_STANDUPQUICK: put("up"), NPC_SENDPASSIVEPERC: put("perc"), NPC_SETTALENTVALUE: put("talent") });
    const a = { id: 1 }, b = { id: 2 };
    assert.equal(m.call("UNION_CAN_SEE", a, b), 1);
    assert.equal(m.call("UNION_FREE_LOS", a, b), 0);
    m.call("UNION_STAND_UP", a); m.call("UNION_SEND_PERC", a, 15, b, a); m.call("UNION_TALENT_VALUE", a, 3, 40);
    assert.deepEqual(got, [["see", a, b], ["free", a, b], ["up", a], ["perc", a, 15, b, a], ["talent", a, 3, 40]]);
    // scripts without one of the functions (Gothic 1)
    assert.ok(!build(all.slice(0, 1)).text.includes("UNION_STAND_UP"));
});

test("a function that fails or is not there is not called again", () => {
    const log = [];
    let calls = 0;
    const call = createScriptCalls({ scripts: { symbol: n => n === "NONE" ? null : {}, call(n) { ++calls; if (n === "BAD") throw new Error("no"); return n === "VOID" ? undefined : 5; } }, log: t => log.push(t) });
    assert.equal(call("GOOD"), 5);
    assert.equal(call("VOID"), null);
    assert.equal(call("NONE"), undefined);
    call("BAD"); call("BAD");
    assert.equal(calls, 3);
    assert.equal(log.length, 1);
});

function world(gothic) {
    const words = new Map(), texts = new Map(), at = new Map(), calls = [], spawned = [], log = [];
    let next = 0x20000000;
    const u32 = (a, v) => v === undefined ? words.get(a) || 0 : void words.set(a, v >>> 0);
    const f = new DataView(new ArrayBuffer(4)), f32 = (a, v) => { if (v === undefined) { f.setUint32(0, u32(a)); return f.getFloat32(0); } f.setFloat32(0, v); u32(a, f.getUint32(0)); };
    const union = { version: 5, u32, i32: a => u32(a) | 0, f32, alloc(n) { const a = next; next += (n + 15) & ~15; return a; }, free() { }, define: (a, how, fn) => at.set(a, fn), call: () => 0, allow() { } };
    const objects = createObjects({ union, gothic, engine: engines[gothic], game: {}, makeText: (p, t) => texts.set(p, t), textOf: p => texts.get(p) || "", symbol: () => null, weaponMode: () => 0, log: t => log.push(t), sound: null,
        nameOf: i => i === 70 ? "SKELETON" : "", script: (...a) => { calls.push(a); return a[0] === "UNION_CAN_SEE" ? 0 : 1; },
        spawn: (name, x, y, z) => { if (name !== "SKELETON") return null; const c = person({ id: 50 + spawned.length, instance: name, x, y, z }); spawned.push(c); return c; } });
    objects.define();
    const { functions, fields } = tables[gothic];
    const fn = (name, part = "") => { const e = functions[name].find(e => e[2].includes(part)); return at.get(e[0]); };
    return { u32, f32, texts, objects, fn, calls, spawned, log, fields };
}
const person = o => { const c = { serial: o.id, valid: true, x: 0, y: 0, z: 0, armor: "", weaponItem: "", rangedItem: "", weaponState: 0, anims: ["S_RUN"], used: [], animation: () => c.anims.map(a => [a, 0]), useItem(n) { c.used.push(n); return true; }, ...o }; return c; };

for (const gothic of ["G2", "G1"]) test(`what a character wears and sees, ${gothic}`, () => {
    const w = world(gothic), { fn, objects, u32 } = w, N = w.fields.oCNpc, I = w.fields.oCItem;
    const wolf = person({ id: 7 }), man = person({ id: 8, armor: "ITAR_A", weaponItem: "ITMW_A" }), a = objects.npcObject(wolf), b = objects.npcObject(man);
    assert.equal(fn("oCNpc::CanSee")(a, b, 1), 1);
    assert.equal(fn("oCNpc::CanSee")(a, b, 0), 0);
    assert.deepEqual(w.calls, [["UNION_FREE_LOS", wolf, man], ["UNION_CAN_SEE", wolf, man]]);
    assert.equal(fn("oCNpc::CanSee")(a, 0x999, 0), 1, "a thing");
    const standing = fn("oCAniCtrl_Human::IsStanding"), ctrl = u32(b + N.anictrl);
    for (const [name, is] of [["S_RUN", 1], ["S_1HRUN", 1], ["S_RUNL", 0], ["T_JUMPB", 0], ["S_FISTWALK", 1]]) { man.anims = [name]; assert.equal(standing(ctrl), is, name); }
    const item = name => objects.itemObject({ instance: name, count: 1 }, b), equip = fn("oCNpc::EquipWeapon"), off = fn("oCNpc::UnequipItem");
    const sword = item("ITMW_A"), axe = item("ITMW_B"), armor = item("ITAR_A");
    const active = (p, on) => u32(p + I.flags, on ? (u32(p + I.flags) | 1 << 30) >>> 0 : u32(p + I.flags) & ~(1 << 30));
    active(axe, false); equip(b, axe);
    assert.deepEqual(man.used, ["ITMW_B"]);
    active(sword, false); equip(b, sword);
    assert.equal(man.used.length, 1, "it is worn already");
    off(b, axe);
    assert.equal(man.used.length, 1, "it is not worn");
    active(sword, true); equip(b, sword); off(b, armor);
    assert.deepEqual(man.used, ["ITMW_B", "ITMW_A", "ITAR_A"]);
    // the hero keeps his armor
    man.isPlayer = true; off(b, armor);
    assert.equal(man.used.length, 3);
    man.weaponState = 2;
    assert.equal(fn("oCNpc::HasInHand", "zCVob")(b, sword), 1);
    assert.equal(fn("oCNpc::HasInHand", "zCVob")(b, axe), 0);
});

test("standing up, the perceptions, the characters that a plugin calls and sends away", () => {
    const { fn, objects, calls, spawned, texts, f32, log } = world("G2");
    const man = person({ id: 8, anims: ["S_SIT"] }), p = objects.npcObject(man);
    for (let i = 0; i < 3; ++i) fn("oCNpc::StandUp")(p, 0, 0);
    assert.deepEqual(calls.splice(0), [["UNION_STAND_UP", man]], "not again at once");
    man.anims = ["S_RUN"]; fn("oCNpc::StandUp")(objects.npcObject(person({ id: 9 })), 0, 0);
    assert.equal(calls.length, 0, "it stands");
    fn("oCNpc::CreatePassivePerception")(p, 15, 0, 0); fn("oCNpc::CreatePassivePerception")(p, 99, 0, 0);
    assert.deepEqual(calls, [["UNION_SEND_PERC", man, 15, man, man]]);
    texts.clear();
    fn("oCAniCtrl_Human::GetWeaponString")(0x700, 4);
    assert.equal(texts.get(0x700), "2H");
    [10, 20, 30].forEach((v, i) => f32(0x800 + i * 4, v));
    const s = fn("oCSpawnManager::SummonNpc")(1, 70, 0x800, 0);
    assert.equal(objects.character(s), spawned[0]);
    assert.deepEqual([spawned[0].x, spawned[0].y, spawned[0].z], [10, 20, 30]);
    assert.equal(fn("oCSpawnManager::SummonNpc")(1, 71, 0x800, 0), 0);
    let gone = 0; spawned[0].remove = () => { ++gone; }; man.isPlayer = true; man.remove = () => { gone += 10; };
    fn("oCSpawnManager::DeleteNpc")(1, s); fn("oCSpawnManager::DeleteNpc")(1, p); fn("oCSpawnManager::DeleteNpc")(1, 0);
    assert.equal(gone, 1);
    for (let i = 0; i < 60; ++i) fn("oCSpawnManager::SummonNpc")(1, 70, 0x800, 0);
    assert.ok(spawned.length <= 40, "not without end");
    assert.ok(log.some(t => t.includes("SKELETON")));
});
