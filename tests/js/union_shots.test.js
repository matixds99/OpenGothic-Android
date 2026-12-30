// The shots and the spells of the game for the hooks of the plugins (mods/union/lib/shots.js, hooks.js) and the effects that a plugin plays
// at a place (scriptfx.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createShots } = require("../../mods/union/lib/shots.js");
const { createHooks } = require("../../mods/union/lib/hooks.js");
const { createEffects } = require("../../mods/union/lib/scriptfx.js");
const SITES = require("../../mods/union/lib/sites.js");

const G2 = SITES.G2, L = G2.objects, TRAFO = 0x3C;

/// a memory of 32-bit words, with texts beside it
function memory() {
    const words = new Map(), texts = new Map(), answers = new Map(), bits = new DataView(new ArrayBuffer(4));
    let next = 0x1000;
    const union = {
        version: 6, answers, isPatched: () => true, str: () => "", ints: () => [], free() { }, u16: () => 0,
        alloc(n) { const p = next; next += (n + 15) & ~15; return p; },
        u32(a, v) { if (v === undefined) return words.get(a) || 0; words.set(a, v >>> 0); return v; },
        i32: a => (words.get(a) || 0) | 0,
        f32(a, v) { if (v === undefined) { bits.setUint32(0, words.get(a) || 0); return bits.getFloat32(0); } bits.setFloat32(0, v); words.set(a, bits.getUint32(0)); return v; },
        define: (a, how, fn) => answers.set(a, fn), call: () => 0
    };
    return { union, makeText: (p, t) => { texts.set(p, t); return p; }, textOf: p => texts.get(p) || "" };
}

function shots(more = {}) {
    const m = memory(), item = m.union.alloc(0x800), people = new Map(), log = [], played = [];
    let fresh = 0;
    const objects = { trafo: TRAFO, itemObject: () => item, freshItem: () => { ++fresh; }, intoWorld() { }, character: p => people.get(p), inBox: () => [], ...more };
    const effects = { exists: n => n === "FX_BANG", play: (n, a, b) => played.push(["play", n, a, b]) > 0, playAt: (n, ...at) => played.push(["at", n, ...at]) > 0,
        stop: n => { played.push(["stop", n]); }, sound: (n, ...at) => played.push(["sound", n, ...at]) > 0 };
    const s = createShots({ union: m.union, gothic: "G2", objects, makeText: m.makeText, textOf: m.textOf, log: t => log.push(t), effects });
    return { ...m, s, item, people, played, log, fresh: () => fresh };
}

test("an arrow: its AI, its item with the place and the way, its body; every shot begins with a clean item", () => {
    const { s, union, item, fresh } = shots();
    const a = s.arrow("k", { instance: "ITRW_ARROW", count: 1 }, [10, 20, 30], [0, 0, 3000], 0x700, 0x800);
    assert.equal(union.u32(a.ai + L.oCAIArrow.owner), 0x700);
    assert.equal(union.u32(a.ai + L.oCAIArrow.targetNPC), 0x800);
    assert.equal(a.vob, item);
    assert.deepEqual([0x0C, 0x1C, 0x2C].map(o => union.f32(item + TRAFO + o)), [10, 20, 30]);
    assert.equal(union.f32(item + TRAFO + 0x20), -1, "the axis X is against the way");
    assert.deepEqual(s.velocity(a.body), [0, 0, 3000]);
    assert.equal(s.falls(a.body), true);
    union.u32(a.body + 0x100, 0);
    assert.equal(s.falls(a.body), false, "a hook has made it weightless");
    const b = s.arrow("k", { instance: "ITRW_ARROW", count: 1 }, [0, 0, 0], [3000, 0, 0], 0x700, 0);
    assert.equal(b.ai, a.ai);
    assert.equal(s.falls(b.body), true, "the next one falls again");
    assert.equal(union.u32(b.ai + L.oCAIArrow.targetNPC), 0);
    assert.equal(fresh(), 2);
    s.moves(b.vob);
    s.landed(b, true);
    assert.deepEqual(s.velocity(b.body), [0, 0, 0]);
    assert.equal(union.u32(b.ai + L.oCAIArrowBase.collisionOccured), 1);
    assert.equal(s.isStill(b.vob), false);
});

