// Tests of the loader of the scripts of the plugins of Union (mods/union/lib/autorun.js): System/Autorun of zParserExtender (META,
// After, .src, the subfolders) and the patches of Ninja (Content_<game>.src, the helpers NINJA_*, Ninja_<PATCH>_Init after
// Init_Global) with a fake `union` and a fake `parser` of the game.
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const lib = name => require(path.join(__dirname, "..", "..", "mods", "union", "lib", name));
const { Script, createCompiler, T, F } = lib("compiler.js");
const { createAutorun } = lib("autorun.js");
const { machine } = require("./daedalus_machine.js");
const { programMemory } = require("./union_memory.js");

const GAME = `
class C_NPC { var int id; var string name; };
instance PC_Hero(C_NPC) { name = "Hero"; };
var int counter;
var int inits;
func int Value() { return 1; };
func void Init_Global() { counter = 0; };
func void Startup_World() { };
func void Init_World() { };
`;

/// the GOTHIC.DAT of the tests: compiled from GAME, with PRINTI of the engine
function gameDat() {
    const sc = new Script([["PRINTI", T.FUNC, F.CONST | F.EXTERNAL, 1, -1, 0, T.VOID], ["PRINTI.PAR0", T.INT, 0, 1, -1, -1, T.VOID]], () => 0, new Uint8Array(0));
    const r = createCompiler(sc).compile([{ name: "GAME.D", text: GAME }], { merge: "error" });
    assert.ok(r.ok, r.error);
    return sc;
}

/// what the game gives to the handler of the event "parser", and the script after parser.apply
function fakeParser(dat) {
    const p = {
        applied: null,
        symbols: () => dat.syms.map(s => [s.name, s.type, s.flags, s.count, s.parent, s.address, s.rtype]),
        value: (i, k) => dat.get(dat.syms[i], k),
        code: () => dat.code.slice().buffer,
        apply(ch) {
            assert.equal(ch.base, dat.syms.length);
            p.applied = ch;
        },
        /// the script of the game after the changes: the old symbols with the new names and addresses, the new ones behind them
        result() {
            const ch = p.applied;
            const rows = dat.syms.map(s => [s.name, s.type, s.flags, s.count, s.parent, s.address, s.rtype]);
            for (const [i, n] of ch.renames) rows[i][0] = n;
            for (const [i, a] of ch.addresses) rows[i][5] = a;
            for (const [i, a] of ch.parents) rows[i][4] = a;
            const added = ch.symbols.map(s => [s.name, s.type, s.flags, s.count, s.parent, s.address, s.rtype]);
            const all = [...rows, ...added], base = dat.syms.length;
            const written = new Map(ch.values.map(([i, k, v]) => [`${i}:${k}`, v]));
            const sc = new Script(all, (i, k) => i < base ? (written.has(`${i}:${k}`) ? written.get(`${i}:${k}`) : dat.get(dat.syms[i], k)) : (ch.symbols[i - base].values || [])[k], new Uint8Array(ch.code));
            for (let i = base; i < all.length; i++) sc.syms[i].values = ch.symbols[i - base].values;
            return sc;
        }
    };
    return p;
}

/// `files` {path: text} of the folder and the volumes, `ninja` [patch names]
function fakeUnion(files, ninja = [], settings = {}) {
    const up = Object.fromEntries(Object.entries(files).map(([k, v]) => [k.toUpperCase(), v]));
    return {
        scripts: () => Object.keys(up).filter(k => k.startsWith("SYSTEM/AUTORUN/") && /\.(D|SRC)$/.test(k)).sort()
            .map(k => ({ name: k.slice(k.lastIndexOf("/") + 1), where: "test.vdf", path: k })),
        ninja: () => ninja.map(n => ({ name: n.toUpperCase(), where: `${n}.vdf`, path: `NINJA/${n.toUpperCase()}` })),
        text: p => { const k = p.toUpperCase().replace(/\\/g, "/"); return k in up ? up[k] : null; },
        setting: (section, key) => settings[`${section}.${key}`] ?? null
    };
}

const EVENT = { name: "GAME", file: "GOTHIC.DAT", engine: "G2A", mod: "GOTHICGAME", vdfs: [] };

