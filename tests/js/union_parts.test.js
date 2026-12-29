// The parts of `made` in mods/union/index.js: the loop of every frame calls all of them, so each one needs what the loop calls. One without tick()
// stopped all plugins of New Balance (0.9.116 to 0.9.120).
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const UNION = path.join(__dirname, "..", "..", "mods", "union");
const index = fs.readFileSync(path.join(UNION, "index.js"), "utf8");

test("every part has enter() and tick()", () => {
    const from = index.indexOf("const made = {"), first = index.slice(from, index.indexOf("};", from));
    const makers = [...first.matchAll(/\b\w+: (create\w+)\(/g), ...index.matchAll(/^\s*made\.\w+ = (create\w+)\(/gm)].map(m => m[1]);
    assert.equal(makers.length, [...first.matchAll(/^\s*(?:const made = \{ )?\w+: \w+\(/gm)].length + [...index.matchAll(/\bmade\.\w+ = /g)].length, "a part is made in another way: this test has to know it");
    assert.ok(makers.length >= 5);
    const nothing = () => null;
    for (const name of makers) {
        const file = new RegExp(`\\b${name}\\b[^\\n]*require\\("(\\./lib/[^"]+)"\\)`).exec(index);
        assert.ok(file, name);
        const part = require(path.join(UNION, file[1]))[name]({ hero: nothing, rules: null, setting: nothing, exists: nothing, word: () => 0, game: {}, others: () => ({}), drawn: nothing, hasImage: nothing, npcVar: nothing, language: () => "pl", log() { } });
        for (const f of ["enter", "tick"]) assert.equal(typeof part[f], "function", `${name}: ${f}`);
    }
});

test("a part that fails does not stop the plugins", () => {
    assert.match(index, /Object\.entries\(made\)\) \{[^}]*?try \{ m\.tick\(/s);
});
