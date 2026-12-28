"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { hookLines } = require("../../mods/union/lib/hooklist.js");

test("the list of the hooks fits into the lines of the log and nothing of it is lost", () => {
    const patches = Array.from({ length: 318 }, (_, i) => [0x72FF60 - i * 16, 5]);
    const lines = hookLines("UNION_ABI.DLL", patches, p => p[0] % 32 === 0);
    assert.ok(lines.length > 1);
    for (const l of lines) assert.ok(l.length <= 230, `${l.length}`);
    assert.match(lines[0], /^UNION_ABI\.DLL: hooks 1\/\d+: [+-]/);
    const words = lines.flatMap(l => l.split(": ")[2].split(" "));
    assert.equal(words.length, 318);
    for (const [a] of patches) assert.ok(words.includes((a % 32 === 0 ? "+" : "-") + a.toString(16).toUpperCase()));
});

test("a place that is changed twice stands once, no hooks give no lines", () => {
    assert.deepEqual(hookLines("A.DLL", [[0x401000, 5], [0x401000, 1]], p => p[1] === 1), ["A.DLL: hooks 1/1: +401000"]);
    assert.deepEqual(hookLines("A.DLL", [], () => true), []);
});