test("zParserExtender: META, After, .src, the subfolders and MergeMode", () => {
    const dat = gameDat(), parser = fakeParser(dat), logs = [];
    const union = fakeUnion({
        "System/Autorun/A_Hook.d": "META { Parser = Game; After = Api.d; };\nfunc int Value() { return Value_Old() + Api_Plus(); };",
        "System/Autorun/Api/Api.d": "func int Api_Plus() { return 10; };",
        "System/Autorun/B_Menu.d": "META { Parser = Menu; };\ninstance MENU_X(C_NPC) { };",
        "System/Autorun/C_G1.d": "META { Engine = G1; };\nfunc int OnlyG1() { return 1; };",
        "System/Autorun/D_Mod.d": "META { Mod = Other.mod; };\nfunc int OnlyOther() { return 1; };",
        "System/Autorun/E_Missing.d": "META { After = Nothing.d; };\nfunc int Never() { return 1; };",
        "System/Autorun/F_Broken.d": "func int Broken() { return Unknown(); };",
        "System/Autorun/G_All.src": "Parts\\One.d\nParts\\T*.d",
        "System/Autorun/Parts/One.d": "func int One() { return Two() + 1; };",
        "System/Autorun/Parts/Two.d": "func int Two() { return 2; };",
        "System/Autorun/H_While.d": "META { NativeWhile = 1; };\nfunc int Loop() { var int i; while (i < 4) { i += 1; }; return i; };"
    });
    const a = createAutorun({ union, log: t => logs.push(t) });
    assert.ok(a.any());
    a.onParser(EVENT, parser);
    const by = Object.fromEntries(a.results().map(r => [r.name, r]));
    assert.equal(by["A_HOOK.D"].state, "compiled");
    assert.equal(by["API.D"].state, "compiled");
    assert.equal(by["B_MENU.D"], undefined, "a script of another parser is not a part of this one");
    assert.match(by["C_G1.D"].detail, /for G1, the game is G2A/);
    assert.match(by["D_MOD.D"].detail, /only with OTHER\.MOD/);
    assert.match(by["E_MISSING.D"].detail, /NOTHING\.D of After is not there/);
    assert.equal(by["F_BROKEN.D"].state, "failed");
    assert.match(by["F_BROKEN.D"].detail, /^F_BROKEN\.D:1: 'UNKNOWN' is not known/);
    assert.equal(by["G_ALL.SRC"].state, "compiled");
    assert.equal(by["H_WHILE.D"].state, "compiled");

    const sc = parser.result(), vm = machine(sc);
    assert.equal(vm.call("VALUE"), 11);
    assert.equal(vm.call("ONE"), 3);
    assert.equal(vm.call("LOOP"), 4);
    assert.equal(sc.find("ONLYG1"), null);
    assert.equal(sc.find("NEVER"), null);
    assert.equal(sc.find("BROKEN"), null);

    // the same files for Gothic 1 with the volume of the other modification: C and D are there now
    const p1 = fakeParser(gameDat()), b = createAutorun({ union, log: () => { } });
    b.onParser({ ...EVENT, engine: "G1", vdfs: ["Other.mod"] }, p1);
    const s1 = p1.result();
    assert.ok(s1.find("ONLYG1") && s1.find("ONLYOTHER"));

    // without MergeMode a name that is there is an error
    const p2 = fakeParser(gameDat()), c = createAutorun({ union: fakeUnion({ "System/Autorun/X.d": "func int Value() { return 5; };" }, [], { "zParserExtender.MergeMode": "0" }) });
    c.onParser(EVENT, p2);
    assert.match(c.results()[0].detail, /MergeMode is off/);
    assert.equal(p2.applied, null, "nothing changed, nothing is given to the game");
});

test("Ninja: Content of the game, the helpers and the init after Init_Global", () => {
    const dat = gameDat(), parser = fakeParser(dat), logs = [];
    const union = fakeUnion({
        "Ninja/First/Content_G2.src": "Content\\First.d",
        "Ninja/First/Content/First.d": "func int Value() { return 7; };\nfunc void Ninja_First_Init() { inits += 1; };",
        "Ninja/First/Content_G130.src": "Content\\Classic.d",
        "Ninja/Second/Content_G2.src": "Ikarus\nSecond.d",
        "Ninja/Second/Second.d": "func int Second() { return 2; };",
        "Ninja/Third/Content.src": "Third.d",
        "Ninja/Third/Third.d": "func int Third() { return 3; };",
        "Ninja/Fourth/Content_G2.src": "Fourth.d",
        "Ninja/Fourth/Fourth.d": "const int NINJA_VERSION = 0;\nfunc int Fourth() { return NINJA_VERSION + NINJA_ID_FOURTH; };\nfunc void Ninja_Fourth_Init() { inits += 10; };"
    }, ["Fourth", "Third", "Second", "First"]);
    const a = createAutorun({ union, log: t => logs.push(t) });
    a.onParser(EVENT, parser);
    const by = Object.fromEntries(a.results().map(r => [r.name, r]));
    assert.equal(by.FIRST.state, "compiled");
    assert.match(by.SECOND.detail, /needs Ikarus of Ninja/);
    assert.equal(by.THIRD, undefined, "Content without the postfix of the game is not read");
    assert.equal(by.FOURTH.state, "compiled");

    const sc = parser.result(), vm = machine(sc);
    assert.equal(vm.call("VALUE"), 7);
    assert.equal(sc.find("VALUE_OLD"), null, "Ninja replaces, there is no _OLD");
    // the patches go from the oldest volume: FIRST is 0, SECOND 1, FOURTH 2; its own constant NINJA_VERSION is filled after it
    assert.equal(vm.call("FOURTH"), 2000 + 2);
    assert.equal(sc.get(sc.find("NINJA_MODNAME"), 0), "GOTHICGAME");
    vm.call("INIT_GLOBAL");
    assert.equal(vm.values[sc.find("INITS").index][0], 11);
    assert.ok(logs.some(t => /NINJA_FIRST_INIT, NINJA_FOURTH_INIT after INIT_GLOBAL/.test(t)));

    // Gothic 1: after Init_<world>
    const p1 = fakeParser(gameDat()), b = createAutorun({ union: fakeUnion({ "Ninja/P/Content_G1.src": "P.d", "Ninja/P/P.d": "func void Ninja_P_Init() { inits = 5; };" }, ["P"]) });
    b.onParser({ ...EVENT, engine: "G1" }, p1);
    const s1 = p1.result(), v1 = machine(s1);
    v1.call("INIT_GLOBAL");
    assert.equal(v1.values[s1.find("INITS").index][0], 0);
    v1.call("INIT_WORLD");
    assert.equal(v1.values[s1.find("INITS").index][0], 5);
});

