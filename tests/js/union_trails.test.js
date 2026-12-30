// The trails of the weapons and the arrows, the brightness and the free side steps (mods/union/lib/trails.js, picture.js, partialfocus.js)
"use strict";
const test = require("node:test"), assert = require("node:assert");
const { createTrails } = require("../../mods/union/lib/trails.js");
const { createPicture } = require("../../mods/union/lib/picture.js");
const { createPartialFocus } = require("../../mods/union/lib/partialfocus.js");

function game() {
    const g = { time: 0, wanted: true, runs: true, places: {}, made: [], live: new Map(), next: 0, picture: null };
    const effects = {
        texture: (name, w, h, px) => { g.picture = [name, w, h, px]; g.made.push(name); return true; }, particles: (name, f) => { g.made.push(name); g.fields = f; return true; },
        add: (name, x, y, z) => { g.live.set(++g.next, [name, x, y, z]); return g.next; }, move: (id, x, y, z) => { if (!g.live.has(id)) return false; g.live.get(id).splice(1, 3, x, y, z); return true; }, remove: id => g.live.delete(id)
    };
    g.hero = { id: 1, isPlayer: true, x: 0, z: 0 };
    g.t = createTrails({ effects, own: (name, fn) => { g.places[name] = fn; }, hero: () => g.hero, wanted: () => g.wanted, ready: () => g.runs, now: () => g.time });
    g.blow = (who, tip = 100) => g.places["oCAniCtrl_Human::ShowWeaponTrail"](who, [0, 0, 0, tip, 0, 0]);
    g.arrow = (shines = 0) => g.places["oCAIArrowBase::CreateTrail"](g.hero, ["ITRW_ARROW", shines, 1, 2, 3]);
    return g;
}

test("a blow: ribbons at the tip of the weapon, they go with it and end after it", () => {
    const g = game();
    assert.equal(g.blow(g.hero), undefined, "the place gives nothing");
    assert.deepEqual([...g.live.values()].map(e => Math.round(e[1])), [78, 82, 86, 90, 94, 98]);
    assert.equal(g.fields.useemittersfor, 1);
    g.time = 100; g.blow(g.hero, 200); g.t.tick();
    assert.equal(g.next, 6, "the same ribbons");
    assert.equal(Math.round([...g.live.values()][5][1]), 196);
    g.time = 200; g.t.tick(); assert.equal(g.live.size, 6);
    g.time = 300; g.t.tick(); assert.equal(g.live.size, 0);
    g.blow(g.hero); g.live.clear(); g.t.enter(); g.blow(g.hero);
    assert.equal(g.live.size, 6, "another world");
    assert.equal(g.made.length, 2, "one texture, one kind of particles");
});

test("an effect that is gone is made again, a far one is not made", () => {
    const g = game();
    g.blow(g.hero); g.live.delete(3); g.blow(g.hero);
    assert.equal(g.live.size, 6);
    g.live.clear(); g.t.enter();
    g.blow({ id: 5, x: 4000, z: 0 }); assert.equal(g.live.size, 0);
    g.blow({ id: 6, x: 400, z: 0 }); assert.equal(g.live.size, 6);
});

test("an arrow gets one, the one with an effect of its own does not; a choice and a game without plugins", () => {
    const g = game();
    assert.equal(g.arrow(), 1); assert.deepEqual(g.live.get(1), ["UNION_TRAIL_ARROW", 1, 2, 3]);
    assert.equal(g.arrow(1), undefined);
    g.wanted = false; assert.equal(g.arrow(), undefined); g.blow(g.hero); assert.equal(g.live.size, 1);
    g.wanted = true; g.runs = false; assert.equal(g.arrow(), undefined);
    assert.equal(createTrails({ effects: {}, own: () => assert.fail("an older program") }).able, false);
});

test("the picture of the ribbon: 32x4, soft sides, the bright middle", () => {
    const g = game(); g.arrow();
    const [name, w, h, px] = g.picture;
    assert.deepEqual([name, w, h, px.length], ["UNION_TRAIL_ARROW.TGA", 32, 4, 512]);
    assert.ok(px[3] < 3 && px[16 * 4 + 3] > 130 && px.every(v => v >= 0 && v <= 255));
});

test("the brightness: as in the game without a choice, up to x4", () => {
    const given = [], all = {}, p = createPicture({ world: { setBrightness: x => given.push(x) }, value: (s, k) => all[`${s.toUpperCase()}.${k}`] ?? null, set: (id, v) => { all[id] = v; }, trails: () => true });
    p.apply(); assert.deepEqual(given, []);
    p.change("light", 1); p.change("light", 0.335); p.change("light", 0);
    assert.deepEqual([given, all["UNION.iBrightness"]], [[4, 2, 1], 100]);
    assert.deepEqual([p.hasTrails(), p.rows("pl").map(r => r.type)], [true, ["slider", "switch"]]);
    p.change("trails", false); assert.deepEqual([p.hasTrails(), p.rows("pl")[1].value, all["UNION.bWeaponTrails"]], [false, false, 0]);
    assert.deepEqual(createPicture({ world: {}, value: () => null, set: () => { } }).rows("pl"), []);
});

test("the free side steps are off until the player wants them", () => {
    const given = [], all = {}, f = createPartialFocus({ rules: { configure: o => given.push(o.partialFocus) }, value: (s, k) => all[`${s.toUpperCase()}.${k}`] ?? null, set: (id, v) => { all[id] = v; }, able: true });
    f.apply(); assert.deepEqual(given, []);
    f.turn(true); f.apply(); f.turn(false);
    assert.deepEqual([given, f.isOn()], [[true, false], false]);
});
