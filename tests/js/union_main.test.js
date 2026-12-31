// The start of the module: it is a mod of the player and not a part of the program, and the same file starts it in every game.
"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");

test("the program starts index.js, in every game", () => {
    assert.equal(JSON.parse(fs.readFileSync(path.join(__dirname, "../../mods/union/manifest.json"), "utf8")).main, "index.js");
});

test("the module is not a part of the program, the player adds it", () => {
    const cmake = fs.readFileSync(path.join(__dirname, "../../CMakeLists.txt"), "utf8");
    assert.deepEqual(/embed_builtin_mods\("[^"]*"([^)]*)\)/.exec(cmake)[1].trim().split(/\s+/), ["coop", "devtools"]);
});