test("the report of a hit names the place, the one that is hit and the arrow", () => {
    const { s, union, item } = shots(), R = L.zCCollisionReport;
    const p = s.report("k", [1, 2, 3], item, 0x900), of = at => union.u32(union.u32(p + at) + L.zCCollisionObject.m_pvClientData);
    assert.deepEqual([0, 4, 8].map(i => union.f32(p + R.m_oContactPoint + i)), [1, 2, 3]);
    assert.equal(of(R.m_poCollObject0), 0x900);
    assert.equal(of(R.m_poCollObject1), item);
    assert.equal(union.u32(s.report("k", [0, 0, 0], item, 0) + R.m_poCollObject0), 0, "the world");
});

test("an effect of a plugin at a place: found by its parser, played once, ended once", () => {
    const { s, union, played, makeText } = shots(), E = G2.effects;
    s.define();
    assert.equal(s.isParser(union.u32(E.fxParser)), true);
    assert.notEqual(s.symbolOf("fx_bang"), 0);
    assert.equal(s.symbolOf("FX_NONE"), 0);
    const all = Object.entries(E.oCVisualFX), fn = start => union.answers.get(all.find(([n]) => n.startsWith(start))[1][0]);
    const self = 0x20000, vob = 0x21000, name = makeText(0x22000, "fx_bang");
    [5, 6, 7].forEach((v, i) => union.f32(vob + TRAFO + 0x0C + i * 16, v));
    fn("SetByScript(")(self, name);
    fn("SetOrigin(")(self, vob, 0);
    fn("Cast(")(self, 1); fn("Cast(")(self, 1);
    assert.deepEqual(played, [["at", "FX_BANG", 5, 6, 7]]);
    fn("Stop(")(self, 1); fn("Stop(")(self, 1);
    assert.deepEqual(played.slice(1), [["stop", "FX_BANG"]]);
});

test("scriptfx: an effect at a place asks the app; an older one has none", () => {
    const asked = [], logs = [], scripts = { call() { }, symbol: () => ({}) };
    const fx = createEffects({ scripts, log: t => logs.push(t), clock: () => 1000, visual: (...a) => { asked.push(a); return a[0] === "BANG"; } });
    assert.equal(fx.exists("BANG"), true);
    assert.equal(fx.exists("NONE"), false);
    asked.length = 0;
    assert.equal(fx.playAt("bang", 1, 2, 3), true);
    assert.equal(fx.playAt("bang", 1, 2, 3), false, "the same one in the same moment");
    assert.equal(fx.playAt("bang", NaN, 2, 3), false);
    assert.deepEqual(asked, [["BANG", 1, 2, 3]]);
    const old = createEffects({ scripts, log() { }, clock: () => 1000 });
    assert.equal(old.exists("BANG"), false);
    assert.equal(old.playAt("BANG", 1, 2, 3), false);
});

const NAMES = ["oCAIArrow::SetupAIVob", "oCAIArrow::CanThisCollideWith", "oCAIArrow::ReportCollisionToAI", "oCVisualFX::CanThisCollideWith", "oCNpc::GetNextEnemy", "oCNpc::OnDamage_Hit"];
/// the places of the game with a plugin whose hooks are `work(name, address of `this`, ...arguments)`
function game(work, hooked = NAMES, more = {}) {
    const m = memory(), at = new Map([...NAMES, ...hooked].map(n => [G2.functions[n][0], n])), places = new Map(), people = new Map(), log = [], calls = [], asked = [];
    const npcObject = c => { const ptr = 0x100000 + c.id * 0x1000; people.set(ptr, c); return ptr; };
    m.union.isPatched = a => hooked.includes(at.get(a));
    m.union.call = (a, ptr, ...rest) => { asked.push(at.get(a)); return (work(at.get(a), ptr, rest, { ...m, original: () => m.union.answers.get(a)(ptr, ...rest), people, npcObject }) || 0) | 0; };
    const objects = { npcObject, paint: npcObject, repaint() { }, collectOf() { }, inFrame: () => [], character: p => people.get(p), hasHero: () => true, player: () => null, heightOf: () => 180,
        trafo: TRAFO, itemObject: () => 0x300000, freshItem() { }, intoWorld() { }, inBox: () => [], listAround: () => [], byNumber: () => undefined,
        numberOf: c => !c ? 0 : c.isPlayer ? -2 : c.id, hit: () => null, settle() { }, settleAll() { }, forgetNew() { }, protectionOf: (p, i) => i === 3 ? 20 : 0,
        takeHealth: (p, v) => { people.get(p).health -= v; }, tell: (...a) => calls.push(a), ...more };
    const shot = createShots({ union: m.union, gothic: "G2", objects, makeText: m.makeText, textOf: m.textOf, log() { } });
    const hooks = createHooks({ union: m.union, gothic: "G2", objects, shots: shot, views: { hasWindow: () => false }, makeText: m.makeText, setText: m.makeText, textOf: m.textOf, answers: new Map(),
        watch: () => true, wrap: (name, fn) => { places.set(name, fn); return true; }, guarded: (place, value, fn) => fn(), log: t => log.push(t) });
    if (more.effects) shot.define();
    hooks.define(); hooks.refresh();
    return { ...m, hooks, log, calls, asked, npcObject, ask: (name, self, args, original) => places.get(name)(self, args, original) };
}
const wolf = () => ({ id: 2, serial: 2, valid: true, name: "Wolf", health: 200, x: 0, y: 0, z: 1000 });
const hero = () => ({ id: 1, serial: 1, valid: true, isPlayer: true, name: "Hero", health: 100, x: 0, y: 0, z: 0 });
const ARROW = { instance: "ITRW_ARROW", count: 1 };

