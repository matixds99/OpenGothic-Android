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
    const all = [["NPC_CANSEENPC", I, N, N], ["NPC_CANSEENPCFREELOS", I, N, N], ["AI_STANDUPQUICK", V, N], ["NPC_SENDPASSIVEPERC", V, N, I, N, N], ["NPC_SETTALENTVALUE", V, N, I, I], ["NPC_SETATTITUDE", V, N, I], ["NPC_SETTEMPATTITUDE", V, N, I]];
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
    const m = machine(sc, { NPC_CANSEENPC: put("see", 1), NPC_CANSEENPCFREELOS: put("free", 0), AI_STANDUPQUICK: put("up"), NPC_SENDPASSIVEPERC: put("perc"), NPC_SETTALENTVALUE: put("talent"), NPC_SETATTITUDE: put("att"), NPC_SETTEMPATTITUDE: put("temp") });
    const a = { id: 1 }, b = { id: 2 };
    assert.equal(m.call("UNION_CAN_SEE", a, b), 1);
    assert.equal(m.call("UNION_FREE_LOS", a, b), 0);
    m.call("UNION_STAND_UP", a); m.call("UNION_SEND_PERC", a, 15, b, a); m.call("UNION_TALENT_VALUE", a, 3, 40); m.call("UNION_GUILD_ATTITUDE", b);
    assert.deepEqual(got, [["see", a, b], ["free", a, b], ["up", a], ["perc", a, 15, b, a], ["talent", a, 3, 40], ["att", b, -1], ["temp", b, -1]]);
    // scripts without one of the functions (Gothic 1)
    assert.ok(!build(all.slice(0, 1)).text.includes("UNION_STAND_UP"));
});

