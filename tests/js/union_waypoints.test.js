// The characters at their way points (mods/union/lib/waypoints.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createWayPoints, wayScript } = require("../../mods/union/lib/waypoints.js");
const { createPlaces } = require("../../mods/union/lib/places.js");
const { Script, createCompiler } = require("../../mods/union/lib/compiler.js");
const { machine } = require("./daedalus_machine.js");

const ALIGN = "oCNpc::EV_AlignToFP";
/// `floors`: the heights of the floors, one over the other; the point of the bed is a little under the upper one
function gameOf({ points = { BED: { x: 0, y: 270, z: 0 }, BRIDGE: { x: 100, y: 100, z: 0 } }, floors = [282, -900], nearest = "BRIDGE" } = {}) {
    const g = { time: 1000, logs: [], people: [], important: new Set(), asked: 0, wrapped: {}, hero: { x: 300, y: 282, z: 0, isPlayer: true }, searches: 0 };
    const places = createPlaces({ list: () => [{ name: ALIGN }], wrap: (n, f) => { g.wrapped[n] = f; } });
    g.rule = createWayPoints({
        npcs: { count: () => g.people.length, byId: i => g.people.find(c => c.id === i) || null, nearby: r => r > 1e9 ? g.people.slice() : (++g.searches, g.people.filter(c => Math.hypot(c.x - g.hero.x, c.y - g.hero.y, c.z - g.hero.z) <= r)) },
        world: { waypoint: n => points[n] || null, ray: (x, y, z, x2, y2) => { const f = floors.filter(h => h <= y && h >= y2); return f.length === 0 ? null : { x, y: Math.max(...f), z }; } },
        around: places.around, hero: () => g.hero, now: () => g.time, log: t => g.logs.push(t),
        call: (n, a) => { ++g.asked; return n === "UNION_WP_GOAL" ? a.wp : n === "UNION_WP_NEAREST" ? nearest : g.important.has(a.id) ? 1 : 0; }
    });
    g.add = c => { const n = { id: g.people.length + 1, name: "Kurt", instance: "KURT", state: "ZS_CORPSEPLUNDER", target: null, x: 0, y: -900, z: 0, wp: "BED", ...c, setPuppet(on) { if (on) n.speed = 0; }, setPosition(x, y, z) { Object.assign(n, { x, y, z }); return true; } }; g.people.push(n); return n; };
    g.go = ms => { for (let i = 0; i < ms; i += 50) { g.time += 50; g.rule.tick(); } };
    return g;
}

test("a character far under the floor of the house is put at his point, and the log says it", () => {
    const g = gameOf(), kurt = g.add();
    g.go(1000);
    assert.equal(kurt.y, -900, "he may be on his way");
    g.go(4000);
    assert.deepEqual([kurt.x, kurt.y, kurt.z], [0, 287, 0]);
    assert.equal(g.logs.length, 1);
    assert.match(g.logs[0], /\[routine\] Kurt \(1\) is put on the floor, he was 12 m under it: his point BED is at 0 270 0, he stood at 0 -900 0, now 0 282 0/);
    g.go(10000);
    assert.equal(g.logs.length, 1);
});

test("the others stay where they are: one who walks, fights, talks, leads, is dead, is at his point, or has it far from the hero", () => {
    const g = gameOf({ points: { BED: { x: 0, y: 270, z: 0 }, FAR: { x: 6000, y: 270, z: 0 }, TOT: { x: 0, y: 270, z: 0 } } });
    const stay = [{ target: {} }, { talking: true }, { state: "ZS_GUIDE_PLAYER" }, { state: "ZS_MM_ATTACK" }, { dead: true }, { unconscious: true }, { y: 200 }, { wp: "" }, { wp: "TOT" }, { wp: "NOWHERE" }, { x: 6000, wp: "FAR" }, { x: 500 }]
        .map(c => g.add(c)), before = stay.map(c => [c.x, c.y]);
    const walks = g.add();
    for (let i = 0; i < 200; ++i) { walks.x = i % 97; g.go(50); }
    assert.deepEqual(stay.map(c => [c.x, c.y]), before);
    assert.equal(walks.y, -900);
    assert.deepEqual(g.logs, []);
});

