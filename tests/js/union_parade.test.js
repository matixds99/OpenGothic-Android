// A blow that meets a parade (oCAniCtrl_Human::CanParade, StartParadeEffects): the plugin looks through the animations of the model, and the
// particles that a plugin makes itself
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createObjects } = require("../../mods/union/lib/objects.js");
const { createHooks } = require("../../mods/union/lib/hooks.js");
const SITES = require("../../mods/union/lib/sites.js");
const tables = require("../../mods/union/lib/tables.js");
const engines = require("../../mods/union/lib/engines.js");

const PARADE = "oCAniCtrl_Human::CanParade", SPARKS = "oCAniCtrl_Human::StartParadeEffects";

function world(gothic, hook) {
    const N = tables[gothic].fields.oCNpc, C = tables[gothic].fields.oCAniCtrl_Human, words = new Map(), texts = new Map(), at = new Map(), log = [], clouds = [], places = new Map();
    const sites = new Map([PARADE, SPARKS].map(n => [SITES[gothic].functions[n][0], n]));
    let next = 0x20000000;
    const u32 = (a, v) => v === undefined ? words.get(a) || 0 : void words.set(a, v >>> 0), i32 = a => u32(a) | 0;
    const f = new DataView(new ArrayBuffer(4)), f32 = (a, v) => { if (v === undefined) { f.setUint32(0, u32(a)); return f.getFloat32(0); } f.setFloat32(0, v); u32(a, f.getUint32(0)); };
    const union = { version: 6, u32, i32, f32, u16: () => 0, str: () => "", ints: (a, n) => Array.from({ length: n }, (_, i) => i32(a + i * 4)), alloc(n) { const a = next; next += (n + 15) & ~15; return a; }, free() { }, allow() { },
        define: (a, how, fn) => at.set(a, fn), isPatched: a => sites.has(a), call: (a, ...rest) => sites.has(a) ? hook(sites.get(a), w, ...rest) | 0 : 0 };
    const objects = createObjects({ union, gothic, engine: engines[gothic], game: {}, makeText: (p, t) => texts.set(p, t), textOf: p => texts.get(p) || "", setText: (p, t) => texts.set(p, t), symbol: () => null, weaponMode: () => 0,
        log: t => log.push(t), sound() { }, nameOf: () => "", script: () => undefined, particles: (...a) => { clouds.push(a); return 1; } });
    objects.define();
    const hooks = createHooks({ union, gothic, objects, views: { hasWindow: () => false }, makeText() { }, setText() { }, textOf: () => "", answers: new Map(), originalReach: () => false,
        watch: () => true, wrap: (n, fn) => { places.set(n, fn); return true; }, guarded: (place, value, fn) => fn(), log: t => log.push(t) });
    hooks.define(); hooks.refresh();
    const fn = (name, part = "") => at.get(tables[gothic].functions[name].find(e => e[2].includes(part))[0]);
    // as oCAniCtrl_Human::IsParadeRunning: [name, frame] of every animation of the model
    const playing = ctrl => { const m = u32(ctrl + C.model); return m === 0 ? null : Array.from({ length: u32(m + 0x34) }, (_, i) => { const a = u32(m + 0x38 + i * 4); return [texts.get(u32(a) + 0x24), Math.round(f32(a + 0x0C) * 10) / 10]; }); };
    const w = { N, u32, f32, texts, objects, fn, at, clouds, log, playing, original: (name, ...a) => at.get(SITES[gothic].functions[name][0])(...a), ask: (name, self, other, original) => places.get(name)(self, [other], original) };
    return w;
}
const person = (id, animations) => ({ serial: id, id, valid: true, name: `${id}`, x: 0, y: 0, z: 0, rotation: 90, armor: "", weaponItem: "", rangedItem: "", weaponState: 2, health: 100, maxHealth: 100, mana: 10, maxMana: 10, setHealth() { }, setMana() { }, animation: () => animations });

for (const gothic of ["G2", "G1"]) {
    test(`the plugin sees the parade of the one who is struck, ${gothic}`, () => {
        const seen = [], man = person(1, [["S_1HRUN", 4000], ["T_1HPARADE_0", 100]]), foe = person(2, [["S_1HATTACK", 200]]);
        const g = world(gothic, (name, w, ctrl, other) => {
            seen.push([name, w.playing(ctrl), w.playing(w.u32(other + w.N.anictrl)), w.playing(w.u32(other + w.N.human_ai))]);
            return name === PARADE ? w.original(name, ctrl, other) : 0;
        });
        const parade = [["S_1HRUN", 100], ["T_1HPARADE_0", 2.5]], attack = [["S_1HATTACK", 5]];
        assert.equal(g.ask(PARADE, man, foe, () => 1), 1, "the original of the hook is the game");
        assert.equal(g.ask(PARADE, man, foe, () => 0), 0);
        assert.deepEqual(seen[0], [PARADE, parade, attack, attack]);
        // the sparks are of the one who strikes, the hook looks at the other one
        assert.equal(g.ask(SPARKS, foe, man, () => assert.fail("the plugin has its own sparks")), 0);
        assert.deepEqual(seen[2], [SPARKS, attack, parade, parade]);
        // the model keeps the animations of now for the other hooks (GetModel reads them again in every frame)
        assert.deepEqual(g.playing(g.u32(g.objects.npcObject(man) + g.N.anictrl)), parade);
    });

    test(`the particles of a plugin are played at the place of their vob, ${gothic}`, () => {
        const g = world(gothic, () => 0), man = { ...person(1, []), x: 100, y: 20, z: 300 }, ptr = g.objects.paint(man, false), name = 0x7000, vob = 0x8000, mat = 0x9000, pos = 0xA000;
        g.texts.set(name, "ZS_RIGHTHAND");
        const node = g.fn("zCModel::SearchNode")(g.fn("oCNpc::GetModel")(ptr), name);
        assert.notEqual(node, 0);
        g.fn("zCVob::GetTrafoModelNodeToWorld", "NodeInst")(ptr, mat, node);
        [0x0C, 0x1C, 0x2C].forEach((o, i) => g.f32(pos + i * 4, g.f32(mat + o)));
        g.texts.set(name, "Sparks_1");
        const cloud = g.fn("zCParticleFX::Load")(name);
        g.fn("zCVob::SetPositionWorld")(vob, pos);
        g.fn("zCVob::SetVisual")(vob, cloud);
        g.fn("zCParticleFX::CreateParticles")(cloud);
        g.fn("zCParticleFX::CreateParticles")(cloud);
        assert.equal(g.clouds.length, 1, "once for a vob");
        assert.deepEqual(g.clouds[0].map(v => typeof v === "number" ? Math.round(v) : v), ["SPARKS_1", 100, 130, 345]);
        g.texts.set(name, "BIP01 TAIL");
        assert.equal(g.fn("zCModel::SearchNode")(g.fn("oCNpc::GetModel")(ptr), name), 0, "a node that is not known");
    });
}
