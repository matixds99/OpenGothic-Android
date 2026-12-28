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

test("the places of Archolos 2.0 are answered", () => {
    for (const [name, at] of [["ArrowCollision", 0x6A1A0A], ["DoDie", 0x736898], ["OpenDeadNpc", 0x762996], ["PutInInv", 0x749393],
                              ["ItemDescription", 0x7120E0], ["TradeBegin", 0x662E60]]) {
        assert.ok(answered.includes(name), name);
        assert.strictEqual(addresses.get(name), at);
    }
    const engine = read("directmemory_engine.cpp");
    for (const at of [0x735EB0, 0x759530, 0x7597D0])       // DropUnconscious, AddEffect, RemoveEffect
        assert.match(engine, new RegExp(`register_thiscall\\(${at},`));
});

test("the events of the quests of Archolos 2.0 run in every frame, after the frame functions of LeGo", () => {
    const code = read("directmemory.cpp");
    const tick = code.slice(code.indexOf("void DirectMemory::tick("), code.indexOf("void DirectMemory::syncDiveBreath("));
    const lego = tick.indexOf('find_symbol_by_name("_FF_Hook")'), quests = tick.indexOf('find_symbol_by_name("KM_PerFrame")');
    assert.ok(lego > 0 && quests > lego);
    assert.match(tick.slice(quests), /call_function\(sym\)/);
});