test("SetupAIVob: the hook changes the flight, or leaves the one of the game", () => {
    let given = null;
    const flight = work => { given = null; game(work).ask("oCAIArrow::SetupAIVob", wolf(), [ARROW, hero(), 0, 0, -3000, 1], a => { given = a; return 1; }); return given; };
    assert.deepEqual(flight((n, p, a, { original }) => original()).slice(2), [0, 0, -3000, 1]);
    const straight = flight((n, p, a, { union, original }) => {
        original();
        const body = union.u32(a[0] + L.zCVob.rigidBody);
        union.f32(body + L.zCRigidBody.v + 8, -3600);
        union.u32(body + 0x100, 0);
        return 0;
    });
    assert.equal(straight[4], -3600);
    assert.equal(straight[5], 0, "it does not fall");
    assert.ok(straight[3] > 0, "to the middle of the target, not to its feet");
});

test("CanThisCollideWith: a no of the hook, kept only for the same target and the same spell", t => {
    t.mock.timers.enable({ apis: ["Date"], now: 1e12 });      // a busy computer is no reason to pass over a hook (3 ms of a frame)
    const h = hero(), w = wolf(), other = { ...wolf(), id: 3, serial: 3 };
    const g = game((n, p, a, { union, npcObject, original }) => n.startsWith("oCAIArrow") ? union.u32(p + L.oCAIArrow.targetNPC) === a[0] ? original() : 0 : original());
    assert.equal(g.ask("oCAIArrow::CanThisCollideWith", w, ["ITRW_ARROW", h, h], () => 1), 1);
    assert.equal(g.ask("oCAIArrow::CanThisCollideWith", w, ["ITRW_ARROW", h, other], () => 1), 0);
    g.asked.length = 0;
    g.ask("oCVisualFX::CanThisCollideWith", w, ["FX_A", h, 5], () => 1); g.ask("oCVisualFX::CanThisCollideWith", w, ["FX_A", h, 5], () => 1);
    assert.equal(g.asked.length, 1, "the same question");
    g.ask("oCVisualFX::CanThisCollideWith", w, ["FX_B", h, 5], () => 1);
    assert.equal(g.asked.length, 2);
});

test("GetNextEnemy: the number of the character that the hook gives", () => {
    const h = hero(), w = wolf();
    assert.equal(game((n, p, a, { npcObject }) => npcObject(h)).ask("oCNpc::GetNextEnemy", w, [], () => 0), -2);
    assert.equal(game(() => 0).ask("oCNpc::GetNextEnemy", w, [], () => 5), 0);
});

test("a blow that a plugin gives itself: the hooks of the hit take it, without them the protection counts; the victim feels it", () => {
    const D = L.oSDamageDescriptor, h = hero();
    const blow = (g, victim) => {
        const d = g.union.alloc(D.size);
        g.union.u32(d + D.pNpcAttacker, g.npcObject(h));
        g.union.u32(d + D.aryDamage + 12, 104);
        g.hooks.blow(g.npcObject(victim), d);
    };
    const w = wolf(), a = game((n, p, args, { people }) => { people.get(p).health -= 10; return 0; });
    blow(a, w);
    assert.equal(w.health, 190);
    assert.deepEqual(a.calls.map(c => c[0]), ["UNION_SINGLE_PERC"]);
    const v = wolf(), b = game(() => 0, NAMES.slice(0, 5));
    blow(b, v);
    assert.equal(v.health, 200 - 84);
    const dead = { ...wolf(), dead: true };
    blow(b, dead);
    assert.equal(dead.health, 200);
});

