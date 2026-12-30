// Tests of the compiler of Daedalus of the module Union (mods/union/lib/compiler.js): the scripts of zParserExtender and Ninja are
// compiled into a script that is made from nothing, and a small machine of Daedalus (daedalus_machine.js) runs the bytecode.
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const { Script, createCompiler, readMeta, T, F } = require(path.join(__dirname, "..", "..", "mods", "union", "lib", "compiler.js"));
const { machine, toFloat } = require("./daedalus_machine.js");

// ---------------------------------------------------------------------------------------------------------- the tests
const BASE = `
const int TRUE  = 1;
const int FALSE = 0;
const int ATR_HITPOINTS = 0;
const string NAMES[2] = {"one", "two"};
class C_NPC { var int id; var string name; var int attribute[8]; };
prototype Npc_Default(C_NPC) { attribute[ATR_HITPOINTS] = 10; name = "default"; };
instance PC_Hero(Npc_Default) { name = "Hero"; id = 1; };
var C_NPC self;
var C_NPC hero;
var int counter;
func int Add(var int a, var int b) { return a + b; };
func int Twice(var int x) { return Add(x, x); };
func string Greet(var C_NPC slf) { return slf.name; };
func int Sub(var int a, var int b) { return a - b; };
func int Logic(var int a) { if a > 5 { return 1; } else if (a > 2) { return 2; } else { return 3; }; };
func void Count() { counter += 1; };
`;

/// a script that has only an external of the engine, PRINTI(int), as a DAT has it
function emptyScript() {
    return new Script([["PRINTI", T.FUNC, F.CONST | F.EXTERNAL, 1, -1, 0, T.VOID], ["PRINTI.PAR0", T.INT, 0, 1, -1, -1, T.VOID]],
        () => 0, new Uint8Array(0));
}

test("META at the beginning of a file", () => {
    const m = readMeta("  META { Parser = Game; MergeMode = 1; Engine = G2, G2A; After = A.d, b.D; Mod = GothicGame.mod; };\nfunc");
    assert.equal(m.present, true);
    assert.equal(m.parser, "GAME");
    assert.deepEqual(m.engine, ["G2", "G2A"]);
    assert.deepEqual(m.after, ["A.D", "B.D"]);
    assert.deepEqual(m.mods, ["GOTHICGAME.MOD"]);
    assert.equal(m.mergeMode, 1);
    assert.equal(readMeta("// comment\nMETA { Parser = Game; };").present, false);
});

