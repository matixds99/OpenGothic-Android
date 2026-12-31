// The places of the game in C++ (Scripting::Place): one of each name, the module asks only for places that are there, and the spare ones (docs/MODS.md)
// do nothing while no mod wraps them
"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { CALLS } = require("../../mods/union/lib/hooks.js");
const root = path.join(__dirname, "../..");

const files = fs.readdirSync(path.join(root, "common"), { recursive: true }).filter(f => /\.cpp$/.test(f)).map(f => fs.readFileSync(path.join(root, "common", f), "utf8"));
const places = files.flatMap(text => [...text.matchAll(/^\s*static Scripting::Place\s+(\w+)\s*\(\s*"([^"]+)",\s*("[^"]*"|\w[\w:]*)/gm)].map(m => ({ variable: m[1], name: m[2], args: m[3], text })));
const docs = fs.readFileSync(path.join(root, "docs/MODS.md"), "utf8");
const spare = [...docs.slice(docs.indexOf("Spare places")).matchAll(/^\| `([\w:#]+)` \| (?:`([\w,]+)`|the mob|) \|/gm)].map(m => ({ name: m[1], args: m[2] }));

test("a place is there once", () => {
    assert.ok(places.length > 150);
    const names = places.map(p => p.name.toLowerCase());
    assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), []);
});

test("the places that the module asks for are there", () => {
    const known = new Set(places.map(p => p.name));
    assert.deepEqual([...new Set(CALLS.map(c => c.place).filter(n => typeof n === "string" && n.includes("::") && !known.has(n)))], []);
});

test("the spare places are as the documentation says, and are asked only when a mod wraps them", () => {
    assert.equal(spare.length, 36);
    for (const s of spare) {
        const p = places.find(x => x.name === s.name);
        assert.ok(p, s.name);
        if (p.args.startsWith('"')) assert.equal(p.args.slice(1, -1), s.args || "", s.name);
        const uses = [...p.text.matchAll(new RegExp(`\\b${p.variable}\\b`, "g"))].length;
        const guarded = p.text.includes(`${p.variable}.isWrapped()`) || new RegExp(`(aiMessage|tradeAllowed)\\(${p.variable}\\b`).test(p.text);
        assert.ok(uses > 1 && guarded, s.name);
    }
});
