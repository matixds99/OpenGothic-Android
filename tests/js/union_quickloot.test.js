// The button and the key of Union_QuickLoot (mods/union/lib/addons/quickloot.js): what the game cannot take at once is used as always
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const [QUICKLOOT] = require("../../mods/union/lib/addons/quickloot.js");

function game({ focus, loot, weapon = 0, input = true, items = { nearby: () => [], corpses: () => [] } }) {
    const holds = [], asked = [], player = { valid: true, dead: false, weaponState: weapon };
    const run = QUICKLOOT.create({
        game: { player, items, focus: { get: () => focus, loot: o => { asked.push(o); return loot; } }, world: { isPaused: () => false }, screen: { textSize: () => ({ width: 100, height: 100 }), size: () => ({}) },
            input: input ? { hold: (name, on) => { holds.push([name, on]); return true; } } : undefined },
        settings: { on: () => true, get: (s, key) => key === "Range" ? 1 : "255|255|255|255" }, language: () => "pl", say() { } });
    return { run, holds, asked };
}
const chest = (more = {}) => ({ kind: "mob", name: "Stara skrzynia", container: true, empty: false, locked: false, hasKey: false, lock: 0, key: "", scheme: "CHESTSMALL", ...more });

test("a chest is taken, also one with a function of the scripts", () => {
    const g = game({ focus: chest(), loot: [{ name: "Miecz", count: 1 }, { name: "Strzała", count: 20 }] });
    g.run.tick(200);
    assert.equal(g.run.buttons()[0].text, "ZBIERZ");
    g.run.press("loot");
    assert.equal(g.asked[0].functions, true);
    assert.deepEqual(g.run.tick(100).map(l => l.text), ["+ Miecz x1", "+ Strzała x20"]);
    assert.deepEqual(g.holds, []);
});

test("a chest that the game does not give at once is opened as always, the button is let go", () => {
    const g = game({ focus: chest({ key: "ITKE_X" }), loot: null });
    g.run.press("loot");
    assert.deepEqual(g.holds, [["action", true]]);
    g.run.tick(100);
    assert.equal(g.holds.length, 1);
    g.run.tick(30); g.run.tick(500);
    assert.deepEqual(g.holds, [["action", true], ["action", false]]);
    g.run.press("loot"); g.run.newGame(); g.run.tick(500);
    assert.deepEqual(g.holds.slice(2), [["action", true], ["action", false]], "also when another game begins");
});

test("no blow with a weapon, nothing for a body, nothing without input.hold", () => {
    for (const more of [{ focus: chest(), weapon: 3 }, { focus: { kind: "npc", name: "Wilk", down: true, empty: false } }]) {
        const g = game({ loot: null, ...more });
        g.run.press("loot");
        assert.deepEqual(g.holds, []);
    }
    game({ focus: chest(), loot: null, input: false }).run.press("loot");
    const locked = game({ focus: chest({ locked: true, lock: 4 }), loot: null });
    locked.run.press("loot");
    assert.deepEqual([locked.asked, locked.holds], [[], []], "a locked one is not for it");
});

/// a small world: things on the ground and bodies {x: cm from the hero, ahead: it can be in the focus}, the focus is the nearest one ahead within 3 m
function world({ things = [], bodies = [], chests = [], range = 1, off = [], refuse = [], keyDown = false, weapon = 0 }) {
    const bag = [], player = { valid: true, dead: false, weaponState: weapon }, held = { V: keyDown };
    const put = (name, count) => bag.push(`${name} ${count}`);
    const ahead = () => [...things.map(t => ({ t, kind: "item" })), ...bodies.filter(b => b.loot.length > 0).map(t => ({ t, kind: "npc" })), ...chests.map(t => ({ t, kind: "mob" }))]
        .filter(o => o.t.ahead && o.t.x <= 300).sort((a, b) => a.t.x - b.t.x)[0];
    const focus = {
        get() {
            const o = ahead();
            if (o === undefined) return null;
            if (o.kind === "item") return { kind: "item", name: o.t.name, instance: o.t.name, count: 1, owned: !!o.t.owned };
            if (o.kind === "npc") return { kind: "npc", name: "Wilk", down: true, empty: false, npc: { dead: !o.t.unconscious } };
            return chest({ empty: o.t.loot.length === 0 });
        },
        loot() {
            const o = ahead();
            if (o.kind === "item") { things.splice(things.indexOf(o.t), 1); put(o.t.name, 1); return [{ name: o.t.name, count: 1 }]; }
            const got = o.t.loot.splice(0).map(l => ({ name: l.name, count: l.count }));
            got.forEach(l => put(l.name, l.count));
            return got;
        },
        items: () => bag.map(b => ({ instance: b.split(" ")[0], name: `${b.split(" ")[0]}ą` }))
    };
    const items = {
        nearby: (cm, o) => things.map((t, index) => ({ index, instance: t.name, name: t.name, count: 1, x: t.x, y: 0, z: 0, owned: !!t.owned, room: t.room })).filter(t => t.x <= cm && (o.rooms !== false || !t.room)).sort((a, b) => a.x - b.x),
        pickup(index, animate) { assert.equal(animate, false); const t = things[index]; if (refuse.includes(t.name)) return false; things.splice(index, 1); put(t.name, 1); return true; },
        corpses: (cm, unconscious) => bodies.map((b, id) => ({ id, visible: !b.wall, x: b.x, unconscious: b.unconscious, loot: b.loot.map(l => ({ instanceId: l.name, instance: l.name, name: l.name, count: l.count })) })).filter(b => b.x <= cm && (unconscious || !b.unconscious) && b.loot.length > 0),
        lootCorpse(id, name) { const all = bodies[id].loot.filter(l => l.name === name); bodies[id].loot = bodies[id].loot.filter(l => l.name !== name); put(name, all.reduce((n, l) => n + l.count, 0)); return all.length > 0; }
    };
    const said = [], w = { bag, held, player, said, texts: [] };
    w.run = QUICKLOOT.create({
        game: { player, focus, items, world: { isPaused: () => false }, screen: { textSize: () => ({ width: 100, height: 100 }), size: () => ({}) }, input: { hold: () => true, isDown: k => !!held[k] } },
        settings: { on: (s, key) => !off.includes(key), get: (s, key) => key === "Range" ? range : "255|255|255|255" }, language: () => "pl", say: t => said.push(t) });
    w.go = ms => { for (let t = 0; t < ms; t += 16) w.texts = w.run.tick(16).map(l => l.text); };
    return w;
}
const herb = (x, more = {}) => ({ name: "Ziele", x, ...more });