test("one who falls outside of the world is stopped and stands at his point, wherever the hero is", () => {
    const g = gameOf(), kurt = g.add({ y: -1e8, speed: -9000 }), waits = g.add({ y: -1e8, speed: -9000, wp: "TOT2" }), dead = g.add({ y: -1e8, speed: -9000, dead: true }), monster = g.add({ y: -1e8, speed: -9, wp: "" });
    // as in the game: who has a speed goes through the floor
    for (let i = 0; i < 100; ++i) { for (const c of g.people) if (c.speed) c.y += c.speed * 16; g.go(50); }
    assert.deepEqual([kurt.x, kurt.y, kurt.z, kurt.speed], [0, 287, 0, 0]);
    for (const c of [waits, dead, monster]) assert.ok(c.y < -1e8 && c.speed !== 0);
    assert.equal(g.logs.length, 1);
    assert.match(g.logs[0], /Kurt \(1\) was falling, \d+ m under his point BED at 0 270 0: he stands there now, 0 282 0/);
    // the hero is far away, and he comes into the world later
    g.hero.x = 500000;
    const late = g.add({ y: -1e9, speed: -9000 });
    g.go(1000);
    assert.equal(late.y, 287);
    const none = gameOf({ floors: [] }), k = none.add({ y: -1e8 });
    none.go(5000);
    assert.equal(k.y, -1e8);
    assert.equal(none.logs.length, 1);
    assert.match(none.logs[0], /there is no floor at it/);
});

test("no floor at the point: he stays, the log says it", () => {
    const g = gameOf({ floors: [-900] }), kurt = g.add();
    g.go(8000);
    assert.equal(kurt.y, -900);
    assert.match(g.logs.join("\n"), /there is no floor at it/);
});

test("one who has something to say and is far from his point is only written down", () => {
    const g = gameOf(), a = g.add({ x: 2000, y: 282, state: "ZS_STAND" }), b = g.add({ x: 2100, y: 282 });
    g.important.add(a.id);
    g.go(9000);
    assert.deepEqual([a.x, b.x], [2000, 2100]);
    assert.equal(g.logs.length, 1);
    assert.match(g.logs[0], /Kurt \(1\) has something to say, but he is 20 m from it/);
});

test("a crowd is looked at in parts, and not again at once", () => {
    const g = gameOf();
    for (let i = 0; i < 40; ++i) g.add({ y: 282 });
    g.rule.tick();
    assert.ok(g.asked <= 8);
    g.go(1500);
    assert.deepEqual([g.asked, g.searches], [40, 1]);
    g.rule.newGame();
    g.go(50);
    assert.equal(g.searches, 2);
});

test("AI_AlignToWP: the nearest point when the one of the character is far away or there is none", () => {
    const g = gameOf(), jorn = { id: 5, name: "Jorn", x: 0, y: 282, z: 0 };
    const turn = (name, far) => { let at = name; g.wrapped[ALIGN](jorn, [5, null, name, far, 0], v => { if (Array.isArray(v) && v[2] !== undefined) at = v[2]; return 1; }); return at; };
    assert.equal(turn("OLD", 1200), "BRIDGE");
    assert.equal(turn("", -1), "BRIDGE");
    assert.equal(turn("HERE", 40), "HERE", "he has walked to it");
    assert.equal(turn("BRIDGE", 900), "BRIDGE");
    assert.equal(g.logs.length, 1, "once for a point");
    assert.match(g.logs[0], /Jorn \(5\) turns as BRIDGE says, not as OLD, that is 12 m away/);
    jorn.x = 9000;
    assert.equal(turn("OTHER", 900), "BRIDGE");
    assert.equal(g.logs.length, 1);
    assert.equal(gameOf({ nearest: "" }).wrapped[ALIGN](jorn, [5, null, "OLD", 900, 0], () => 7), 7);
});

test("a program without the place, the way points or the characters is left alone", () => {
    const rule = createWayPoints({ npcs: null, world: null, around: () => false, hero: () => ({}), call: () => undefined });
    rule.tick();
    rule.newGame();
});

test("the functions of the scripts: the point, and the talk with `self` and `other` as they were", () => {
    const sc = new Script([], () => 0, new Uint8Array(0)), c = createCompiler(sc);
    const add = (name, text) => { const r = c.compile([{ name, text }], { merge: "error" }); assert.ok(r.ok, r.error); };
    assert.equal(wayScript(sc), "");
    add("GAME.D", `class C_NPC { var int id; var string wp; }; var C_NPC self; var C_NPC other; var C_NPC KURT; var C_NPC HERO;
        func int Npc_CheckInfo(var C_NPC a, var int important) { return self.id * 100 + other.id * 10 + important; };
        func string Npc_GetNearestWP(var C_NPC a) { return "NEAR"; };`);
    const text = wayScript(sc);
    add("UNION.D", text);
    assert.equal(wayScript(sc), "", "they are there already");
    const m = machine(sc), who = (name, id) => ({ "C_NPC.ID": [id], "C_NPC.WP": [`WP_${name}`] });
    const kurt = who("KURT", 7), hero = who("HERO", 1);
    assert.equal(m.call("UNION_WP_GOAL", kurt), "WP_KURT");
    assert.equal(m.call("UNION_WP_NEAREST", kurt), "NEAR");
    assert.equal(m.call("UNION_WP_IMPORTANT", kurt, hero), 711);
});

