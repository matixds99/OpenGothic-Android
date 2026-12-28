// The places of Gothic2.exe that the scripts of a modification hook (Ikarus, LeGo): what the game says that it answers, it has to call.
"use strict";
const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), path = require("node:path");

const dir  = path.join(__dirname, "../../common/game/compatibility");
const read = f => fs.readFileSync(path.join(dir, f), "utf8").replace(/\/\/[^\n]*/g, "");
const addresses = new Map([...read("hookaddresses.h").matchAll(/(\w+)\s*=\s*(0x[0-9A-F]{6});/g)].map(m => [m[1], Number(m[2])]));
const hooks     = read("directmemory_hooks.cpp");
const list      = hooks.slice(hooks.indexOf("::isHookAnswered"));
const answered  = [...list.slice(0, list.indexOf("};")).matchAll(/HookAdr::(\w+)/g)].map(m => m[1]);

test("every place has its own address in the program", () => {
    assert.ok(addresses.size > 40);
    assert.strictEqual(new Set(addresses.values()).size, addresses.size);
});

test("the game calls every place that it says it answers", () => {
    const code = fs.readdirSync(dir).filter(f => f.endsWith(".cpp")).map(read).join("\n").replace(list.slice(0, list.indexOf("};")), "");
    // the slot of a save is written by DirectMemory::eventLoadGame itself, without the hook of LeGo
    const otherWay = new Set(["ReadSavegame"]);
    for (const name of answered) {
        assert.ok(addresses.has(name), name);
        if (otherWay.has(name)) continue;
        assert.match(code, new RegExp(`HookAdr::${name}\\b`), name);
    }
});

test("the rules of Archolos 2.0 are in JavaScript, the program has only the places and the functions", () => {
    const { HOOKS } = require("../../mods/union/lib/scripthooks.js");
    assert.deepStrictEqual(HOOKS.map(h => h.at).sort(), [0x6A1A0A, 0x736898, 0x762996, 0x749393, 0x7120E0, 0x662E60, 0x712B8D, 0x6C316B, 0x7446B0, 0x724D41, 0x4344A3, 0x43324C].sort());
    const all = files => files.map(f => fs.readFileSync(f, "utf8")).join("\n");
    const common = path.join(__dirname, "../../common");
    const sources = all(fs.readdirSync(common, { recursive: true }).filter(f => f.endsWith(".cpp")).map(f => path.join(common, f)));
    for (const h of HOOKS) {
        assert.ok(sources.includes(`"${h.place}"`), `${h.place} is a place of the game`);
        assert.ok(![...addresses.values()].includes(h.at), `${h.at.toString(16)} is not hooked by the program too`);
    }
    const engine = read("directmemory_engine.cpp");
    for (const at of [0x735EB0, 0x759530, 0x7597D0])       // DropUnconscious, AddEffect, RemoveEffect
        assert.match(engine, new RegExp(`register_thiscall\\(${at},`));
});
