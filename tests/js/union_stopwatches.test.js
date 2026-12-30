// The stopwatches of Union (Common::Timer) of the characters whose turn does not come in every frame: mods/union/lib/stopwatches.js
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createStopwatches } = require("../../mods/union/lib/stopwatches.js");
const { importsOf } = require("../../mods/union/lib/types.js");

const NAMES = ["?Await@TimerBlock@Common@@QAE_NABIAB_N@Z", "?AwaitExact@TimerBlock@Common@@QAEIABIAB_N@Z", "?ClearUnused@Timer@Common@@QAEXXZ"];
const DLL = 0x10000000, CODE = [0x20000000, 0x20000100, 0x20000200];

/// a plugin with an import table, and the three functions of Shw32.dll
function memory(library = "Shw32.dll", other = false) {
    const bytes = new Map();
    const u8 = (a, v) => v === undefined ? bytes.get(a) || 0 : void bytes.set(a, v & 255);
    const u32 = (a, v) => { if (v === undefined) return (u8(a) | u8(a + 1) << 8 | u8(a + 2) << 16 | u8(a + 3) << 24) >>> 0; for (let i = 0; i < 4; ++i) u8(a + i, v >>> i * 8); };
    const put = (a, list) => list.forEach((b, i) => u8(a + i, b)), text = (a, t) => put(a, [...Buffer.from(t), 0]);
    const union = { u8, u32, u16: a => u8(a) | u8(a + 1) << 8, str(a) { let t = ""; for (; u8(a) !== 0; ++a) t += String.fromCharCode(u8(a)); return t; }, alloc: () => 0x30000010 };
    u32(DLL, 0x5A4D); u32(DLL + 0x3C, 0x80); u32(DLL + 0x80 + 24 + 96 + 8, 0x400);
    u32(DLL + 0x400, 0x500); u32(DLL + 0x40C, 0x480); u32(DLL + 0x410, 0x600); text(DLL + 0x480, library);
    u32(DLL + 0x500, 0x80000005);                            // one by its number
    NAMES.forEach((n, i) => { u32(DLL + 0x504 + i * 4, 0x700 + i * 0x80); text(DLL + 0x702 + i * 0x80, n); u32(DLL + 0x604 + i * 4, CODE[i]); });
    for (const c of CODE.slice(0, 2)) put(c + 6, [0x80, 0x7E, 0x0C, 0x00, 0x74, 0x04, 0xC6, 0x46, 0x0C, other ? 1 : 0]);
    put(CODE[2] + 0x20, [0x80, 0x7C, 0x38, 0x0C, 0x00, 0x74, 0x20]); put(CODE[2] + 0x47, [0xC6, 0x44, 0x38, 0x0C, 0x01]);
    return { union, read: (a, n) => Array.from({ length: n }, (_, i) => u8(a + i)), sign: () => u8(0x30000010) };
}

test("the functions of another library that a plugin has asked for", () => {
    const { union } = memory();
    assert.deepEqual([...importsOf(union, { base: DLL, size: 0x2000 }, "SHW32.DLL", NAMES.slice(1))], [[NAMES[1], CODE[1]], [NAMES[2], CODE[2]]]);
    assert.equal(importsOf(union, { base: DLL, size: 0x2000 }, "OTHER.DLL", NAMES).size, 0);
    assert.equal(importsOf(union, { base: 0x50000000, size: 0x2000 }, "SHW32.DLL", NAMES).size, 0);
});

test("what is asked in the frame goes as before, what a character asks stays for about a second and a half", () => {
    const m = memory(), s = createStopwatches({ union: m.union });
    s.find({ base: DLL, size: 0x2000 });
    assert.equal(s.works(), true);
    // mov al, [sign]; mov [esi+0xC], al
    assert.deepEqual(m.read(CODE[0] + 6, 10), [0xA0, 0x10, 0, 0, 0x30, 0x88, 0x46, 0x0C, 0x90, 0x90]);
    assert.deepEqual(m.read(CODE[1] + 6, 10), m.read(CODE[0] + 6, 10));
    assert.deepEqual(m.read(CODE[2] + 0x20, 7), [0x80, 0x7C, 0x38, 0x0C, 0x01, 0x75, 0x20]);
    assert.deepEqual(m.read(CODE[2] + 0x47, 5), [0xFE, 0x44, 0x38, 0x0C, 0x90]);
    assert.equal(256 - m.sign(), 90);
    let inside = -1;
    for (let i = 0; i < 80; ++i) assert.equal(s.frame(33, () => { inside = m.sign(); return "x"; }), "x");
    assert.equal(inside, 0);
    assert.equal(256 - m.sign(), 45);
    assert.throws(() => s.frame(33, () => { throw new Error("x"); }));
    assert.notEqual(m.sign(), 0);
});

test("another version of Union, or no Union: nothing is changed", () => {
    const m = memory("Shw32.dll", true), log = [], s = createStopwatches({ union: m.union, log: t => log.push(t) }), before = m.read(CODE[2], 0x60);
    s.find({ base: DLL, size: 0x2000 }); s.find({ base: DLL, size: 0x2000 });
    assert.equal(s.works(), false);
    assert.equal(log.length, 1);
    assert.deepEqual(m.read(CODE[2], 0x60), before);
    assert.equal(s.frame(16, () => 5), 5);
    const none = memory("ZLIB.DLL"), t = createStopwatches({ union: none.union });
    t.find({ base: DLL, size: 0x2000 });
    assert.equal(t.works(), false);
});
