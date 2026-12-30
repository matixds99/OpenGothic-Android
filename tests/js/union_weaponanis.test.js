// The styles of fighting of a plugin: it looks at the state of a character (oCNpc_States), at the animation that runs in its model, takes
// the overlays off and puts one on, and plays animations by their name, number or object
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createObjects } = require("../../mods/union/lib/objects.js");
const tables = require("../../mods/union/lib/tables.js");
const engines = require("../../mods/union/lib/engines.js");

const STATES = { ZS_ATTACK: 77, ZS_MM_ATTACK: 78 };

function world(gothic, script = () => undefined) {
    const N = tables[gothic].fields.oCNpc, words = new Map(), texts = new Map(), at = new Map(), log = [];
    let next = 0x20000000, name = 0x7000;
    const u32 = (a, v) => v === undefined ? words.get(a) || 0 : void words.set(a, v >>> 0), i32 = a => u32(a) | 0;
    const f = new DataView(new ArrayBuffer(4)), f32 = (a, v) => { if (v === undefined) { f.setUint32(0, u32(a)); return f.getFloat32(0); } f.setFloat32(0, v); u32(a, f.getUint32(0)); };
    const union = { version: 6, u32, i32, f32, u16: () => 0, str: () => "", ints: (a, n) => Array.from({ length: n }, (_, i) => i32(a + i * 4)), alloc(n) { const a = next; next += (n + 15) & ~15; return a; }, free() { }, allow() { },
        define: (a, how, fn) => at.set(a, fn), isPatched: () => false, call: () => 0 };
    const objects = createObjects({ union, gothic, engine: engines[gothic], game: {}, makeText: (p, t) => texts.set(p, t), textOf: p => texts.get(p) || "", setText: (p, t) => texts.set(p, t),
        symbol: n => STATES[n] === undefined ? null : { index: STATES[n] }, weaponMode: () => 0, log: t => log.push(t), sound() { }, nameOf: () => "", script, particles: () => 1 });
    objects.define();
    const fn = (n, part = "") => at.get(tables[gothic].functions[n].find(e => e[2].includes(part))[0]);
    const text = t => { name += 0x20; texts.set(name, t); return name; };
    return { N, u32, i32, f32, texts, objects, fn, log, text };
}
function person(id, more) {
    const c = { serial: id, id, valid: true, name: `P${id}`, x: 0, y: 0, z: 0, rotation: 90, armor: "", weaponItem: "", rangedItem: "", weaponState: 2, health: 100, maxHealth: 100, mana: 10, maxMana: 10, setHealth() { }, setMana() { },
        state: "", overlays: [], done: [], now: [], animation() { return c.now; }, play(n) { c.done.push(n); return true; }, addOverlay(n) { c.done.push(`+${n}`); c.overlays.push(n); return true; },
        removeOverlay(n) { c.done.push(`-${n}`); c.overlays = c.overlays.filter(o => o !== n); }, ...more };
    return c;
}

