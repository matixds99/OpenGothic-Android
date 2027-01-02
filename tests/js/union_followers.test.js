// A summoned creature that cannot come after the hero is put behind him (mods/union/lib/followers.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createFollowers } = require("../../mods/union/lib/followers.js");

/// A world of floors: `floor(x, z)`: the heights of the floors at a place. A wall is where a ray between two places at one height meets a floor that is higher
function game({ floor = () => [0], walls = () => false } = {}) {
    const g = { logs: [], all: [], rays: 0, vars: { RX_SUMMON_ID: 13771 } };
    g.hero = { id: 0, valid: true, isPlayer: true, dead: false, unconscious: false, talking: false, x: 0, y: 0, z: 0, sees: () => g.sight !== false, compatibilityState: {} };
    g.golem = (id, more) => { const c = { id, name: "Golem", instance: "SUMMONED_GOLEM", state: "ZS_MM_RTN_SUMMONED", dead: false, x: 1500, y: 0, z: 0, body: { box: [-80, -100, -80, 80, 150, 80], scale: [1, 1, 1] }, put: 0,
        aiVar: i => i === 91 ? 13771 : 0, setPosition(x, y, z) { Object.assign(this, { x, y, z }); ++this.put; }, ...more }; g.all.push(c); return c; };
    const ray = (x0, y0, z0, x1, y1, z1) => {
        ++g.rays;
        if (x0 === x1 && z0 === z1) {
            const hit = floor(x0, z0).filter(y => y >= Math.min(y0, y1) && y <= Math.max(y0, y1)).sort((a, b) => y1 < y0 ? b - a : a - b)[0];
            return hit === undefined ? null : { y: hit };
        }
        return walls(x1, z1) || floor(x1, z1).some(y => y > y0 - 1 && y < y0 + 100) ? { y: y0 } : null;
    };
    g.f = createFollowers({ around: () => g.all, hero: () => g.hero, variable: n => g.vars[n] === undefined ? null : g.vars[n], ray, log: t => g.logs.push(t) });
    /// `each`: what happens in every frame
    g.run = (ms, each = () => { }) => { for (let t = 0; t < ms; t += 50) { each(t); g.f.tick(50, true); } };
    /// the hero goes to a place, step by step
    g.walk = (x, y = 0) => { const n = Math.ceil(Math.abs(x - g.hero.x) / 20), dx = (x - g.hero.x) / n, dy = (y - g.hero.y) / n; for (let i = 0; i < n; ++i) { g.hero.x += dx; g.hero.y += dy; g.f.tick(50, true); } };
    return g;
}

test("a golem that goes round and round on stairs comes to the floor behind the hero, not onto the stairs", () => {
    // stairs of 10 m, from x = 0 (0 cm) to x = 1000 (600 cm), then a floor
    const height = x => x < 0 ? 0 : x > 1000 ? 600 : Math.floor(x / 30) * 18, g = game({ floor: x => [height(x)] });
    g.hero.x = -500;
    const c = g.golem(5, { x: 100, y: 54 });
    g.walk(0); g.walk(1000, 600); g.walk(2000, 600);
    c.put = 0; Object.assign(c, { x: 200, y: 108, z: 0 });
    g.run(7000, t => { if (c.put === 0) { c.x = 200 + 120 * Math.cos(t / 300); c.z = 120 * Math.sin(t / 300); } });
    assert.equal(c.put, 1);
    assert.ok(c.x > 1000 && c.x < 1900 && c.y === 605, `${c.x} ${c.y}`);
    assert.match(g.logs[0], /Golem \(5\) did not come, 1[89] m from the hero/);
    g.run(20000); assert.equal(c.put, 1, "it is there now");
});

test("one on another floor that holds itself for near comes too; one that the hero sees on a gallery does not", () => {
    const g = game({ floor: () => [0, 300] });
    Object.assign(g.hero, { x: 0, y: 300 });
    const c = g.golem(5, { x: 50, y: 0 });
    g.run(10000); assert.equal(c.put, 0);
    g.sight = false; g.run(4000); assert.equal(c.put, 0); g.run(3000);
    assert.deepEqual([c.put, c.y], [1, 305]);
});

test("one that walks, fights, stands near, a totem, the wisp and a stranger are left alone", () => {
    for (const [name, more, each] of [["walks", {}, c => { c.x += 8; }], ["fights", { state: "ZS_MM_ATTACK" }], ["near", { x: 400 }], ["totem", { instance: "HERO_TOTEM_VOB_1" }], ["wisp", { instance: "WISP_DETECTOR" }], ["stranger", { aiVar: () => 0 }], ["dead", { dead: true }]]) {
        const g = game(), c = g.golem(5, { x: 1500, ...more });
        g.run(30000, () => each && each(c));
        assert.equal(c.put, 0, name);
    }
    const g = game(), c = g.golem(5); g.hero.talking = true; g.run(20000); assert.equal(c.put, 0, "he talks");
    g.hero.talking = false; g.hero.compatibilityState.swimming = true; g.run(20000); assert.equal(c.put, 0, "he swims");
    g.hero.compatibilityState.swimming = false; g.run(6000); assert.equal(c.put, 1);
    const plain = game(); plain.vars = {}; const d = plain.golem(5); plain.run(20000); assert.deepEqual([d.put, plain.rays], [0, 0], "scripts without summoned creatures");
});

test("no room: it stays, and comes when the hero is at a place with room; two of them do not stand in each other", () => {
    const narrow = game({ walls: x => x < 3000 }), c = narrow.golem(5);
    narrow.run(12000); assert.equal(c.put, 0); assert.match(narrow.logs[0], /no room/);
    const g = game(), a = g.golem(5), b = g.golem(6, { x: 1600, z: 50 });
    g.run(8000);
    assert.deepEqual([a.put, b.put], [1, 1]);
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 130);
});