test("hooks, NAME_OLD, namespaces, while, Ninja and extern", () => {
    const sc = emptyScript();
    const c = createCompiler(sc);
    const ok = (name, text, options) => { const r = c.compile([{ name, text }], options); assert.equal(r.error, ""); assert.ok(r.ok); return r; };
    const bad = (name, text, options) => { const r = c.compile([{ name, text }], options); assert.equal(r.ok, false); return r.error; };

    ok("BASE.D", BASE, { merge: "error" });
    const hook = ok("HOOK.D", `META { Parser = Game; MergeMode = 1; };
func int Add(var int x, var int y) { PrintI(x); return Add_Old(x, y) * 10; };
instance PC_Hero(C_NPC) { PC_Hero_Old(); name = "Pepe"; };
const int ATR_HITPOINTS = 0;
`, { merge: "error" });
    assert.deepEqual(hook.replaced.sort(), ["ADD", "ATR_HITPOINTS", "PC_HERO"]);
    for (const n of ["ADD_OLD", "ADD_OLD.A", "ADD.X", "PC_HERO_OLD"]) assert.ok(sc.find(n), n);

    // a file with an error leaves nothing
    const symbols = sc.syms.length, bytes = sc.code.length;
    assert.match(bad("AGAIN.D", "func int New1() { return 1; }; func int Add(var int a, var int b) { return 0; };", { merge: "error" }), /^AGAIN\.D:1: /);
    assert.match(bad("BROKEN.D", "func int New2() { return 1; }; func void F() { Unknown(); };"), /'UNKNOWN' is not known/);
    assert.match(bad("BROKEN2.D", 'func void F() { var int x; x = "text"; };'), /is an int, not a string/);
    bad("BROKEN3.D", "func void F( { };");
    assert.equal(sc.syms.length, symbols);
    assert.equal(sc.code.length, bytes);
    assert.equal(sc.find("NEW1"), null);
    assert.equal(sc.find("ADD.A"), null);

    ok("NS.D", `META { Namespace = Ext; };
func int Value() { return 7; };
func int Use() { return Value() + :Add(1, 1); };
namespace Inner { func int Deep() { return :Value() + 1; }; };
`);
    assert.ok(sc.find("EXT:VALUE") && sc.find("EXT:INNER:DEEP"));

    ok("LOOP.D", `META { NativeWhile = 1; };
func int Sum(var int n) {
  var int i; var int s;
  i = 0; s = 0;
  while (i < n) {
    i += 1;
    if (i == 3) { continue; };
    if (i > 5) { break; };
    s += i;
    Add(1, 2);
  };
  return s;
};
var float g;
const float F = -1.5;
func void SetG() { g = -2.5; };
func string Name() { return NAMES[1]; };
func int Neg(var int x) { return -x + Sub(10, 4) + (2 << 3) % 5; };
`);
    ok("HOOK2.D", "func int Add(var int a, var int b) { return Add_Old(a, b) + 1; };");
    assert.ok(sc.find("ADD_OLD@1"));
    ok("NINJA.D", "func string Greet(var C_NPC who) { return ConcatName(who); }; func string ConcatName(var C_NPC n) { return n.name; };", { merge: "replace" });
    assert.equal(sc.find("GREET_OLD"), null);
    ok("EXTERN.D", "extern func int Twice(var int x) { return 0; }; extern func int Third(var int x) { return x * 3; };", { merge: "error" });
    assert.ok(sc.find("THIRD"));
    assert.match(bad("SIG.D", "func void Add(var int a) { };"), /another signature/);

    let printed = 0;
    const vm = machine(sc, { PRINTI: (v) => { printed += v; } });
    // Twice calls Add with BL: the newest hook, which calls the first one, which calls the old code
    assert.equal(vm.call("TWICE", 3), 61);
    assert.equal(printed, 3);
    assert.equal(vm.call("ADD_OLD@1", 2, 5), 7);
    assert.equal(vm.call("EXT:USE"), 7 + 21);
    assert.equal(vm.call("EXT:INNER:DEEP"), 8);
    assert.equal(vm.call("SUM", 10), 12);
    assert.deepEqual([vm.call("LOGIC", 9), vm.call("LOGIC", 3), vm.call("LOGIC", 0)], [1, 2, 3]);
    assert.equal(vm.call("NEG", 5), -5 + 6 + 1);
    assert.equal(vm.call("THIRD", 4), 12);
    vm.call("SETG");
    assert.equal(toFloat(vm.values[sc.find("G").index][0]), -2.5);
    assert.equal(sc.get(sc.find("F"), 0), -1.5);
    assert.equal(vm.call("NAME"), "two");
    vm.call("COUNT");
    assert.equal(vm.values[sc.find("COUNTER").index][0], 1);

    const hero = vm.create("PC_HERO");
    assert.equal(hero["C_NPC.NAME"][0], "Pepe");
    assert.equal(hero["C_NPC.ID"][0], 1);
    assert.equal(hero["C_NPC.ATTRIBUTE"][0], 10);
});

