// What a plugin does to the characters near the hero in the frames: the hook of oCNpc::ProcessNpc in turns, the effects and the animations
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { createHooks } = require("../../mods/union/lib/hooks.js");
const { createObjects } = require("../../mods/union/lib/objects.js");
const { createEffects, effectScript } = require("../../mods/union/lib/scriptfx.js");
const { Script, createCompiler, T, F } = require("../../mods/union/lib/compiler.js");
const { machine } = require("./daedalus_machine.js");
const tables = require("../../mods/union/lib/tables.js");
const SITES = require("../../mods/union/lib/sites.js");
const engines = require("../../mods/union/lib/engines.js");

/// hooks with characters: `run(ptr)` is what the hook of the plugin does. `now.t` is the clock
function game(list, run, patched = true, fights = () => false) {
    const now = { t: 1000 }, off = new Set(), log = [], address = SITES.G2.functions["oCNpc::ProcessNpc"][0], defined = new Map(), called = [];
    const people = new Map(list.map((c, i) => [0x1000 + i, c]));
    const union = { version: 6, isPatched: a => patched && a === address, alloc: () => 0x5000, free() { }, u32: () => 0, i32: () => 0, str: () => "", ints: () => [], define: (a, how, fn) => defined.set(a, fn),
        call(a, ptr) { assert.equal(a, address); called.push(people.get(ptr).id); defined.get(a)(ptr); return run ? run(people.get(ptr), now) || 0 : 0; } };
    const hooks = createHooks({ union, gothic: "G2", objects: { inFrame: () => [...people.keys()], character: p => people.get(p), hasHero: () => true, fights: p => fights(people.get(p)) }, views: { hasWindow: () => false }, makeText() { }, answers: new Map(), watch: () => true, wrap: () => true,
        guarded(place, value, fn) { if (off.has(place)) return value; try { return fn(); } catch (e) { off.add(place); log.push(`off: ${e.message}`); return value; } }, log: t => log.push(t) });
    hooks.define(); hooks.refresh();
    return { hooks, now, log, called, off, turns(every) { const real = Date.now; Date.now = () => now.t; try { hooks.turns(every); } finally { Date.now = real; } } };
}
const hero = { id: 0, serial: 1, valid: true, isPlayer: true, health: 50 }, wolf = { id: 7, serial: 2, valid: true, health: 20 }, body = { id: 8, serial: 3, valid: true, dead: true, health: 0 };

test("the hero has a turn more often than the others, a dead one has none", () => {
    const g = game([hero, wolf, body]);
    for (let i = 0; i < 13; ++i) { g.turns(); g.now.t += 50; }
    // 600 ms: the hero every 100, the wolf every 300
    assert.equal(g.called.filter(i => i === 0).length, 7);
    assert.equal(g.called.filter(i => i === 7).length, 3);
    assert.ok(!g.called.includes(8));
    assert.deepEqual(g.log, ["the hook of oCNpc::ProcessNpc runs for the characters near the hero"]);
});

test("no plugin has the hook, or the setting is 0: nothing is called", () => {
    const g = game([hero], null, false);
    g.turns();
    assert.deepEqual(g.called, []);
    const h = game([hero]);
    h.turns(0);
    assert.deepEqual(h.called, []);
});

test("a slow hook: no more begin in this frame, and the time is paid back", () => {
    const g = game([hero, wolf], (c, now) => { now.t += 14; });
    g.turns();
    assert.deepEqual(g.called, [0]);
    for (let i = 0; i < 3; ++i) g.turns();
    assert.deepEqual(g.called, [0]);
    g.turns();
    assert.deepEqual(g.called, [0, 7]);
});

test("a hook that fails for one character goes on for the others, again and again it is off", () => {
    const g = game([hero, wolf], c => { if (c === wolf) throw new Error("no such memory"); });
    for (let i = 0; i < 4; ++i) { g.turns(); g.now.t += 300; }
    assert.equal(g.called.filter(i => i === 7).length, 3);
    assert.ok(g.off.has("oCNpc::ProcessNpc"));
    const s = game([hero], () => { throw new Error("the code runs too long"); });
    s.turns();
    assert.ok(s.off.has("oCNpc::ProcessNpc"), "too long: at once");
});