test("one tap gathers all within three metres, also behind the hero, and the same things are one line", () => {
    const w = world({ things: [herb(100, { ahead: true }), herb(150, { ahead: true }), herb(250), { name: "Grzyb", x: 290 }, { name: "Daleko", x: 400 }], bodies: [{ x: 200, loot: [{ name: "Mięso", count: 2 }, { name: "Kieł", count: 1 }, { name: "Kieł", count: 1 }] }, { x: 100, wall: true, loot: [{ name: "Ściana", count: 1 }] }] });
    w.go(400);
    assert.equal(w.run.buttons().length, 1);
    w.run.press("loot");
    w.go(600);
    assert.deepEqual(w.bag.sort(), ["Grzyb 1", "Kieł 2", "Mięso 2", "Ziele 1", "Ziele 1", "Ziele 1"]);
    assert.ok(w.texts.includes("+ Mięsoą x2") && w.texts.includes("+ Kiełą x2"), "the names of the bag, in the letters for a mod");
    assert.equal(w.texts.filter(t => t.startsWith("+ Ziele x")).length, 1);
    w.go(400);
    assert.equal(w.run.buttons().length, 0, "nothing is left within the range");
});

test("before the hero only, as on the PC: one tap goes on with what comes into the focus", () => {
    const w = world({ range: 0, things: [herb(100, { ahead: true }), herb(150, { ahead: true }), herb(120)], bodies: [{ x: 200, ahead: true, loot: [{ name: "Mięso", count: 2 }] }, { x: 90, loot: [{ name: "Kieł", count: 1 }] }] });
    w.run.press("loot"); w.go(600);
    assert.deepEqual(w.bag, ["Ziele 1", "Ziele 1", "Mięso 2"]);
});

test("what belongs to somebody is not taken in passing, only when the player begins with it", () => {
    const things = () => [herb(200, { ahead: true }), { name: "Kubek", x: 250, owned: true }, { name: "Talerz", x: 260, room: true }];
    const w = world({ things: things(), bodies: [{ x: 80, unconscious: true, loot: [{ name: "Złoto", count: 9 }] }], chests: [{ x: 280, ahead: true, loot: [{ name: "Miecz", count: 1 }] }] });
    w.run.press("loot"); w.go(600);
    assert.deepEqual(w.bag, ["Ziele 1"]);
    const thief = world({ things: things().slice(1).map(t => ({ ...t, ahead: true })) });
    thief.run.press("loot"); thief.go(600);
    assert.deepEqual(thief.bag, ["Kubek 1", "Talerz 1"]);
    const robber = world({ bodies: [{ x: 80, ahead: true, unconscious: true, loot: [{ name: "Złoto", count: 9 }] }] });
    robber.run.press("loot"); robber.go(100);
    assert.deepEqual(robber.bag, ["Złoto 9"]);
});

test("the key that is held down goes on while the hero walks, its repeats do nothing", () => {
    const things = [herb(100)], w = world({ things, keyDown: true });
    w.run.key("V"); w.go(1000);
    things.push(herb(200)); w.run.key("V"); w.go(100);
    assert.equal(w.bag.length, 2);
    w.held.V = false; w.go(400);
    things.push(herb(200)); w.go(400);
    assert.equal(w.bag.length, 2, "the key is up: the end");
});

test("what the game refuses is tried once, a fight and the settings are respected", () => {
    const w = world({ things: [herb(100), { name: "Kamień", x: 50 }], refuse: ["Kamień"], off: ["AnimatedText"] });
    w.run.press("loot"); w.go(600);
    assert.deepEqual(w.bag, ["Ziele 1"]);
    assert.deepEqual(w.said, ["Zieleą x1"]);
    for (const more of [{ off: ["LootInDanger"], weapon: 3 }, { off: ["LootItems"] }]) {
        const q = world({ things: [herb(100)], ...more });
        q.go(400);
        assert.equal(q.run.buttons().length, 0);
        q.run.press("loot"); q.go(600);
        assert.deepEqual(q.bag, []);
    }
});