/// a room with boxes: a floor at 559, a table {x, z: the middle, wide, long, high} and walls, all of them seen only from the outside (as the rays of the game)
function room(boxes, level = 559) {
    const hitOf = (b, a, d) => {
        // the entry into the box, none when the ray begins in it
        let from = 0, to = 1, inside = true;
        for (const [k, lo, hi] of [[0, b.x - b.wide / 2, b.x + b.wide / 2], [1, level, level + b.high], [2, b.z - b.long / 2, b.z + b.long / 2]]) {
            if (a[k] < lo || a[k] > hi) inside = false;
            if (Math.abs(d[k]) < 1e-9) { if (a[k] < lo || a[k] > hi) return null; continue; }
            const t = [(lo - a[k]) / d[k], (hi - a[k]) / d[k]].sort((p, q) => p - q);
            from = Math.max(from, t[0]); to = Math.min(to, t[1]);
        }
        return inside || from > to ? null : from;
    };
    return (x, y, z, x2, y2, z2) => {
        const a = [x, y, z], d = [x2 - x, y2 - y, z2 - z], all = boxes.map(b => [hitOf(b, a, d), b.object !== false]).filter(([t]) => t !== null);
        if (y >= level && y2 <= level) all.push([(level - y) / (y2 - y), false]);
        if (all.length === 0) return null;
        const [t, object] = all.sort((p, q) => p[0] - q[0])[0];
        return { x: x + d[0] * t, y: y + d[1] * t, z: z + d[2] * t, object };
    };
}
function townOf(boxes, people, uses = () => null) {
    const g = { time: 1000, logs: [], hero: { id: 99, x: 12300, y: 559, z: -1300, isPlayer: true } };
    g.people = people.map((c, i) => ({ id: i + 1, name: "Ork", state: "ZS_MM_ALLSCHEDULER", target: null, x: 11933, y: 658, z: -1424, wp: "TABLE", setPosition(x, y, z) { Object.assign(this, { x, y, z }); }, ...c }));
    const rule = createWayPoints({ npcs: { nearby: () => g.people }, world: { waypoint: () => ({ x: 11933, y: 567, z: -1424 }), ray: room(boxes), vob: uses }, around: () => false, hero: () => g.hero, now: () => g.time, log: t => g.logs.push(t),
        call: (n, a) => n === "UNION_WP_GOAL" ? a.wp : 0 });
    for (let i = 0; i < 200; ++i) { g.time += 50; rule.tick(); }
    return g;
}
const TABLE = { x: 11960, z: -1400, wide: 200, long: 400, high: 99 };

test("a character on the table that his point is in comes to the floor beside it, not behind the wall and not into another one", () => {
    const wall = { x: 11800, z: -1400, wide: 20, long: 3000, high: 400 };       // 50 cm beside the table: nobody fits in, and behind it is another room
    const g = townOf([TABLE, wall], [{}, { x: 12150, y: 559, z: -1424, wp: "" }]), [ork, other] = g.people;
    assert.equal(ork.y, 564);
    assert.ok(ork.x > 12060 + 60 || Math.abs(ork.z + 1400) > 200 + 60, `${ork.x} ${ork.z}`);
    assert.ok(ork.x > 11810 + 60, "on this side of the wall");
    assert.ok(Math.hypot(ork.x - other.x, ork.z - other.z) >= 110);
    assert.equal(g.logs.length, 1);
    assert.match(g.logs[0], /Ork \(1\) is put beside it, he stood 99 cm over the floor at 11933 658 -1424, his point TABLE is inside of an object, now/);
});

test("who belongs there stays: in a bed, on the floor of a house, in a fight, far from his point, without a place beside it", () => {
    const at = g => [g.people[0].x, g.people[0].y, g.people[0].z], there = [11933, 658, -1424];
    assert.deepEqual(at(townOf([TABLE], [{}], () => ({ kind: "mob" }))), there);
    assert.deepEqual(at(townOf([{ ...TABLE, object: false }], [{}])), there);
    const level = townOf([{ ...TABLE, object: false }], [{}]).logs;
    assert.deepEqual(level, ["[routine] Ork (1) stands 91 cm over his point TABLE, at 11933 658 -1424: over his point there is 658 (the level), under it 559 (the level)"]);
    assert.deepEqual(at(townOf([TABLE], [{ target: {} }])), there);
    assert.deepEqual(at(townOf([TABLE], [{ x: 11933, z: -1224 }])), [11933, 658, -1224]);
    assert.deepEqual(at(townOf([TABLE], [{ y: 559 }])), [11933, 559, -1424]);
    const full = townOf([{ ...TABLE, wide: 3000, long: 3000 }], [{}]);
    assert.deepEqual(at(full), there);
    assert.match(full.logs.join(), /there is no free place beside it/); assert.equal(full.logs.length, 1);
});