test("the music of a plugin: its length, it is heard everywhere, all the sounds end, the music of the zones comes back", () => {
    const m = memory(), did = [], E = G2.effects, at = (cls, name) => m.union.answers.get(Object.entries(E[cls]).find(([k]) => k.startsWith(`${name}(`))[1][0]);
    const effects = { exists: () => false, play: () => false, playAt: () => false, stop() { }, sound: () => true, length: n => ({ LOUD: 95000, CLICK: 300, WRONG: 418293516383000 })[n] || 0, everywhere: n => did.push(n) > 0, silence: () => { did.push("silence"); }, zones: on => { did.push(on); } };
    const s = createShots({ union: m.union, gothic: "G2", objects: { trafo: TRAFO, character: () => undefined, inBox: () => [] }, makeText: m.makeText, textOf: m.textOf, log() { }, effects });
    s.define();
    const sound = at("zCSndSys_MSS", "LoadSoundFX")(0, m.makeText(m.union.alloc(0x14), "Loud"));
    assert.equal(m.union.u32(sound), L.zCSndFX_MSS.vtable);
    assert.equal(at("zCSndFX_MSS", "GetPlayingTimeMSEC")(sound), 95000);
    // the program has counted it wrong
    assert.equal(at("zCSndFX_MSS", "GetPlayingTimeMSEC")(at("zCSndSys_MSS", "LoadSoundFX")(0, m.makeText(m.union.alloc(0x14), "Wrong"))), 180000);
    assert.equal(s.playEverywhere("Loud"), true);
    at("zCSndSys_MSS", "StopAllSounds")(0);
    assert.deepEqual(did, ["LOUD", "silence"]);
    s.clear();
    assert.deepEqual(did.slice(2), [true], "nothing plays, only the zones");
    s.playEverywhere("loud"); s.clear();
    assert.deepEqual(did.slice(3), ["LOUD", "silence", true]);
    did.length = 0;
    assert.equal(s.playEverywhere("NOT_THERE"), true);
    assert.deepEqual(did, [true], "no such music: the one of the zones is not left off");
});

test("a projectile of a plugin flies with its damage, from its place to the other one", () => {
    const flown = [], g = shots(), E = G2.effects.oCVisualFX, m = memory(), hero = {}, boss = {};
    const people = new Map([[0x5000, boss], [0x6000, hero]]), played = [];
    const effects = { exists: () => true, play: (...a) => played.push(a) > 0, playAt: () => true, stop() { }, sound: () => true, fly: f => flown.push(f) > 0 };
    const s = createShots({ union: m.union, gothic: "G2", objects: { trafo: TRAFO, character: p => people.get(p), inBox: () => [] }, makeText: m.makeText, textOf: m.textOf, log() { }, effects });
    s.define();
    const call = (name, ...a) => m.union.answers.get(Object.entries(E).find(([k]) => k.startsWith(name))[1][0])(...a), fx = 0x9000, bits = new DataView(new ArrayBuffer(4));
    const put = (vob, ...at) => at.forEach((v, i) => m.union.f32(vob + TRAFO + 0xC + i * 0x10, v));
    put(0x5000, 0, 0, 0); put(0x6000, 700, 0, 0); put(0x7000, 0, 100, 0); put(0x8000, 0, 100, 900);
    bits.setFloat32(0, 40);
    call("SetByScript(", fx, m.makeText(0x100, "SPELLFX_X")); call("SetIsProjectile(", fx, 1); call("SetDamage(", fx, bits.getUint32(0)); call("SetDamageType(", fx, 8);
    call("Init(zCVob const*,zCVob", fx, 0x5000, 0x8000, 0); call("SetOrigin(", fx, 0x7000, 0); call("Cast(", fx, 1);
    const { done, ...f } = flown[0];
    assert.deepEqual(f, { name: "SPELLFX_X", from: [0, 100, 0], to: [0, 100, 900], owner: 0x5000, damage: 40, kind: 8, spell: 0 });
    assert.equal(call("IsFinished(", fx), 0); done(); assert.equal(call("IsFinished(", fx), 1);
    assert.equal(s.launch("spellfx_x", 0x5000, 0x6000, 30, 8), true);
    assert.deepEqual(flown[1].to, [700, 0, 0]);
    // without the sign of a projectile and a damage it is played as before
    call("SetByScript(", fx, m.makeText(0x100, "SPELLFX_GLOW")); call("Init(zCVob const*,zCVob", fx, 0x5000, 0x6000, 0); call("Cast(", fx, 1);
    assert.deepEqual([flown.length, played.length], [2, 1]);
});