test("the changes for the parser of the game", () => {
    const sc = emptyScript();
    const c = createCompiler(sc);
    assert.ok(c.compile([{ name: "BASE.D", text: BASE }], { merge: "error" }).ok);
    // what the game gives: the symbols and the code that are there, the values on demand
    const before = sc.syms.length;
    const game = new Script(sc.syms.map(s => [s.name, s.type, s.flags, s.count, s.parent, s.address, s.rtype]), (i, k) => sc.get(sc.syms[i], k), sc.code.slice());
    assert.equal(game.base, before);
    const g = createCompiler(game);
    const r = g.compile([{ name: "A.D", text: "META { MergeMode = 1; };\nconst int ATR_HITPOINTS = 3;\nfunc int Add(var int a, var int b) { return Add_Old(a, b) + 100; };" }]);
    assert.ok(r.ok, r.error);
    const ch = game.changes();
    assert.equal(ch.base, before);
    // the old values are written, the old function keeps its symbol and gets the new address, ADD_OLD and its frame are new
    assert.deepEqual(ch.values, [[sc.find("ATR_HITPOINTS").index, 0, 3]]);
    assert.deepEqual(ch.addresses.map(x => x[0]), [sc.find("ADD").index]);
    assert.deepEqual(ch.symbols.map(s => s.name), ["ADD_OLD", "ADD_OLD.A", "ADD_OLD.B"]);
    assert.ok(ch.code.byteLength > sc.code.length);
    assert.equal(machine(game).call("TWICE", 1), 102);
});

test("all the files of a patch or none", () => {
    const sc = emptyScript();
    const c = createCompiler(sc);
    assert.ok(c.compile([{ name: "BASE.D", text: BASE }], { merge: "error" }).ok);
    const n = sc.syms.length;
    const r = c.compile([{ name: "ONE.D", text: "func int One() { return 1; };" }, { name: "TWO.D", text: "func int Two() { return One() + Nothing; };" }]);
    assert.equal(r.ok, false);
    assert.match(r.error, /^TWO\.D:1: 'NOTHING' is not known/);
    assert.equal(sc.syms.length, n);
    assert.equal(sc.find("ONE"), null);
    // a file sees the functions of the one after it
    const ok = c.compile([{ name: "ONE.D", text: "func int One() { return Two() + 1; };" }, { name: "TWO.D", text: "func int Two() { return 2; };" }]);
    assert.ok(ok.ok, ok.error);
    assert.equal(machine(sc).call("ONE"), 3);
});

test("the old code is gone through once for all the compiles, with the same result", () => {
    const base = emptyScript();
    assert.ok(createCompiler(base).compile([{ name: "BASE.D", text: BASE }], { merge: "error" }).ok);
    const files = ["func int Add(var int a, var int b) { return Add_Old(a, b) + 100; };",
        "func int Sub(var int a, var int b) { return Sub_Old(a, b) + Add(a, b); };\nfunc int More(var int a) { return Twice(a) + 1; };",
        "func int Add(var int a, var int b) { return Add_Old(a, b) * 2; };\nfunc int Twice(var int x) { return Twice_Old(x) + Sub(x, 1); };"].map(t => `META { MergeMode = 1; };\n${t}`);
    const run = watched => {
        const game = new Script(base.syms.map(s => [s.name, s.type, s.flags, s.count, s.parent, s.address, s.rtype]), (i, k) => base.get(base.syms[i], k), base.code.slice()), c = createCompiler(game);
        let ways = 0;
        const relink = game.relink;
        game.relink = function (code) { ++ways; relink.call(this, code); };
        files.forEach((text, i) => { const r = c.compile([{ name: `F${i}.D`, text }]); assert.ok(r.ok, r.error); if (watched) assert.equal(game.code.length, game.codeLength); });
        const m = machine(game), code = Buffer.from(game.code);
        return { ways, code, results: [m.call("ADD", 1, 2), m.call("TWICE", 3), m.call("SUB", 9, 4), m.call("MORE", 3)] };
    };
    const once = run(false), each = run(true);
    assert.equal(once.ways, 1);
    assert.equal(each.ways, 3);
    assert.ok(once.code.equals(each.code));
    // Add: (a + b + 100) * 2; Sub: a - b + Add; Twice: Add + Sub(x, 1)
    assert.deepEqual(once.results, [206, 212 + 2 + 208, 5 + 226, 212 + 210 + 1]);
});