test("the .patch files of Union: the blocks of the engine, the writes, what is not done", () => {
    const { parsePatch, applyPatches } = lib("unionpatch.js");
    const text = `// a patch
#engine [G1, G1A]
#patch [OnlyG1]
INT @0x00500000 = 1
#/patch
#/engine
#engine [G2A] GOTHIC II NOTR		Gothic2.exe 2.6 (fix)
#patch static [Fix]
HEX @0x00403100 = 'E9 EB 00'   ; three bytes
FLOAT @0x00402000 = 1.5
INT @ZenDef(0x1, 0x2, 0x3, 0x00403000) = -2
BOOL @0x00404000 = true
#/patch
#patch [Code]
HEX @0x00401000 = 'C3'
#/patch
#patch [Asm]
#assembler [0x00405000]
  mov eax, 1
#/assembler
#/patch
#patch [Var]
INT @MyValue = 3
#/patch
#/engine
#disable [Fix2]
`;
    const r = parsePatch(text, "G2A");
    const by = Object.fromEntries(r.patches.map(p => [p.name, p]));
    assert.equal(by.OnlyG1.matches, false);
    assert.equal(by.Fix.matches, true, "a comment after the brackets of #engine");
    assert.deepEqual(by.Fix.writes, [
        { type: "HEX", address: 0x403100, value: [0xE9, 0xEB, 0x00] }, { type: "FLOAT", address: 0x402000, value: 1.5 },
        { type: "INT", address: 0x403000, value: -2 }, { type: "BOOL", address: 0x404000, value: 1 }]);
    assert.ok(by.Asm.unsupported.length > 0);
    assert.ok(by.Var.unsupported.length > 0);
    assert.deepEqual(r.disabled, ["FIX2"]);

    // the memory of the plugins with the header of a program: code at 0x401000, data at 0x402000
    const { union, bytes } = programMemory();
    const files = { "SYSTEM/UNION.PATCH": text, "SYSTEM/OFF.PATCH": "#disable [Fix]\n" };
    Object.assign(union, {
        patches: () => [{ name: "UNION.PATCH", where: "System", path: "SYSTEM/UNION.PATCH" }, { name: "OFF.PATCH", where: "System", path: "SYSTEM/OFF.PATCH" }],
        text: p => files[p] ?? null
    });
    const written = () => bytes.size;
    // the program of the game is not in the memory of the plugins: nothing is written
    assert.equal(applyPatches({ union, game: "G2", ready: false })[0].state, "waiting");
    assert.equal(written(), 0);
    // #disable of another file turns Fix off; Code changes code, Asm too: they are not written, Var is not read
    const out = applyPatches({ union, game: "G2", ready: true });
    assert.equal(out[0].state, "part");
    assert.match(out[0].detail, /Fix: disabled/);
    assert.match(out[0].detail, /Code: not needed in OpenGothic/);
    assert.match(out[0].detail, /Asm: not needed in OpenGothic/);
    assert.match(out[0].detail, /Var: not done/);
    assert.equal(written(), 0);
    delete files["SYSTEM/OFF.PATCH"];
    const done = applyPatches({ union, game: "G2", ready: true });
    assert.equal(done[0].state, "part");
    assert.equal(bytes.get(0x403101), 0xEB);
    assert.equal(bytes.get(0x401000), undefined, "the code of the program stays as it is");
    assert.match(done[0].detail, /4 writes/);
});


test("autorun: a handler that stops (the memory is full) is one row in the report, in words", () => {
    const { createAutorun } = require("../../mods/union/lib/autorun.js");
    const logs = [];
    const a = createAutorun({ union: { scripts: () => [], ninja: () => [], patches: () => [], text: () => null, setting: () => null }, log: t => logs.push(t) });
    a.failed({ name: "GAME" }, null);
    const r = a.results();
    assert.equal(r.length, 1);
    assert.equal(r[0].state, "failed");
    assert.match(r[0].detail, /memory of the mods is full/);
    assert.match(logs[0], /\(GAME\): failed/);
});
