// The start of the module: in The Chronicles of Myrtana nothing of it runs, the game does their part itself (mods/union/main.js).
"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");

const UNION = path.join(__dirname, "../../mods/union");
const started = modification => {
    const loaded = [];
    // as the program does it (ModHost::loadMain): a script, not a module, so there is no `return` in it
    vm.runInNewContext(fs.readFileSync(path.join(UNION, "main.js"), "utf8"), { GothicJS: { modification }, console: { log() { } }, require: f => loaded.push(f) });
    return loaded;
};

test("the program starts main.js", () => {
    assert.equal(JSON.parse(fs.readFileSync(path.join(UNION, "manifest.json"), "utf8")).main, "main.js");
});

test("The Chronicles of Myrtana are played without the module, 1.x, 2.0 and the other languages", () => {
    for (const name of ["thechroniclesofmyrtana", "thechroniclesofmyrtanaen", "archolos"]) assert.deepEqual(started(name), [], name);
});

test("New Balance, Gothic and an older program get all of it", () => {
    for (const name of ["gothicii", "newbalance", "", undefined]) assert.deepEqual(started(name), ["./index.js"]);
});

test("the module is not a part of the program, the player adds it", () => {
    const cmake = fs.readFileSync(path.join(__dirname, "../../CMakeLists.txt"), "utf8");
    assert.deepEqual(/embed_builtin_mods\("[^"]*"([^)]*)\)/.exec(cmake)[1].trim().split(/\s+/), ["coop", "devtools"]);
});
