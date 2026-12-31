// An arrow that always hurts, as New Balance has it (lib/surehits.js).
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createSureHits } = require("../../mods/union/lib/surehits.js");

test("the arrows always hurt only while a plugin has taken the dice out of the program", () => {
    let word = 0x019D8D0F;
    const given = [], hits = createSureHits({ rules: { configure: o => given.push(o) }, game: "G2", word: a => { assert.equal(a, 0x6A1A16); return word; } });
    hits.enter(); hits.apply();
    assert.deepEqual(given, []);
    word = -1869574000;                                  // 0x90909090 as a number with a sign
    hits.apply(); hits.apply();
    assert.deepEqual(given, [{ sureShots: true }]);
    word = 0x019D8D0F;
    hits.apply();
    assert.deepEqual(given[1], { sureShots: false });
    createSureHits({ rules: { configure: () => assert.fail() }, game: "G1", word: () => 0x90909090 }).apply();
    createSureHits({ rules: { configure: () => assert.fail() }, game: "G2", word: () => { throw new Error("no program"); } }).apply();
});
