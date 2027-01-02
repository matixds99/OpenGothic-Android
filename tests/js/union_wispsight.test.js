// What the wisp of New Balance knows about a whole location, and its view of a rare plant or a tablet (mods/union/lib/wispsight.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { Script, createCompiler, T } = require("../../mods/union/lib/compiler.js");
const { createWispSight, shownNames, SHOWN } = require("../../mods/union/lib/wispsight.js");

const FOOD = 32, POTIONS = 128;
/// a world of `things` [instance, x, y, z, count, category]; the game tells what lies within 60 m, as items.nearby does
function game(things, { takes = true } = {}) {
    const g = { said: [], looks: [], asked: 0, added: [], removed: [], world: "NEWWORLD.ZEN", time: 0, step: 0, walls: () => 1, bag: {},
        things: things.map(([instance, x, y, z, count = 1, category = /ITWR/.test(instance) ? POTIONS : FOOD]) => ({ instance, instanceId: instance.length * 1000 + instance.charCodeAt(5), name: `<${instance}>`, count, category, x, y, z })) };
    g.hero = { x: 0, y: 0, z: 0, health: 100, talking: false };
    g.wisp = { x: 100, y: 0, z: 0, setPosition(x, y, z) { Object.assign(g.wisp, { x, y, z }); } };
    const from = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    g.sight = createWispSight({
        items: {
            count: () => g.things.length,
            nearby(radius, o) { ++g.asked; g.time += g.step; assert.ok(radius <= 6000); return g.things.map((i, index) => ({ ...i, index })).filter(i => from(i, o) <= radius && (i.category & o.category) !== 0).sort((a, b) => from(a, o) - from(b, o)); }
        },
        npcs: { nearby: () => [{ x: -40000, y: -500, z: -30000 }, { x: 40000, y: 9000, z: 30000 }, { x: 0, y: 0, z: 9e9 }] },
        camera: { look: (...a) => g.looks.push(a), space: () => g.walls() }, effects: { info: () => ({ particles: "GLOW" }), add: (...a) => g.added.push(a), remove: id => g.removed.push(id) },
        screen: { textSize: s => ({ width: s.length * 60, height: 230 }) }, hero: () => g.hero, place: () => g.world, say: s => g.said.push(s), wisp: () => g.wisp, language: () => "pl", now: () => g.time, random: () => 0,
        text: n => n === "RX_SEARCHWISPRARE0" ? null : n,
        call(name, a, b, kind, many) {
            if (!takes) return undefined;
            const i = g.things.find(k => from(k, a) < 300 && k.category === FOOD);
            if (i === undefined || i.instanceId !== kind) return 0;
            g.things.splice(g.things.indexOf(i), 1); g.bag[i.instance] = (g.bag[i.instance] || 0) + many;
            return 1;
        }
    });
    g.ask = (name, ...a) => g.sight.externals[name](...a);
    return g;
}
const WORLD = [["ITPL_WEED", 39000, 8000, 29000, 2], ["ITPL_WEED", -39000, -400, -29000], ["ITPL_DEX_HERB_01", 12000, 300, 5000], ["ITPL_CACTUSFLOWER", 500, 0, 5000], ["ITPL_BEET", 0, 0, 200], ["ITPL_HEALTH_HERB_01", 0, 100, 0], ["ITFO_APPLE", 500, 0, 500],
    ["ITWR_STRSTONEPLATE1_ADDON", -20000, 1000, 7000], ["ITWR_STONEPLATECOMMON_ADDON", 3000, 0, 3000, 1, 1], ["ITWR_DRUIDPLATE_00", 3000, 0, -3000], ["ITMI_GOLD", 100, 0, 900, 50, 1]];

test("the plants, the rare ones and the tablets of the whole world, each once", () => {
    const g = game(WORLD);
    assert.equal(g.ask("PLANTSINLOC"), 5, "four heaps that are not in the middle of the world, one of two");
    assert.equal(g.ask("PLANTSRAREINLOC"), 2); assert.deepEqual(g.said, ["<ITPL_DEX_HERB_01>: 1", "<ITPL_CACTUSFLOWER>: 1"]);
    assert.equal(g.ask("FINDPLATES", 1), 3);
    const before = g.asked; g.ask("PLANTSINLOC"); assert.equal(g.asked, before, "nothing has changed: it is not looked through again");
    g.things.splice(0, 1); assert.equal(g.ask("PLANTSINLOC"), 3); assert.ok(g.asked > before);
    g.world = "OLDWORLD.ZEN"; g.things = []; assert.equal(g.ask("PLANTSINLOC"), 0);
});

test("the world is looked through a little in every frame, and only when somebody will ask", () => {
    const g = game(WORLD); g.step = 1;
    for (let i = 0; i < 50; ++i) g.sight.tick(16, false);
    assert.equal(g.asked, 0);
    g.sight.tick(16, true); assert.equal(g.asked, 4, "4 ms of a frame"); assert.equal(g.sight.counts(), null);
    let frames = 1; while (g.sight.counts() === null && frames < 5000) { g.sight.tick(16, true); ++frames; }
    assert.ok(frames > 50); assert.deepEqual(g.sight.counts(), { plants: 5, rare: 2, plates: 3, kinds: [0, 1, 0, 0, 0, 2] });
    const asked = g.asked; for (let i = 0; i < 1000; ++i) g.sight.tick(16, true); assert.equal(g.asked, asked);
    g.sight.enter(); assert.equal(g.sight.counts(), null);
});

