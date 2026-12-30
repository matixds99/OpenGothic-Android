// The parts of a mover after a savegame was loaded (mods/union/lib/moverparts.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createMoverParts } = require("../../mods/union/lib/moverparts.js");
const { createPlaces } = require("../../mods/union/lib/places.js");

function game(names = ["zCMover::Unarchive"]) {
    const wrapped = {}, log = [];
    const at = createPlaces({ list: () => names.map(name => ({ name })), wrap: (n, f) => { wrapped[n] = f; } });
    const on = createMoverParts({ around: at.around, log: t => log.push(t) });
    return { on, log, wrapped, ask: (...args) => { const r = wrapped["zCMover::Unarchive"](null, args, () => 0); return r === undefined ? 0 : r; } };
}

test("the parts go to where the mover is in the savegame", () => {
    const g = game();
    assert.equal(g.on, true);
    assert.equal(g.ask("Q105_MOVER_GOBLINCHEST", 12, 1), 1);
    assert.deepEqual(g.log, ["[mover] Q105_MOVER_GOBLINCHEST (12) is at its key 1 in the savegame, its parts go there too"]);
});

test("a mover at its first key has its parts where the world has them", () => {
    const g = game();
    assert.equal(g.ask("GATE", 3, 0), 0);
    assert.deepEqual(g.log, []);
});

test("the log does not become long, the parts go on", () => {
    const g = game();
    for (let i = 0; i < 100; ++i) assert.equal(g.ask("", i, 2), 1);
    assert.equal(g.log.length, 40);
    assert.match(g.log[0], /a mover without a name \(0\)/);
});

test("a program without the place", () => {
    const g = game([]);
    assert.equal(g.on, false);
    assert.deepEqual(g.wrapped, {});
});