for (const gothic of ["G2", "G1"]) {
    test(`the state of a character as oCNpc_States has it, ${gothic}`, () => {
        const g = world(gothic), c = person(1, { state: "ZS_MM_ATTACK" }), ptr = g.objects.npcObject(c), s = ptr + g.N.state;
        const read = () => [g.u32(s + 0x34), g.i32(s + 0x1C), g.i32(s + 0x50), g.texts.get(s + 0x38)];
        g.objects.paint(c, false);
        assert.deepEqual(read(), [1, 78, -1, "ZS_MM_ATTACK"]);
        assert.equal(g.u32(s + 0x18), ptr);
        c.state = "";
        g.objects.refresh(); g.objects.paint(c, false);
        assert.equal(g.u32(s + 0x34), 0, "no state");
        c.state = "ZS_UNKNOWN";
        g.objects.refresh(); g.objects.paint(c, false);
        assert.equal(g.u32(s + 0x34), 0, "a function that the scripts do not have");
    });

    test(`the animation that runs now is in the model, ${gothic}`, () => {
        const g = world(gothic), c = person(1, { now: [["S_1HRUN", 1000], ["R_EYESBLINK", 40]] }), ptr = g.objects.paint(c, false);
        const model = g.fn("oCNpc::GetModel")(ptr), first = g.u32(model + 0x38), ani = g.u32(first);
        assert.equal(g.u32(model + 0x34), 2);
        assert.equal(g.texts.get(ani + 0x24), "S_1HRUN");
        assert.deepEqual([g.u32(ani + 0x6C), g.u32(g.u32(g.u32(model + 0x3C)) + 0x6C)], [1, 2], "the body is on the layer 1");
        assert.equal(g.u32(first + 0x1C), 0, "it does not fade out");
        assert.equal(g.f32(first + 0x0C), 25);
    });

    test(`a plugin plays an animation by its name, number and object, ${gothic}`, () => {
        const g = world(gothic), c = person(1, { now: [["S_RUN", 0]] }), ptr = g.objects.paint(c, false), model = g.fn("oCNpc::GetModel")(ptr);
        const number = g.fn("zCModel::GetAniIDFromAniName")(model, g.text("T_1HATTACKL")), ani = g.fn("zCModel::GetAniFromAniID")(model, number);
        g.fn("zCModel::StartAni", "zSTRING")(model, g.text("t_dontknow"), 0);
        g.fn("zCModel::StartAni", "(int,")(model, number, 0);
        g.fn("zCModel::StartAni", "(zCModelAni *,")(model, ani, 0);
        assert.deepEqual(c.done, ["T_DONTKNOW", "T_1HATTACKL", "T_1HATTACKL"]);
        // one that runs is not begun again, unless the plugin wants it
        g.fn("zCModel::StartAni", "zSTRING")(model, g.text("S_RUN"), 0);
        assert.equal(c.done.length, 3);
        g.fn("zCModel::StartAni", "zSTRING")(model, g.text("S_RUN"), 2);
        assert.equal(c.done.length, 4);
        // the hook of a message of the AI: the game does the work of the message, with its own animations
        assert.equal(g.objects.inMessage(() => { g.fn("zCModel::StartAni", "(int,")(model, number, 2); return 5; }), 5);
        assert.equal(c.done.length, 4);
        assert.throws(() => g.objects.inMessage(() => { throw new Error("x"); }));
        g.fn("zCModel::StartAni", "(int,")(model, number, 2);
        assert.equal(c.done.length, 5, "after the hook it plays again");
        assert.equal(g.log.filter(t => t.startsWith("[ani]") && t.includes("T_1HATTACKL")).length, 1, "one line for a name");
    });

    test(`only the style that he has is taken off, ${gothic}`, () => {
        const g = world(gothic), c = person(1, { overlays: ["HUMANS_1HST1.MDS"] }), ptr = g.objects.paint(c, false);
        for (const n of ["Humans_Rapier_ST3.mds", "humans_1hST1.mds", "Shield.MDS"]) g.fn("oCNpc::RemoveOverlay")(ptr, g.text(n));
        assert.deepEqual(c.done, ["-humans_1hST1.mds"]);
    });
}

for (const gothic of ["G2", "G1"]) test(`a plugin ends an animation, a line, and the work at a mob, ${gothic}`, () => {
    const g = world(gothic), ended = [], c = person(1, { now: [["S_FIRE_VICTIM", 0], ["T_1HATTACKL", 0]], stopAnimation: n => ended.push(n), quiet: 0, stopSpeaking() { ++c.quiet; return true; } });
    const ptr = g.objects.npcObject(c), model = g.fn("oCNpc::GetModel")(ptr), end = (n, how = "(int)", what = "zCModel::StopAni") => {
        const number = g.fn("zCModel::GetAniIDFromAniName")(model, g.text(n));
        return g.fn(what, how)(model, how === "(int)" ? number : g.fn("zCModel::GetAniFromAniID")(model, number));
    };
    end("S_FIRE_VICTIM"); end("T_1HATTACKL", "(zCModelAni *)", "zCModel::FadeOutAni"); end("S_RUN");
    assert.deepEqual(ended.splice(0), ["S_FIRE_VICTIM", "T_1HATTACKL"], "what it does not play is left");
    g.objects.inMessage(() => end("T_1HATTACKL")); g.objects.atWork(() => end("T_1HATTACKL")); g.objects.byGame(null, () => end("T_1HATTACKL"));
    c.dead = true; end("S_FIRE_VICTIM"); c.dead = false;
    assert.deepEqual(ended, [], "the game ends its own blow, the dead stay as they are");
    g.fn("oCNpc::StopAllVoices")(ptr); g.objects.atWork(() => g.fn("oCNpc::StopRunningOU")(ptr));
    assert.equal(c.quiet, 2, "a hit ends a line too");
    delete c.stopSpeaking; assert.equal(g.fn("oCNpc::StopAllVoices")(ptr), 0);
});

test("a plugin takes the hero off a shrine, not in a hook of the mob", () => {
    const calls = [], c = person(1, { compatibilityState: { mob: "SHRINE" } });
    const g = world("G2", (...a) => { calls.push(a); }), ptr = g.objects.npcObject(c), leave = mob => g.fn("oCNpc::SetInteractMob")(ptr, mob);
    leave(0x500); g.objects.atWork(() => leave(0));
    assert.deepEqual(calls, []);
    leave(0); leave(0);
    assert.deepEqual(calls, [["UNION_STAND_UP", c]], "once");
    c.compatibilityState.mob = ""; leave(0);
    assert.equal(calls.length, 1);
    for (const n of ["oCNpc::KillActiveSpells", "oCMobInter::Reset", "oCAniCtrl_Human::HitInterrupt"]) assert.equal(g.fn(n)(ptr), 0);
    assert.ok(!g.log.some(t => /not done here/.test(t)));
});