test("a plugin puts a rune on in the spell book of the engine and marks it: the game puts it on, once, and takes it off", () => {
    let active = 0, does = "mark";
    const rune = { instance: "ITRU_X", count: 1 }, g = game((n, p, a, { original }) => { if (does === "mark") active ^= 1; else if (does === "original") { original(); active ^= 1; } return 0; }, ["oCNpc::Equip"], { isActive: () => active === 1 });
    let ran = 0;
    const equip = () => { ran = 0; g.ask("oCNpc::Equip", hero(), [rune], () => { ++ran; return 0; }); return ran; };
    assert.equal(equip(), 1, "put on");
    assert.equal(equip(), 1, "taken off");
    does = "original"; assert.equal(equip(), 1, "the hook has asked the game itself");
    does = "nothing"; assert.equal(equip(), 0, "the plugin does not allow it");
});

test("SetCollisionEnabled: the class of the collision that the hook gives is the answer, how far the blast goes; without one it is the original", () => {
    const NAME = "oCVisualFX::SetCollisionEnabled", { box, projectile } = G2.effects.collision, setClass = G2.functions["zCVob::SetCollisionClass"][0], typeOf = G2.effects.oCVisualFX && 0x48A180;
    const h = hero(), seen = [];
    const ask = (work, fx = "FX_SPREAD", own = 0) => { let ran = 0; const g = game(work, [NAME], { effects: true }); return [g.ask(NAME, h, [fx, 1, 24], () => { ++ran; return own; }), ran]; };
    const giving = cls => (n, p, a, { union }) => { seen.push([a[0], union.u32(p + L.zCVob.visual) !== 0, typeOf ? union.answers.get(typeOf)(p) : null]); union.answers.get(setClass)(p, cls); return 0; };
    assert.deepEqual(ask(giving(box)), [600, 0]);
    assert.deepEqual(ask(giving(projectile)), [0, 0]);
    ask(giving(box), "FX_BALL");
    assert.deepEqual(seen.map(s => s.slice(0, 2)), [[1, true], [1, true], [1, true]], "it is on, and the effect has a picture");
    if (typeOf) assert.deepEqual(seen.map(s => s[2]), [0, 0, 24], "a blast has no number of a spell, as in the original");
    assert.deepEqual(ask((n, p, a, { original }) => original()), [600, 1], "the hook leaves it to the original: a blast");
    assert.deepEqual([ask(() => 0)[0], ask(() => 0, "FX_BALL")[0]], [600, 0], "the hook has not said anything");
});

test("the hit of a spell: its effect and its level for the hooks, in an older program nothing new", () => {
    const D = L.oSDamageDescriptor, h = hero(), seen = [];
    const g = game((n, p, a, { union, textOf }) => {
        const fx = union.u32(a[0] + D.pFXHit);
        seen.push([fx !== 0 && textOf(fx + L.oCVisualFX.fxName), union.u32(a[0] + D.nSpellID), union.u32(a[0] + D.nSpellLevel), (union.u32(a[0] + D.dwFieldsValid) & 16) !== 0]);
        return 0;
    });
    const hit = (spell, ...more) => g.ask("oCNpc::OnDamage_Hit", wolf(), [h, 0, 0, 0, 90, 0, 0, 0, 0, spell, 0, 8, ...more], () => 0);
    hit(24, 0, "", "FX_BALL", 3); hit(24, 0, "", "FX_BALL_SPREAD", 2); hit(24); hit(0, 0, "", "", 1);
    assert.deepEqual(seen, [["FX_BALL", 24, 3, true], ["FX_BALL_SPREAD", 0, 2, true], [false, 24, 1, false], [false, 0, 1, false]]);
});
