// The sliders for the drawing distance (mods/union/lib/drawdistance.js)
"use strict";
const test = require("node:test"), assert = require("node:assert");
const { createDrawDistance } = require("../../mods/union/lib/drawdistance.js");

function game(settings = {}) {
    const g = { given: [], settings };
    g.draw = createDrawDistance({ world: { setDrawDistance: (...a) => g.given.push(a) }, value: (s, k) => g.settings[`${s.toUpperCase()}.${k}`] ?? null, set: (id, v) => { g.settings[id] = v; } });
    return g;
}
const row = (g, id) => g.draw.view("pl").rows.find(r => r.id === id);

test("without a choice of the player the game draws as it did", () => {
    const g = game();
    g.draw.apply(); g.draw.apply();
    assert.deepEqual([g.given, row(g, "world").value, row(g, "npcs").value], [[], 1, 1]);
});

test("the sliders: at once, in steps, kept for the next start", () => {
    const g = game();
    g.draw.change("world", 0); g.draw.change("npcs", 0.226);
    assert.deepEqual(g.given, [[0.2, 0], [0.2, 3000]]);
    assert.deepEqual(g.settings, { "UNION.iWorldDistance": 20, "UNION.iNpcDistance": 30 });
    assert.ok(row(g, "npcs").hint.includes("30 m") && row(g, "world").hint.includes("20%"));
    g.draw.change("npcs", 0.221);
    assert.equal(g.given.length, 2, "the same step");
    const next = game(g.settings); next.draw.apply();
    assert.deepEqual(next.given, [[0.2, 3000]]);
    next.draw.change("world", 1); next.draw.change("npcs", 1);
    assert.deepEqual(next.given.at(-1), [1, 0]);
    assert.deepEqual(next.draw.view("pl").rows.map(r => r.type), ["slider", "slider"], "they stand among the rows of the graphics of the game");
});

test("a broken setting and an older program", () => {
    const g = game({ "UNION.iWorldDistance": "x", "UNION.iNpcDistance": -5 });
    g.draw.apply();
    assert.deepEqual(g.given, [[1, 1000]]);
    const old = createDrawDistance({ world: {}, value: () => null, set: () => { } });
    old.apply(); assert.equal(old.able, false);
});
