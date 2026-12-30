// The addresses of the engine that Shw32.dll looks for at the start of a plugin are kept (mods/union/lib/engineaddresses.js)
"use strict";
const test = require("node:test"), assert = require("node:assert");
const { createEngineAddresses } = require("../../mods/union/lib/engineaddresses.js");
const { exportsOf } = require("../../mods/union/lib/types.js");

const DLL = 0x10000000, FIND = 0x10001000, GONE = 0x10002000, FREE = 0x502D70;
const NAMES = { "??1CStringA@Common@@UAE@XZ": GONE, "?FindEngineAddress@Gothic_II_Addon@@YAIVCStringA@Common@@0@Z": FIND, "?Zzz@@YAXXZ": 0x10003000 };

/// Shw32.dll with its exports, and a small processor for the code that the mod writes
function computer({ begin = [0x55, 0x8B, 0xEC, 0x6A, 0xFF], stamp = 5, missing = false } = {}) {
    const bytes = new Map(), answers = new Map(), run = { searched: 0, freed: [] };
    let next = 0x30000000;
    const u8 = (a, v) => v === undefined ? bytes.get(a) || 0 : void bytes.set(a, v & 255);
    const u32 = (a, v) => { if (v === undefined) return (u8(a) | u8(a + 1) << 8 | u8(a + 2) << 16 | u8(a + 3) << 24) >>> 0; for (let i = 0; i < 4; ++i) u8(a + i, v >>> i * 8); };
    const u16 = (a, v) => v === undefined ? u8(a) | u8(a + 1) << 8 : (u8(a, v), u8(a + 1, v >> 8));
    const text = (a, t) => [...Buffer.from(t), 0].forEach((b, i) => u8(a + i, b));
    u32(DLL, 0x5A4D); u32(DLL + 0x3C, 0x80); u32(DLL + 0x88, stamp); u32(DLL + 0x80 + 24 + 96, 0x400);
    const names = Object.keys(NAMES).sort();
    u32(DLL + 0x418, names.length); u32(DLL + 0x41C, 0x500); u32(DLL + 0x420, 0x600); u32(DLL + 0x424, 0x700);
    names.forEach((n, i) => { const k = names.length - 1 - i; u32(DLL + 0x500 + k * 4, NAMES[n] - DLL); u32(DLL + 0x600 + i * 4, 0x800 + i * 0x80); u16(DLL + 0x700 + i * 2, k); text(DLL + 0x800 + i * 0x80, n); });
    begin.forEach((b, i) => u8(FIND + i, b));
    const union = {
        u8, u16, u32, str(a) { let t = ""; for (; u8(a) !== 0; ++a) t += String.fromCharCode(u8(a)); return t; }, alloc: n => { const p = next; next += n + 16; return p; },
        load(name) { if (missing) throw new Error(`no plugin ${name}`); return { name, base: DLL, size: 0x4000, patches: [] }; },
        define(a, how, fn) { assert.deepEqual(how, { args: 2, cdecl: true }); answers.set(a, fn); }
    };
    /// FindEngineAddress(name, type) as the plugin calls it: only the instructions of the mod are known
    function find(name, type, address) {
        let esp = 0x20001000, ip = FIND, zero = false;
        const r = { eax: 0, ecx: 0, ebp: 0x1234, esi: 0x77 }, push = v => u32(esp -= 4, v), pop = () => { const v = u32(esp); esp += 4; return v; };
        const string = (at, t) => { const p = union.alloc(t.length + 1); text(p, t); [1, 2, t === "" ? 0 : p, t.length, 0].forEach((v, i) => u32(at + i * 4, v)); };
        esp -= 40; string(esp, name); string(esp + 20, type); push(0xAAAA);
        const args = esp + 4;
        for (let n = 0; n < 200; ++n) {
            if (ip === 0xAAAA) { assert.deepEqual([esp, r.ebp, r.esi], [args, 0x1234, 0x77]); return r.eax; }
            if (ip === GONE) { run.freed.push(union.str(u32(r.ecx + 8))); ip = pop(); continue; }
            if (ip === FREE) { r.eax = answers.get(FREE)(u32(esp + 4), u32(esp + 8)) >>> 0; ip = pop(); continue; }
            if (ip === FIND + 5) { ++run.searched; assert.equal(union.str(u32(r.ebp + 8 + 8)), name); assert.equal(u32(r.ebp + 28 + 12), type.length); esp = r.ebp; r.ebp = pop(); r.eax = address; ip = pop(); continue; }
            const op = [u8(ip), u8(ip + 1), u8(ip + 2)], small = v => v << 24 >> 24, is = (...b) => b.every((v, i) => op[i] === v), far = () => ip + 5 + u32(ip + 1) >>> 0;
            if (is(0xE9)) ip = far();
            else if (is(0xE8)) { push(ip + 5); ip = far(); }
            else if (is(0x55)) { push(r.ebp); ++ip; }
            else if (is(0x56)) { push(r.esi); ++ip; }
            else if (is(0x50)) { push(r.eax); ++ip; }
            else if (is(0x5E)) { r.esi = pop(); ++ip; }
            else if (is(0x5D)) { r.ebp = pop(); ++ip; }
            else if (is(0xC3)) ip = pop();
            else if (is(0x6A)) { push(small(op[1]) >>> 0); ip += 2; }
            else if (is(0x74)) ip += 2 + (zero ? small(op[1]) : 0);
            else if (is(0x8B, 0xEC)) { r.ebp = esp; ip += 2; }
            else if (is(0x8B, 0xF0)) { r.esi = r.eax; ip += 2; }
            else if (is(0x8B, 0xC6)) { r.eax = r.esi; ip += 2; }
            else if (is(0x85, 0xC0)) { zero = r.eax === 0; ip += 2; }
            else if (is(0x8D, 0x45)) { r.eax = r.ebp + op[2]; ip += 3; }
            else if (is(0x8D, 0x4D)) { r.ecx = r.ebp + op[2]; ip += 3; }
            else if (is(0xFF, 0x75)) { push(u32(r.ebp + op[2])); ip += 3; }
            else if (is(0x83, 0xC4)) { esp += op[2]; ip += 3; }
            else assert.fail(`an instruction ${op.map(v => v.toString(16))}`);
        }
        assert.fail("no end");
    }
    return { union, find, run };
}
const store = () => { const s = { value: null, sets: 0, get: () => s.value, set(v) { s.value = JSON.parse(JSON.stringify(v)); ++s.sets; } }; return s; };

