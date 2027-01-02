// The places of the buttons on the screen of a phone (mods/union/lib/buttons.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { placeButtons } = require("../../mods/union/lib/buttons.js");
const b = (id, slot, more = {}) => ({ id, slot, text: id, on: true, ...more });
const ids = (...a) => placeButtons(...a).map(x => x && x.id);

test("the loot has a place of its own, the sprint stays where it is", () => {
    const sprint = b("sprint", 0), loot = b("loot", 4, { color: "#3CB44B" });
    assert.deepEqual(ids([sprint], 5), ["sprint"]);
    assert.deepEqual(ids([loot, sprint], 5), ["sprint", null, null, null, "loot"]);
    assert.equal(placeButtons([loot], 5)[4].color, "#3CB44B");
});

test("an older program with four places: the loot takes a free one, never the one of the sprint", () => {
    const all = [b("loot", 4), b("sprint", 0), b("arrows", 1)];
    assert.deepEqual(ids(all, 4), ["sprint", "arrows", "loot"]);
    assert.deepEqual(ids([...all, b("summons", 2), b("combo", 3)], 4), ["sprint", "arrows", "summons", "combo"], "there is no room");
});

test("the window NB has the sixth place, in a program without it a free one, not the one of the loot", () => {
    const all = [b("sprint", 0), b("loot", 4), b("nb", 5)];
    assert.deepEqual(ids(all, 6), ["sprint", null, null, null, "loot", "nb"]);
    assert.deepEqual(ids(all, 5), ["sprint", "nb", null, null, "loot"]);
});

test("two buttons for one place: the later one goes to a free one, not to the one of the loot", () => {
    assert.deepEqual(ids([b("torch", 1), b("arrows", 1)], 5), ["arrows", "torch"]);
    assert.deepEqual(ids([b("a", 0), b("b", 1), b("c", 2), b("d", 3), b("e", 3)], 5), ["a", "b", "c", "d"]);
    assert.deepEqual(ids([], 5), []);
});

test("the potions have the seventh place, in a program without it a free one", () => {
    const all = [b("sprint", 0), b("loot", 4), b("nb", 5), b("quick", 6)];
    assert.deepEqual(ids(all, 7), ["sprint", null, null, null, "loot", "nb", "quick"]);
    assert.deepEqual(ids(all, 6), ["sprint", "quick", null, null, "loot", "nb"]);
});
