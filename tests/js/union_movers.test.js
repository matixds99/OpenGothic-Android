// Who goes with a boat or a lift (mods/union/lib/movers.js) and what the original engine does another way (mods/union/lib/engineways.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createMovers, standsOn } = require("../../mods/union/lib/movers.js");
const { createEngineWays } = require("../../mods/union/lib/engineways.js");
const { createPlaces } = require("../../mods/union/lib/places.js");

const NAMES = ["zCMover::StartMovingToKey", "oCNpc::BeamTo", "zCTrigger::OnTouch", "oCNpc::GetDistToWP", "oCNpc::CollectFocusVob", "oCGame::ChangeLevel", "oCGame::EnterWorld", "oCNpc::CanBeTalkedTo"];
function placesOf(names = NAMES) {
    const wrapped = {};
    const at = createPlaces({ list: () => names.map(name => ({ name })), wrap: (n, f) => { wrapped[n] = f; } });
    return { at, ask: (name, self, args, original = () => 0) => wrapped[name] === undefined ? original() : (r => r === undefined ? original() : r)(wrapped[name](self, args, original)) };
}
const person = (id, x, y, z, more = {}) => ({ id, name: `n${id}`, instance: `N${id}`, isPlayer: false, dead: false, unconscious: false, rotation: 0, x, y, z, vars: {}, left: [],
    aiVar(i) { return this.vars[i] || 0; }, setPosition(a, b, c) { this.x = a; this.y = b; this.z = c; }, leavePoint(d) { this.left.push(d); return true; }, ...more });

/// a boat 10 m long at the origin, its box is 6 m high and the deck is at 1 m
function sea() {
    const state = { mover: 1, riders: [], ground: false, given: 0, time: 1000 };
    const hero = person(1, 0, 100, 0, { isPlayer: true }), people = [];
    const world = {
        vob(who, changes) {
            if (who.trigger !== 7 || state.mover === null) return null;
            if (changes) { state.riders = changes.riders.map(r => r.id); ++state.given; }
            return { x: 0, y: 0, z: 0, box: [0, 300, 0, 200, 300, 500], mover: state.mover };
        },
        ray: () => ({ x: 0, y: 0, z: 0, object: !state.ground })
    };
    const npcs = { nearby: r => [hero, ...people].filter(n => Math.hypot(n.x - hero.x, n.z - hero.z) <= r) };
    const p = placesOf(), log = [];
    const m = createMovers({ world, npcs, around: p.at.around, hero: () => hero, number: n => n === "AIV_PARTYMEMBER" ? 15 : null, now: () => state.time, log: t => log.push(t) });
    return { state, hero, people, m, log, ask: p.ask, start: (loop = 0) => p.ask("zCMover::StartMovingToKey", null, ["EVT_BOAT", 7, loop]) };
}

test("the hero and the one beside him go with the boat, the one on the shore does not", () => {
    const g = sea();
    g.people.push(person(2, 50, 100, 200), person(3, 900, 100, 0), person(4, 0, 100, 100, { dead: true }));
    g.m.tick();
    assert.equal(g.state.given, 0, "nothing moves");
    g.start(); g.m.tick();
    assert.deepEqual(g.state.riders, [1, 2]);
    // the boat turns: its box does not, the ones on board stay
    g.people[0].x = 350; g.m.tick();
    assert.deepEqual(g.state.riders, [1, 2]);
    g.people[0].x = 900; g.m.tick();
    assert.deepEqual(g.state.riders, [1]);
    g.state.mover = 0; g.m.tick(); g.state.mover = 1;
    const given = g.state.given; g.m.tick();
    assert.equal(g.state.given, given, "it has stopped, nobody asks for it any more");
});