test("the exports of a DLL by their names", () => {
    const { union } = computer();
    assert.deepEqual([...exportsOf(union, { base: DLL, size: 0x4000 }, [...Object.keys(NAMES), "?Aaa", "zzz"])], Object.entries(NAMES));
    assert.equal(exportsOf(union, { base: 0x50000000, size: 0x4000 }, Object.keys(NAMES)).size, 0);
});

test("the first start asks Shw32.dll, the next one knows the addresses", () => {
    const keep = store(), first = computer(), a = createEngineAddresses({ union: first.union, gothic: "G2", keep });
    assert.equal(a.begin(), true);
    assert.equal(first.find("&oCNpc::OnDamage_Hit", "void (__thiscall*)(void)", 0x666610), 0x666610);
    assert.equal(first.find("&oCNpc::OnDamage_Hit", "int (__thiscall*)(void)", 0x666620), 0x666620, "the type belongs to the name");
    assert.equal(first.find("0x123456", "", 0x123456), 0x123456);
    assert.equal(first.find("&oCNpc::Nothing", "", 0), 0);
    assert.equal(first.find("&oCNpc::OnDamage_Hit", "void (__thiscall*)(void)", 0), 0x666610, "known in the same start");
    assert.deepEqual([first.run.searched, first.run.freed.length], [4, 2]);
    assert.match(a.done(), /^5 functions of the engine for the hooks, 4 of them looked for by Shw32\.dll \(the next start/);
    const next = computer(), b = createEngineAddresses({ union: next.union, gothic: "G2", keep });
    b.begin();
    assert.equal(next.find("&oCNpc::OnDamage_Hit", "int (__thiscall*)(void)", 0), 0x666620);
    assert.equal(next.find("0x123456", "", 0), 0x123456);
    assert.equal(next.run.searched, 0);
    assert.deepEqual(next.run.freed, ["&oCNpc::OnDamage_Hit", "int (__thiscall*)(void)", "0x123456", ""], "the texts are given back");
    b.done();
    assert.equal(keep.sets, 1, "nothing new, nothing is written");
    // a name without an answer is not kept
    assert.equal(next.find("&oCNpc::Nothing", "", 0x777), 0x777);
});

test("another Shw32.dll begins anew", () => {
    const keep = store(), run = options => { const c = computer(options), a = createEngineAddresses({ union: c.union, gothic: "G2", keep }); a.begin(); c.find("&zCVob::Draw", "", 0x601000); a.done(); return c.run.searched; };
    assert.deepEqual([run(), run(), run({ stamp: 6 })], [1, 0, 1]);
});

test("without Shw32.dll, or with one that is not known, the plugins start as before", () => {
    const log = [], make = (c, gothic = "G2") => createEngineAddresses({ union: c.union, gothic, keep: store(), log: t => log.push(t) });
    assert.equal(make(computer({ missing: true })).begin(), false);
    assert.equal(make(computer(), "GS").begin(), false);
    assert.equal(log.length, 0);
    const other = computer({ begin: [0x55, 0x8B, 0xEC, 0x83, 0xEC] }), a = make(other);
    assert.equal(a.begin(), false);
    assert.equal(log.length, 1);
    assert.equal(other.union.u8(FIND), 0x55);
    assert.equal(a.done(), "");
});