test("a plant beside a character goes into the bag of the hero (lib/wispsight.js)", () => {
    const N = T.INSTANCE, I = T.INT, V = T.VOID;
    const sc = new Script([["WLD_DETECTITEM", I, N, I], ["WLD_REMOVEITEM", I, N], ["HLP_GETINSTANCEID", I, N], ["CREATEINVITEMS", V, N, I, I]].flatMap(e => external(...e)), () => 0, new Uint8Array(0)), c = createCompiler(sc);
    assert.ok(c.compile([{ name: "GAME.D", text: "class C_NPC { var int senses_range; }; class C_ITEM { var int id; }; instance item(C_ITEM);" }], { merge: "error" }).ok);
    const r = c.compile([{ name: "UNION.D", text: callScript(sc) }], { merge: "error" }); assert.ok(r.ok, r.error);
    const wisp = { "C_NPC.SENSES_RANGE": [1500] }, hero = {}, got = []; let found = 1;
    const m = machine(sc, { WLD_DETECTITEM: (who, flags) => { got.push(["detect", who["C_NPC.SENSES_RANGE"][0], flags]); return found; }, WLD_REMOVEITEM: () => { got.push(["remove"]); return 1; }, HLP_GETINSTANCEID: () => 77, CREATEINVITEMS: (who, kind, many) => { got.push(["give", who === hero, kind, many]); } });
    assert.equal(m.call("UNION_WISP_TAKE", wisp, hero, 77, 2), 1); assert.deepEqual(got.splice(0), [["detect", 300, 32], ["remove"], ["give", true, 77, 2]]); assert.equal(wisp["C_NPC.SENSES_RANGE"][0], 1500);
    assert.equal(m.call("UNION_WISP_TAKE", wisp, hero, 78, 2), 0, "another plant"); assert.deepEqual(got.splice(0).length, 1);
    found = 0; assert.equal(m.call("UNION_WISP_TAKE", wisp, hero, 77, 2), 0); assert.equal(wisp["C_NPC.SENSES_RANGE"][0], 1500);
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

function world(gothic, numbers = {}) {
    const words = new Map(), texts = new Map(), at = new Map(), calls = [], spawned = [], log = [];
    let next = 0x20000000;
    const u32 = (a, v) => v === undefined ? words.get(a) || 0 : void words.set(a, v >>> 0);
    const f = new DataView(new ArrayBuffer(4)), f32 = (a, v) => { if (v === undefined) { f.setUint32(0, u32(a)); return f.getFloat32(0); } f.setFloat32(0, v); u32(a, f.getUint32(0)); };
    const union = { version: 5, u32, i32: a => u32(a) | 0, ints: (a, n) => Array.from({ length: n }, (_, i) => u32(a + i * 4) | 0), f32, alloc(n) { const a = next; next += (n + 15) & ~15; return a; }, free() { }, define: (a, how, fn) => at.set(a, fn), call: () => 0, allow() { } };
    const objects = createObjects({ union, gothic, engine: engines[gothic], game: {}, makeText: (p, t) => texts.set(p, t), textOf: p => texts.get(p) || "", symbol: n => n in numbers ? { value: numbers[n] } : null, weaponMode: () => 0, faint: c => { c.fainted = (c.fainted || 0) + 1; c.unconscious = true; c.health = 1; return true; }, log: t => log.push(t), sound: null,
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
    const jumps = fn("oCAniCtrl_Human::IsJumpStanding");
    man.anims = []; assert.equal(jumps(ctrl), 0, "no animation at all"); man.anims = ["S_JUMPSTAND"]; assert.equal(jumps(ctrl), 1);
    man.anims = ["S_FISTWALK"];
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

for (const gothic of ["G2", "G1"]) test(`a plugin knocks out and kills with its own functions, ${gothic}`, () => {
    const { fn, objects, u32, fields, log } = world(gothic), N = fields.oCNpc;
    const fighter = o => { const c = person({ health: 100, maxHealth: 100, mana: 0, maxMana: 0, guild: 1, ...o }); c.setHealth = v => { c.set = v; c.health = v; }; c.kill = by => { c.killer = by || null; c.dead = true; c.health = 0; }; c.attitude = () => c.feels; return c; };
    const hero = fighter({ id: 1, isPlayer: true, health: 10, feels: 0 }), wolf = fighter({ id: 2, guild: 40, feels: 0 }), man = fighter({ id: 3, feels: 2 });
    const paint = c => objects.paint(c, false), h = paint(hero), w = paint(wolf), m = paint(man);
    const start = fn("oCNpc_States::StartAIState", "(int"), change = fn("oCNpc::ChangeAttribute");
    // ZS_UNCONSCIOUS of the hero: the health waits for the end of the function, then the game knocks him out
    fn("oCNpc::SetAttribute")(h, 0, 1);
    start(h + N.state, -4, 0, 0, 0, 0);
    assert.equal(hero.set, undefined);
    assert.equal(hero.fainted, undefined);
    objects.collectOf(h);
    assert.equal(hero.fainted, 1);
    assert.equal(hero.health, 1);
    objects.collectOf(h); objects.settleAll();
    assert.equal(hero.fainted, 1, "only once");
    assert.ok(log.some(t => t.includes("the hero is knocked out")));
    // the health that is taken in the hit: a man who is not an enemy is knocked out, an enemy and a monster die
    objects.hit({ victim: man, by: hero, spares: true }); change(m, 0, -200); objects.collectOf(m); objects.hit(null);
    assert.equal(man.fainted, 1);
    man.unconscious = false; man.health = 100; man.feels = 0; objects.repaint(man, false);
    objects.hit({ victim: man, by: hero, spares: true }); change(m, 0, -200); objects.collectOf(m); objects.hit(null);
    assert.equal(man.killer, hero);
    objects.hit({ victim: wolf, by: hero, spares: true }); change(w, 0, -30); objects.collectOf(w);
    assert.equal(wolf.health, 70);
    change(w, 0, -90); objects.collectOf(w); objects.hit(null);
    assert.equal(wolf.killer, hero);
    assert.equal(u32(w + N.attribute), 0);
    assert.equal(objects.isFalling(wolf), false);
});

test("a plugin that heals somebody at the end of its hit: all of the health and the mana, and what the hit had taken is told", () => {
    const { fn, objects, u32, fields } = world("G2"), at = fields.oCNpc.attribute, told = [], c = person({ id: 5, health: 500, maxHealth: 500, mana: 3, maxMana: 9 });
    c.setHealth = v => { c.health = v; }; c.setMana = v => { c.mana = v; };
    objects.settings.healed = (n, lost) => told.push([n.id, lost]);
    const p = objects.paint(c, false), heal = fn("oCNpc::CompleteHeal"), values = () => [u32(p + at), u32(p + at + 8)];
    u32(p + at, 480); heal(p);
    assert.deepEqual([values(), told], [[500, 9], []], "without a hit nobody is told");
    objects.hit({ victim: c, by: person({ id: 1 }), spares: false });
    u32(p + at, 380); heal(p); heal(p); objects.collectOf(p); objects.hit(null);
    assert.deepEqual([values(), told, c.health, c.mana], [[500, 9], [[5, 120]], 500, 9]);
});

test("a man of a guild that only the scripts know is knocked out like the others, a monster of the same number is not", () => {
    for (const [border, guild, falls] of [[21, 19, true], [21, 20, true], [21, 21, false], [21, 40, false], [undefined, 19, false], [undefined, 16, true]]) {
        const { fn, objects } = world("G2", border === undefined ? {} : { GIL_SEPERATOR_HUM: border }), change = fn("oCNpc::ChangeAttribute");
        const fighter = o => { const c = person({ health: 100, maxHealth: 100, mana: 0, maxMana: 0, ...o }); c.setHealth = v => { c.health = v; }; c.kill = by => { c.killer = by; c.dead = true; c.health = 0; }; c.attitude = () => 1; return c; };
        const hero = fighter({ id: 1, isPlayer: true, guild }), guard = fighter({ id: 2, guild: 2 });
        const beat = (victim, by) => { const p = objects.paint(victim, false); objects.hit({ victim, by, spares: true }); change(p, 0, -400); objects.collectOf(p); objects.hit(null); };
        beat(guard, hero); beat(hero, fighter({ id: 3, guild: 2 }));
        for (const c of [guard, hero]) assert.deepEqual([c.fainted === 1, c.dead === true], [falls, !falls], `guild ${guild}, border ${border}`);
    }
});

test("the direction of a character is the one of the game, a plugin turns a monster and not the hero", () => {
    const { fn, objects, f32, fields } = world("G2"), at = fields.oCNpc.trafoObjToWorld;
    const wolf = person({ id: 2, rotation: 0, x: 100, z: 100, setRotation: v => { wolf.rotation = v; } }), hero = person({ id: 1, isPlayer: true, rotation: 0, setRotation: () => assert.fail() });
    const front = p => [f32(p + at + 8), f32(p + at + 0x28)].map(v => Math.round(v * 100) / 100);
    const w = objects.paint(wolf, false), h = objects.paint(hero, false);
    assert.deepEqual(front(w), [1, 0], "0 degrees of the game: along the axis X");
    f32(0x800, 100); f32(0x808, 500);
    fn("zCVob::SetHeadingYWorld", "(zVEC3")(w, 0x800);
    assert.equal(Math.round(wolf.rotation), 90);
    assert.deepEqual(front(w), [0, 1]);
    fn("zCVob::SetHeadingYWorld", "(zCVob")(w, h);
    assert.equal(Math.round(wolf.rotation), -135);
    f32(0x810, 1); f32(0x818, 0);
    fn("zCVob::SetHeadingAtWorld")(w, 0x810); fn("zCVob::SetHeadingAtWorld")(h, 0x800);
    assert.equal(Math.round(wolf.rotation), 0);
});

for (const gothic of ["G2", "G1"]) test(`the bodies that a plugin takes away: only the empty ones, ${gothic}`, () => {
    const w = world(gothic), { fn, objects, fields } = w, bag = c => objects.npcObject(c) + fields.oCNpc.inventory2;
    const full = person({ id: 7, dead: true, bodyEmpty: false }), empty = person({ id: 8, dead: true, bodyEmpty: true });
    assert.deepEqual([full, empty].map(c => fn("oCNpcInventory::IsEmpty")(bag(c), 1, 1)), [0, 1], "nobody looks at them");
    const spawns = fn("oCGame::GetSpawnManager")(0);
    assert.ok(spawns !== 0 && spawns === fn("oCGame::GetSpawnManager")(0));
    assert.ok(!tables[gothic].own.includes(tables[gothic].functions["oCGame::GetSpawnManager"][0][0]), "the code of the program does not answer it");
});

test("a plugin gives a character another enemy: the character of the game turns to him", () => {
    const { fn, objects, calls, u32, fields } = world("G2"), N = fields.oCNpc;
    const hero = person({ id: 1, isPlayer: true }), wolf = person({ id: 7 }), golem = person({ id: 8 });
    const h = objects.npcObject(hero), w = objects.npcObject(wolf), g = objects.npcObject(golem), set = fn("oCNpc::SetEnemy");
    golem.target = wolf;
    set(g, h);
    assert.equal(u32(g + N.enemy), h);
    assert.deepEqual(calls.splice(0), [["UNION_SET_TARGET", golem, hero]]);
    golem.target = hero; set(g, h);
    assert.equal(calls.length, 0, "it has him already");
    set(g, 0);
    assert.deepEqual(calls.splice(0), [["UNION_SET_TARGET", golem, null]]);
    golem.target = null; set(g, 0); set(g, 0x999); set(h, w);
    assert.equal(calls.length, 0, "nobody, a thing that is no character, the hero");
});