test("a gate that opens and the ground of the world carry nobody", () => {
    const g = sea();
    g.state.ground = true;
    g.start(); g.m.tick();
    assert.equal(g.state.given, 0);
    assert.equal(standsOn(null, g.hero), false);
    assert.equal(standsOn({ box: [0, 0, 0, 100, 10, 100] }, { x: 140, y: 200, z: 0 }), true);
    assert.equal(standsOn({ box: [0, 0, 0, 100, 10, 100] }, { x: 160, y: 200, z: 0 }), false);
    assert.equal(standsOn({ box: [0, 0, 0, 100, 10, 100] }, { x: 0, y: 270, z: 0 }), false);
});

test("a companion far away goes on board with the hero, the others do not", () => {
    const g = sea(), fregyal = person(2, 90000, 0, 0, { name: "Fregyal", vars: { 15: 1 } }), stranger = person(3, 80000, 0, 0), down = person(4, 700, 0, 0, { unconscious: true, vars: { 15: 1 } });
    g.people.push(stranger, fregyal, down);
    g.start(); g.m.tick();
    assert.deepEqual(g.state.riders, [1, 2]);
    assert.ok(Math.hypot(fregyal.x, fregyal.z) < 81 && fregyal.y === 120);
    assert.match(g.log[0], /EVT_BOAT starts with the hero, 1 with him, on board now: Fregyal/);
});

test("the scripts send the companion away when the boat has just begun: he goes with the hero. Later he goes where they want", () => {
    const g = sea(), fregyal = person(2, 90000, 0, 0);
    g.people.push(fregyal);
    g.start(); g.m.tick();
    assert.deepEqual(g.state.riders, [1], "no companion yet");
    const beam = (to, x) => g.ask("oCNpc::BeamTo", fregyal, [to], () => { fregyal.x = x; fregyal.z = 0; return 1; });
    fregyal.vars[15] = 1;
    assert.equal(beam("WP_START_000", 50000), 1);
    assert.ok(Math.hypot(fregyal.x, fregyal.z) < 81);
    g.m.tick();
    assert.deepEqual(g.state.riders, [1, 2]);
    g.state.time += 6000;
    beam("WP_CAMP", 50000);
    assert.equal(fregyal.x, 50000);
});

test("after a teleport the free point of the old place is free again (Hoshkar)", () => {
    const g = sea(), hoshkar = person(2, 0, 0, 0);
    g.ask("oCNpc::BeamTo", hoshkar, ["WP_TLP_HOSHKAR"], () => { hoshkar.x = 5000; return 1; });
    assert.deepEqual(hoshkar.left, [300]);
    g.ask("oCNpc::BeamTo", hoshkar, ["WP_TLP_HOSHKAR"], () => 1);
    assert.deepEqual(hoshkar.left, [300], "he has not moved");
});

test("a mover that goes in a circle: only one on its top, looked at twice in a second; a savegame puts nobody on board", () => {
    const g = sea(), friend = person(2, 90000, 0, 0, { vars: { 15: 1 } });
    g.people.push(friend);
    g.start(1); g.m.tick();
    assert.equal(g.state.given, 0, "the wheel of a mill beside him");
    g.hero.y = 600; g.m.tick();
    assert.equal(g.state.given, 0, "not yet");
    g.state.time += 500; g.m.tick();
    assert.deepEqual(g.state.riders, [1]);
    const s = sea();
    s.people.push(person(2, 90000, 0, 0, { vars: { 15: 1 } }));
    s.m.leave(); s.start(); s.m.enter(); s.m.tick();
    assert.deepEqual(s.state.riders, [1]);
    s.m.leave(); s.state.given = 0; s.m.tick();
    assert.equal(s.state.given, 0, "another world");
});

test("an older program has no such places", () => {
    const m = createMovers({ world: { vob: () => null }, npcs: { nearby: () => [] }, around: placesOf([]).at.around, hero: () => null, number: () => null });
    m.enter(); m.tick(); m.leave();
    createMovers({ world: null, npcs: null, around: placesOf([]).at.around, hero: () => null, number: () => null }).tick();
});

