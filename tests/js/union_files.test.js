// The files of the engine for the plugins (mods/union/lib/files.js): a plugin makes a file of the volumes and asks whether it is there
// through the table of its virtual functions, as UNION_ABI of New Balance counts the pictures of the loading of a world.
"use strict";

const test = require("node:test");
const assert = require("node:assert");
const { createFiles } = require("../../mods/union/lib/files.js");
const SITES = require("../../mods/union/lib/sites.js");

/// the memory of the plugins: a zSTRING keeps its text at +8, the answers are kept by their address
function process() {
    const words = new Map(), texts = new Map(), answers = new Map();
    let next = 0x20000000;
    const union = {
        u32: (a, v) => v === undefined ? (words.get(a) || 0) : words.set(a, v >>> 0),
        str: (a, v) => v === undefined ? (texts.get(a) || "") : texts.set(a, v),
        alloc(size) { const a = next; next += (size + 15) & ~15; return a; },
        freed: [],
        free(a) { union.freed.push(a); },
        define(address, how, fn) { answers.set(address, { how, fn }); }
    };
    /// a zSTRING with the text, where it is made
    const makeText = (ptr, text) => { const t = union.alloc(text.length + 1); union.str(t, text); union.u32(ptr + 8, t); };
    const textOf = ptr => { const t = union.u32(ptr + 8); return t === 0 ? "" : union.str(t); };
    /// the plugin calls the function of the engine at the address, with the places on the stack that the table tells
    const call = (address, self, ...args) => {
        const a = answers.get(address);
        assert.ok(a, `0x${address.toString(16)} is answered`);
        assert.strictEqual(args.length, a.how.args || 0, `the places of 0x${address.toString(16)}`);
        return a.fn(self, ...args);
    };
    return { union, makeText, textOf, call, answers };
}

for (const gothic of ["G2", "G1"]) {
    test(`${gothic}: a file of the volumes is there when the game has one of its name`, () => {
        const p = process();
        const files = createFiles({ union: p.union, gothic, makeText: p.makeText, setText: p.makeText, textOf: p.textOf, exists: name => name === "LOADING_NEWWORLD_01-C.TEX", own: new Set(), log() { } });
        files.define();
        const S = SITES[gothic], make = S.files.make;
        const name = p.union.alloc(32);
        p.makeText(name, "/_work/data/textures/_compiled/LOADING_NEWWORLD_01-C.TEX");
        // zfactory->CreateZFile(name), then file->Exists() by the slot 0x94 of its table
        const file = p.call(make["zCObjectFactory::CreateZFile(zSTRING const&)"][0], 0x9000, name);
        assert.ok(file >= 0x20000000);
        const table = p.union.u32(file);
        const exists = p.union.u32(table + 0x94);
        assert.strictEqual(p.call(exists, file), 1);
        assert.strictEqual(p.textOf(file + S.fields.zFILE_FILE_filename), "LOADING_NEWWORLD_01-C");
        assert.strictEqual(p.textOf(file + S.fields.zFILE_FILE_ext), "TEX");
        assert.strictEqual(p.textOf(file + S.fields.zFILE_FILE_dir), "\\_WORK\\DATA\\TEXTURES\\_COMPILED\\");
        // the next one is not there
        p.makeText(name, "/_work/data/textures/_compiled/LOADING_NEWWORLD_02-C.TEX");
        const second = p.call(make["zCObjectFactory::CreateZFile(zSTRING const&)"][0], 0x9000, name);
        assert.strictEqual(p.call(exists, second), 0);
        // Exists(name) at the slot before it
        assert.strictEqual(p.call(p.union.u32(table + 0x90), second, name), 0);
        // the scalar deleting destructor lets the memory of a file that was made here go
        p.call(p.union.u32(table), file, 1);
        assert.deepStrictEqual(p.union.freed, [file]);
    });

    test(`${gothic}: a file on the stack of a plugin tells the name of the world`, () => {
        const p = process();
        const files = createFiles({ union: p.union, gothic, makeText: p.makeText, setText: p.makeText, textOf: p.textOf, exists: () => false, own: new Set(), log() { } });
        files.define();
        const S = SITES[gothic], make = S.files.make;
        const name = p.union.alloc(32), self = p.union.alloc(S.fields.zFILE_FILE_size), back = p.union.alloc(32);
        p.makeText(name, "NewWorld.zen");
        assert.strictEqual(p.call(make["zFILE_FILE::zFILE_FILE(zSTRING const&)"][0], self, name), self);
        // GetFilename() gives the name without its extension, as the original: the plugin makes LOADING_NEWWORLD_.. of it
        const slot = S.files.zFILE_FILE.find(s => s[0] === "GetFilename()");
        assert.strictEqual(p.call(slot[1], self, back), back);
        assert.strictEqual(p.textOf(back), "NEWWORLD");
        const file = S.files.zFILE_FILE.find(s => s[0] === "GetFile()");
        p.call(file[1], self, back);
        assert.strictEqual(p.textOf(back), "NEWWORLD.ZEN");
        // SetExt changes the complete path too
        const setExt = S.files.zFILE_FILE.find(s => s[0] === "SetExt(zSTRING)");
        const ext = p.union.alloc(8);
        p.union.str(ext, "SAV");
        p.call(setExt[1], self, 0, 0, ext, 3, 3);
        assert.strictEqual(p.textOf(self + S.fields.zFILE_FILE_complete_path), "NEWWORLD.SAV");
    });
}

test("the functions that run as they are in the program are not answered", () => {
    const p = process();
    const getFilename = SITES.G2.files.zFILE_FILE.find(s => s[0] === "GetFilename()")[1];
    createFiles({ union: p.union, gothic: "G2", makeText: p.makeText, setText: p.makeText, textOf: p.textOf, exists: () => false, own: new Set([getFilename]), log() { } }).define();
    assert.ok(!p.answers.has(getFilename));
    assert.ok(p.answers.has(SITES.G2.files.zFILE_FILE.find(s => s[0] === "Exists()")[1]));
});
