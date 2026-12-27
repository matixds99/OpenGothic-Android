// The summoned creatures go when the hero becomes a creature, goes to another part of the world or loads a savegame (mods/union/lib/summons.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createSummons, summonScript } = require("../../mods/union/lib/summons.js");
const { Script, createCompiler } = require("../../mods/union/lib/compiler.js");
const { machine } = require("./daedalus_machine.js");

const ID = 13771;
function game({ id = ID } = {}) {
    let all = [];
    const h = { guild: 1, instance: "PC_HERO", isPlayer: true }, forgot = [], said = [];
    const add = (instance, { summoned = ID, guild = 40, dead = false } = {}) => { const c = { instance, guild, dead, aiVar: i => i === 91 ? summoned : 0, remove() { all = all.filter(x => x !== c); } }; all.push(c); return c; };
    const s = createSummons({ around: r => r >= 1e6 ? [...all] : [], variable: n => n === "RX_SUMMON_ID" ? id : null, hero: () => h, humans: () => 16, forget: p => forgot.push(p), log: t => said.push(t) });
    return { h, add, s, forgot, said, names: () => all.map(c => c.instance), run(ms, free = true) { for (let i = 0; i < ms; i += 20) s.tick(20, free); } };
}
const crowd = g => { g.add("SUMMONED_GOLEM"); g.add("PET_JINA"); g.add("NIXDOG"); g.add("GHOST_CENT_INT"); g.add("HERO_TOTEM_VOB"); g.add("WISP_DETECTOR"); g.add("WOLF", { summoned: 0 }); g.add("SKELETON", { dead: true }); g.add("SLD_800_LEE", { guild: 5 }); };
const OTHERS = ["NIXDOG", "GHOST_CENT_INT", "WISP_DETECTOR", "WOLF", "SKELETON", "SLD_800_LEE"];

test("another part of the world and a savegame: the creatures that are there go, the scripts forget the ones left behind", () => {
    const g = game(); crowd(g); g.s.enter();
    g.run(100, false); assert.equal(g.names().length, 9, "not while everything stands still");
    g.run(20); assert.deepEqual(g.names(), OTHERS);
    assert.deepEqual([g.forgot, g.said.length], [[1], 1]);
    // one that is summoned afterwards stays
    g.add("SUMMONED_GOLEM"); g.run(2000); assert.ok(g.names().includes("SUMMONED_GOLEM"));
    const empty = game(); empty.s.enter(); empty.run(20); assert.deepEqual([empty.forgot, empty.said], [[1], []], "the creatures are in the world that he has left");
});

test("the hero becomes a creature: the plugin has a moment, then they go; not when he is himself again", () => {
    const g = game(); g.s.enter(); g.run(100); g.forgot.length = 0; crowd(g);
    Object.assign(g.h, { guild: 25, instance: "WOLF" });
    g.run(200); assert.equal(g.names().length, 9);
    g.run(200); assert.deepEqual(g.names(), ["NIXDOG", "GHOST_CENT_INT", "HERO_TOTEM_VOB", "WISP_DETECTOR", "WOLF", "SKELETON", "SLD_800_LEE"]);
    assert.deepEqual(g.forgot, [1]);
    g.add("SUMMONED_GOLEM"); Object.assign(g.h, { guild: 1, instance: "PC_HERO" }); g.run(1000);
    assert.ok(g.names().includes("SUMMONED_GOLEM"));
    // a savegame of a hero who is a creature is no transformation
    const wolf = game(); Object.assign(wolf.h, { guild: 25, instance: "WOLF" }); wolf.s.enter(); wolf.run(20); wolf.add("SUMMONED_GOLEM"); wolf.run(1000); assert.deepEqual(wolf.names(), ["SUMMONED_GOLEM"]);
});

test("a game without RX_SUMMON_ID: nothing is done", () => {
    const g = game({ id: null }); crowd(g); g.s.enter(); g.run(500);
    Object.assign(g.h, { guild: 25, instance: "WOLF" }); g.run(500);
    assert.deepEqual([g.names().length, g.forgot], [9, []]);
});

test("the function of the scripts: it has only the variables that are there, never a constant", () => {
    const make = text => { const sc = new Script([], () => 0, new Uint8Array(0)), c = createCompiler(sc); assert.ok(c.compile([{ name: "GAME.D", text }], { merge: "error" }).ok); return [sc, c]; };
    const [none] = make("var int CraitIsUp;"); assert.equal(summonScript(none), "");
    const [sc, c] = make("const int RX_SUMMON_ID = 13771; var int RX_SummonCount; var int CraitIsUp; var int JinaWolfIsUp; const int DarkPetIsUp = 1; var int DSnapperIsUp[2]; func void SET() { RX_SummonCount = 3; CraitIsUp = 1; JinaWolfIsUp = 1; }; func int GET() { return RX_SummonCount * 100 + CraitIsUp * 10 + JinaWolfIsUp; };");
    const text = summonScript(sc), r = c.compile([{ name: "UNION.D", text }], { merge: "error" });
    assert.ok(r.ok, r.error); assert.ok(!/DARKPET|DSNAPPER|SKELETON/.test(text));
    assert.equal(summonScript(sc), "", "only once");
    const m = machine(sc);
    m.call("SET"); assert.equal(m.call("GET"), 311);
    m.call("UNION_NO_SUMMONS", 0); assert.equal(m.call("GET"), 1, "the button does not send Jina away");
    m.call("UNION_NO_SUMMONS", 1); assert.equal(m.call("GET"), 0);
});