function ways(vars = {}, names) {
    const p = placesOf(names), log = [];
    createEngineWays({ around: p.at.around, world: { waypoint: n => n === "WP_TLP_HOSHKAR" ? { x: 0, y: 0, z: 300 } : null }, number: n => n in vars ? vars[n] : null, log: t => log.push(t) });
    return { ...p, vars, log };
}

test("walking past a crystal does not fire its trigger, the other triggers are as before", () => {
    const { ask, log } = ways(), hero = person(1, 0, 0, 0);
    const touch = (who, name, kind) => ask("zCTrigger::OnTouch", who, [name, kind], () => 1);
    assert.equal(touch(hero, "ORC_PORTAL2_FOCUSTRIGGER", 32), 0);
    assert.equal(touch(null, "ORC_PORTAL2_FOCUSTRIGGER", 32), 0, "a thing");
    assert.equal(touch(hero, "ORC_PORTAL2_FOCUSTRIGGER", 27), 1, "another kind");
    assert.equal(touch(hero, "LEVELCHANGE", 32), 1);
    assert.equal(log.length, 2);
});

test("the distance to a point that is not in the net of the ways", () => {
    const { ask } = ways(), hero = person(1, 400, 0, 0);
    assert.equal(ask("oCNpc::GetDistToWP", hero, ["WP_TLP_HOSHKAR"], () => 0x7FFFFFFF), 500);
    assert.equal(ask("oCNpc::GetDistToWP", hero, ["NOWHERE"], () => 0x7FFFFFFF), 0x7FFFFFFF);
});

test("a place to dig can be in the focus, another mob that he does not see cannot", () => {
    const { ask } = ways(), hero = person(1, 0, 0, 0);
    assert.equal(ask("oCNpc::CollectFocusVob", hero, ["HiddenFind", ""]), 1);
    assert.equal(ask("oCNpc::CollectFocusVob", hero, ["", "CHESTBIG"]), 0);
});

test("the point of the arrival: one that the scripts have made, and the one of the pirates", () => {
    const g = ways({ RX_AD_WC_HEROARRIVED: 1 }), hero = person(1, 0, 0, 0), to = [];
    const enter = late => g.ask("oCGame::EnterWorld", hero, [late], args => { const p = args === undefined ? late : args[0]; if (p) to.push(p); return p ? 1 : 0; });
    g.ask("oCGame::ChangeLevel", null, ["ADDONWORLD.ZEN", "START"]);
    g.vars.RX_AD_WC_HEROARRIVED = 2;
    enter("");
    assert.deepEqual(to, ["WP_AD_WC_ENTER_000"]);
    g.ask("oCGame::ChangeLevel", null, ["ADDONWORLD.ZEN", "START"]);
    enter("");
    assert.equal(to.length, 1, "the pirates have come already");
    enter("WP_LATE");
    assert.deepEqual(to, ["WP_AD_WC_ENTER_000", "WP_LATE"]);
});

test("the one that the hero addresses stops its sermon, not in a talk and not when it does not talk to him", () => {
    const p = placesOf(), log = [];
    createEngineWays({ around: p.at.around, world: null, number: () => null, log: t => log.push(t) });
    const vatras = person(3, 0, 0, 0, { name: "Vatras", state: "ZS_PREACH_VATRAS", stops: 0, stopSpeaking() { return ++this.stops < 3; } });
    const talk = (self, answer = 1) => p.ask("oCNpc::CanBeTalkedTo", self, [], () => answer);
    assert.equal(talk(vatras), 1);
    assert.equal(vatras.stops, 1);
    assert.match(log[0], /Vatras stops speaking, the hero talks to it/);
    assert.equal(talk(vatras, 0), 0);
    vatras.state = "ZS_TALK"; assert.equal(talk(vatras), 1);
    assert.equal(vatras.stops, 1);
    assert.equal(talk(person(4, 0, 0, 0)), 1, "an older program");
});