const external = (name, ...args) => [[name, T.FUNC, F.CONST | F.EXTERNAL, args.length, -1, 0, T.VOID], ...args.map((t, i) => [`${name}.PAR${i}`, t, 0, 1, -1, -1, T.VOID])];
test("the effects: the functions for the scripts call the ones of the engine", () => {
    const sc = new Script([...external("WLD_PLAYEFFECT", T.STRING, T.INSTANCE, T.INSTANCE, T.INT, T.INT, T.INT, T.INT), ...external("WLD_STOPEFFECT", T.STRING)], () => 0, new Uint8Array(0));
    assert.equal(effectScript(sc), "", "scripts without characters");
    const c = createCompiler(sc);
    assert.ok(c.compile([{ name: "GAME.D", text: "class C_NPC { var int id; }; instance WOLF(C_NPC) { id = 7; };" }], { merge: "error" }).ok);
    const r = c.compile([{ name: "UNION.D", text: effectScript(sc) }], { merge: "error" });
    assert.ok(r.ok, r.error);
    assert.equal(effectScript(sc), "", "only once");
    const got = [], m = machine(sc, { WLD_PLAYEFFECT: (...a) => { got.push(a); }, WLD_STOPEFFECT: n => { got.push([n]); } });
    m.call("UNION_PLAY_EFFECT", "VOB_BURN", hero, wolf);
    m.call("UNION_STOP_EFFECT", "VOB_BURN");
    assert.deepEqual(got, [["VOB_BURN", hero, wolf, 0, 0, 0, 0], ["VOB_BURN"]]);
});

test("the effects: the same one is not begun again at once, a few in a frame, none lasts for ever", () => {
    let t = 0;
    const got = [], fx = createEffects({ scripts: { symbol: () => ({}), call: (...a) => { got.push(a); } }, log() { }, clock: () => t });
    assert.equal(fx.play("vob_burn", hero, undefined), true);
    assert.deepEqual(got, [["UNION_PLAY_EFFECT", "VOB_BURN", hero, hero]]);
    assert.equal(fx.play("VOB_BURN", hero, hero), false);
    assert.equal(fx.play("VOB_BURN", undefined, hero), false);
    for (const n of ["A", "B", "C"]) assert.equal(fx.play(n, wolf, hero), true);
    assert.equal(fx.play("D", wolf, hero), false);
    fx.nextFrame();
    assert.equal(fx.play("D", wolf, hero), true);
    got.length = 0;
    t = 20000;
    fx.nextFrame();
    assert.deepEqual(got.map(a => a[0]), Array(5).fill("UNION_STOP_EFFECT"));
    // an old script without the functions
    const none = createEffects({ scripts: { symbol: () => null, call() { throw new Error("not here"); } }, log() { } });
    assert.equal(none.play("VOB_BURN", hero, hero), false);
});

for (const gothic of ["G2", "G1"]) test(`a plugin sends an animation and starts an effect, ${gothic}`, () => {
    const words = new Map(), texts = new Map(), at = new Map(), played = [], started = [];
    let next = 0x20000000;
    const u32 = (a, v) => v === undefined ? words.get(a) || 0 : void words.set(a, v >>> 0);
    const union = { version: 5, u32, i32: a => u32(a) | 0, f32() { }, alloc(n) { const a = next; next += (n + 15) & ~15; return a; }, free() { }, define: (a, how, fn) => at.set(a, fn), call: () => 0, allow() { } };
    const objects = createObjects({ union, gothic, engine: engines[gothic], game: {}, makeText: (p, t) => texts.set(p, t), textOf: p => texts.get(p) || "", symbol: () => null, weaponMode: () => 0, log() { }, sound: null, nameOf: () => "",
        effect: (...a) => { started.push(a); return true; } });
    objects.define();
    const { functions } = tables[gothic], L = SITES[gothic].objects, fn = (name, i = 0) => at.get(functions[name][i][0]);
    const c = { id: 5, serial: 5, valid: true, play: n => played.push(n) }, ptr = objects.npcObject(c), em = fn("zCVob::GetEM")(ptr, 0), message = 0x5000;
    u32(message, L.oCMsgConversation.vtable);
    u32(message + L.zCEventMessage.subType, 1);
    texts.set(message + L.oCMsgConversation.name, "T_STUMBLE");
    fn("zCEventManager::OnMessage")(em, message, 0);
    assert.deepEqual(played, ["T_STUMBLE"]);
    // another message, a message without an owner, no message
    u32(message + L.zCEventMessage.subType, 5);
    fn("zCEventManager::OnMessage")(em, message, 0);
    fn("zCEventManager::OnMessage")(77, message, 0);
    fn("zCEventManager::OnMessage")(em, 0, 0);
    assert.equal(played.length, 1);
    texts.set(0x6000, "SPELLFX_FEAR");
    const [byVob, byPlace] = functions["oCVisualFX::CreateAndPlay"].map((f, i) => fn("oCVisualFX::CreateAndPlay", i));
    assert.equal(byVob(0x6000, ptr, 0, 1, 0, 0, 0), 0);
    byPlace(0x6000, 0x7000, 0, 1, 0, 0, 0);
    assert.deepEqual(started, [["SPELLFX_FEAR", c, undefined]]);
    // the numbers of a damage are copied, the text gets its own memory
    const D = L.oSDamageDescriptor, from = 0x8000, to = 0x9000, FX = gothic === "G1" ? 0x68 : 0x6C;
    for (let i = 0; i < D.size; i += 4) u32(from + i, i + 1);
    texts.set(from + FX, "VOB_FIRE");
    assert.equal(fn("oCNpc::oSDamageDescriptor::operator=")(to, from), to);
    assert.equal(u32(to + D.fDamageTotal), D.fDamageTotal + 1);
    assert.equal(u32(to + D.size - 4), D.size - 3);
    assert.equal(u32(to + FX + 8), 0);
    assert.equal(texts.get(to + FX), "VOB_FIRE");
});