test("30 usual plants for ore: the rare ones stay, and the wisp is back where it was", () => {
    const g = game([...WORLD, ...Array.from({ length: 40 }, (_, i) => ["ITPL_MUSHROOM_01", 1000 + i * 700, 0, 2000])]);
    const all = g.ask("PLANTSINLOC"); assert.equal(g.ask("FINDPLANTS", 1), 31, "30 heaps");
    assert.deepEqual([g.bag.ITPL_WEED, g.bag.ITPL_DEX_HERB_01, g.bag.ITPL_CACTUSFLOWER], [3, undefined, undefined]); assert.deepEqual([g.wisp.x, g.wisp.y, g.wisp.z], [100, 0, 0]);
    assert.equal(g.said[0], "RX_WISPFOUNDINLOCATION"); assert.match(g.said[1], /<ITPL_WEED>: 3, /);
    const asked = g.asked; assert.equal(g.ask("PLANTSINLOC"), all - 31); assert.equal(g.asked, asked);
    const old = game(WORLD, { takes: false }); assert.equal(old.ask("FINDPLANTS", 1), 0, "a game that was loaded with the scripts of before"); assert.equal(old.things.length, WORLD.length);
});

test("a rare plant is shown for 20 seconds after the talk, a finger turns the camera and ends it", () => {
    const g = game(WORLD); g.hero.talking = true;
    assert.equal(g.ask("RX_SHOWWISPRARE", 1), 0); assert.deepEqual(g.said, ["RX_SEARCHWISPRARE2"]);
    assert.equal(g.ask("RX_SHOWWISPRARE", 2), 1); g.sight.tick(16, false); assert.deepEqual([g.looks.length, g.sight.isOpen()], [0, false], "the talk goes on");
    g.hero.talking = false;
    const texts = g.sight.tick(16, false).map(i => i.text); assert.deepEqual(texts.slice(0, 2), ["<ITPL_DEX_HERB_01>", "RX_SEARCHWISPRARE120"]); assert.ok(g.sight.isOpen());
    assert.deepEqual(g.looks[0].slice(3), [12000, 330, 5000]); assert.ok(Math.hypot(g.looks[0][0] - 12000, g.looks[0][1] - 330, g.looks[0][2] - 5000) > 200);
    for (const e of [{ x: 4000, y: 4000, phase: "down" }, { x: 5000, y: 4000, phase: "move" }, { x: 6000, y: 4000, phase: "up" }]) g.sight.touch(e);
    g.sight.tick(600, false); assert.notDeepEqual(g.looks[1], g.looks[0]); assert.ok(g.sight.isOpen());
    for (const phase of ["down", "up"]) g.sight.touch({ x: 4000, y: 4000, phase });
    assert.ok(!g.sight.isOpen()); assert.deepEqual(g.looks.at(-1), [null]); assert.deepEqual(g.removed, [1]); assert.equal(g.said.pop(), "Magia Ognika osłabła!");
    assert.equal(g.ask("RX_SHOWWISPSTONE"), 1); g.sight.tick(16, false); let n = 0; while (g.sight.isOpen() && n < 3000) { g.sight.tick(16, false); ++n; } assert.ok(n > 1200 && n < 1300, String(n));
});

test("the view ends when the hero is hurt, a key ends it, and what somebody has taken is not shown", () => {
    const g = game(WORLD); g.ask("RX_SHOWWISPRARE", 2); g.sight.tick(16, false); g.hero.health = 90; g.sight.tick(16, false); assert.ok(!g.sight.isOpen());
    g.ask("RX_SHOWWISPRARE", 2); g.sight.tick(16, false); assert.ok(g.sight.key("Left") && g.sight.isOpen()); g.sight.key("Escape"); assert.ok(!g.sight.isOpen()); assert.equal(g.sight.key("Escape"), false);
    g.things.find(i => i.instance === "ITPL_DEX_HERB_01").x += 5000; assert.equal(g.ask("RX_SHOWWISPRARE", 2), 0);
    g.walls = () => 0.2; assert.equal(g.ask("RX_SHOWWISPSTONE"), 1); g.sight.tick(16, false); const [x, y, z, a, b, c] = g.looks.at(-1); assert.ok(Math.hypot(x - a, y - b, z - c) < 60, "a wall is near");
    g.sight.enter(); assert.ok(!g.sight.isOpen());
});

test("the names of the rare plants are the ones of the scripts, in the language of the game", () => {
    const build = text => { const sc = new Script([], () => 0, new Uint8Array(0)), r = createCompiler(sc).compile([{ name: "GAME.D", text: `class C_ITEM { var int id; var string name; }; ${text}` }], { merge: "error" }); assert.ok(r.ok, r.error); return sc; };
    const all = `instance ITPL_DEX_HERB_01(C_ITEM) { name = "Jagoda"; id = 3; }; instance ITPL_SUPER_HERB(C_ITEM) { id = 3; name = "x"; };`;
    const sc = build(`var int RX_WISPSHOWPERMPLANTS; ${all}`), names = shownNames(sc);
    assert.equal(sc.sym(names[1]).type, T.STRING); assert.equal(sc.get(sc.sym(names[1]), 0), "Jagoda");
    assert.deepEqual(names.filter((_, i) => i !== 1), SHOWN.slice(1).map(() => -1), "not there, or written in another way");
    assert.deepEqual(shownNames(build(all)), SHOWN.map(() => -1), "another game");
});