test("a small place that the scripts call for the whole world: the hero always, the others near him and within the time of a frame", () => {
    const at = SITES.G2.functions["oCNpc::RemoveOverlay"][0], places = new Map(), called = [], people = new Map(), now = { t: 1000 };
    const man = { id: 0, serial: 1, valid: true, isPlayer: true, health: 50, x: 0, y: 0, z: 0 };
    const near = { id: 7, serial: 2, valid: true, health: 20, x: 500, y: 0, z: 0 }, away = { id: 8, serial: 3, valid: true, health: 20, x: 9000, y: 0, z: 0 };
    let next = 0x5000;
    const union = { version: 6, isPatched: a => a === at, alloc: () => (next += 0x100), free() { }, u32: () => 0, i32: () => 0, str: () => "", ints: () => [], define() { },
        call(a, ptr) { called.push(people.get(ptr).id); now.t += 20; return 0; } };
    const npcObject = c => { const ptr = 0x1000 + c.id; people.set(ptr, c); return ptr; };
    const hooks = createHooks({ union, gothic: "G2", objects: { npcObject, paint: npcObject, collectOf() { }, collect() { }, inFrame: () => [], character: p => people.get(p), hasHero: () => true, player: () => man }, views: { hasWindow: () => false }, makeText() { }, setText() { }, textOf: () => "", answers: new Map(),
        watch: () => true, wrap: (name, fn) => { places.set(name, fn); return true; }, guarded: (place, value, fn) => fn(), log() { } });
    hooks.define(); hooks.refresh();
    const real = Date.now; Date.now = () => now.t;
    try {
        const ask = c => places.get("oCNpc::RemoveOverlay")(c, ["HUMANS_1HST1.MDS"], () => 1);
        assert.equal(ask(away), undefined, "the game does it alone");
        assert.deepEqual(called, []);
        ask(near); ask(near); ask(man);
        assert.deepEqual(called, [7, 0], "the time of the frame is over after the first one, the hero is asked all the same");
        hooks.nextFrame();
        ask(near);
        assert.deepEqual(called, [7, 0, 7]);
    } finally { Date.now = real; }
});

test("what the module asks of the screen is there (index.js)", () => {
    const read = name => fs.readFileSync(path.join(__dirname, "../../mods/union", name), "utf8");
    const display = /const display = \{([\s\S]*?)\n\};/.exec(read("index.js"))[1];
    const asked = new Set(["runtime.js", "views.js", "pointer.js"].flatMap(n => [...read(`lib/${n}`).matchAll(/\bdisplay\.(\w+)/g)].map(m => m[1])));
    assert.ok(asked.has("models"));
    for (const name of asked) assert.match(display, new RegExp(`\\b${name}\\b`), `display.${name}`);
});

for (const gothic of ["G2", "G1"]) test(`a mob has no model for the plugins, ${gothic}`, () => {
    const at = new Map(), union = { version: 5, u32: () => 0, i32: () => 0, f32() { }, alloc: () => 0x5000, free() { }, define: (a, how, fn) => at.set(a, fn), call: () => 0, allow() { } };
    createObjects({ union, gothic, engine: engines[gothic], game: {}, makeText() { }, textOf: () => "", symbol: () => null, weaponMode: () => 0, log() { }, sound: null, nameOf: () => "" }).define();
    for (const name of ["oCMOB::GetModel", "oCAniCtrl_Human::StopTurnAnis"]) assert.equal(at.get(tables[gothic].functions[name][0][0])(0x7000), 0, name);
});

test("one who fights the hero has a turn every 50 ms", () => {
    const g = game([hero, wolf], null, true, c => c === wolf);
    for (let i = 0; i < 24; ++i) { g.turns(); g.now.t += 25; }
    assert.equal(g.called.filter(i => i === 0).length, 6);
    assert.equal(g.called.filter(i => i === 7).length, 12);
});

test("one very long turn does not stop the others for seconds", () => {
    let first = true;
    const g = game([hero, wolf], (c, now) => { if (first) { first = false; now.t += 400; } });
    let frames = 0;
    while (!g.called.includes(7) && frames < 100) { g.turns(); g.now.t += 16; ++frames; }
    assert.ok(frames <= 12, `${frames} frames`);
});
