// A savegame from before an update of the modification (mods/union/lib/savesymbols.js): the numbers of the symbols of the old scripts become the
// ones of the scripts now. The scripts are made with the compiler of the module.
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const lib = name => require(path.join(__dirname, "..", "..", "mods", "union", "lib", name));
const { Script, createCompiler, T, F } = lib("compiler.js");
const { createSaveSymbols, matchSymbols, inOrder } = lib("savesymbols.js");

const CLASSES = `
class C_NPC { var int id; var string name[5]; };
class C_ITEM { var string visual; var string name; var int value; var int munition; var int magic; var func on_equip; var func on_state[4]; };
class C_INFO { var int nr; };
var C_NPC self; var C_ITEM item; const int PRICE = 7; const string BREAD = "Chleb";
prototype FoodProto(C_ITEM) { visual = "ItFo_Bread.3ds"; };
`;
const PEOPLE = `
func void ZS_Smith() { var int once; once = 1; };
func void ZS_Smith_Loop() { };
instance SMITH(C_NPC) { id = 10; name[0] = "Kowal"; };
instance GUARD(C_NPC) { id = 11; name[0] = "Strażnik"; };
`;
const eat = n => `func void Use_${n}() { var int healed; healed = 1; };\n`;
const item = (n, more) => `${eat(n)}instance IT_${n}(FoodProto) { name = "${n}"; value = PRICE; on_state[0] = Use_${n}; ${more || ""} };\n`;
const TALK = `var int Chapter;\ninstance DIA_SMITH(C_INFO) { nr = 1; };\nfunc void DIA_SMITH_Info() { };\ninstance DIA_GUARD(C_INFO) { nr = 2; };\n`;

function build(text) {
    const sc = new Script([], () => 0, new Uint8Array(0));
    const r = createCompiler(sc).compile([{ name: "GAME.D", text }], { merge: "error" });
    assert.ok(r.ok, r.error);
    const names = sc.syms.map(s => s.name), data = Int32Array.from(sc.syms.flatMap(s => [s.type, s.flags, s.count, s.parent, s.address, s.rtype || 0]));
    const kinds = Uint8Array.from(sc.syms, s => s.type === T.INSTANCE ? 1 : s.type >= T.FLOAT && s.type <= T.STRING && s.count > 0 && !(s.flags & (F.CONST | F.MEMBER)) ? 2 : 0);
    return { sc, names, kinds, at: n => names.indexOf(n.toUpperCase()),
        parser: { table: () => ({ names, data }), value: (i, k) => sc.syms[i].values ? sc.syms[i].values[k] : sc.get(sc.sym(i), k), code: () => new Uint8Array(sc.code).buffer } };
}
/// what a savegame without the names of the functions knows: the variables, and the instances in use
const saved = (s, used) => s.names.map((n, i) => s.kinds[i] === 2 || used.includes(n) ? n : "");

/// the symbols in the order of the compiler of the game: a local lies behind its function, not at the end
function ordered(s) {
    const local = n => n.includes(".") && s.names.indexOf(n) > s.names.indexOf("DIA_GUARD");
    const list = s.names.flatMap((n, i) => local(n) ? [] : [i, ...s.names.flatMap((m, k) => local(m) && m.startsWith(`${n}.`) ? [k] : [])]);
    const names = list.map(i => s.names[i]);
    return { names, kinds: Uint8Array.from(list, i => s.kinds[i]), at: n => names.indexOf(n.toUpperCase()) };
}

const OLD = build(CLASSES + PEOPLE + item("APPLE") + item("BEER") + item("CHEESE") + TALK);

test("new items before the old ones: everything of the savegame gets its new number", () => {
    const old = ordered(OLD), now = ordered(build(CLASSES + item("AXE") + item("BOOK") + PEOPLE + item("APPLE") + item("BEER") + item("CHEESE") + TALK));
    const r = matchSymbols(saved(old, ["SELF", "SMITH"]), old.kinds, now.names, now.kinds, false);
    for (const n of ["SMITH", "GUARD", "ZS_SMITH", "ZS_SMITH_LOOP", "IT_APPLE", "IT_BEER", "IT_CHEESE", "USE_BEER", "DIA_SMITH", "DIA_SMITH_INFO", "DIA_GUARD"])
        assert.equal(r.map[old.at(n)], now.at(n), n);
    assert.equal(r.lost, 0);
});

test("the numbers are never of another kind: an instance stays an instance (the error 'not an instance')", () => {
    const old = ordered(OLD), now = ordered(build(CLASSES + PEOPLE + item("APPLE") + item("NEW") + item("CHEESE") + "func void Extra() { };\n" + TALK));
    const r = matchSymbols(saved(old, []), old.kinds, now.names, now.kinds, false);
    r.map.forEach((n, i) => { if (n >= 0) assert.equal(now.kinds[n], old.kinds[i], old.names[i]); });
    for (const n of ["DIA_GUARD", "SMITH", "IT_APPLE", "USE_APPLE", "USE_CHEESE", "IT_CHEESE"]) assert.equal(r.map[old.at(n)], now.at(n), n);
    assert.equal(r.map[old.at("USE_BEER")], -1, "the function of the beer is not the one of the new item");
});

test("a savegame with the names (game/symtab) is exact, also when the order is another one", () => {
    const now = build(CLASSES + TALK + item("CHEESE") + item("APPLE") + PEOPLE);
    const names = OLD.names.map((n, i) => OLD.sc.syms[i].type >= T.FUNC ? n : "");
    const r = matchSymbols(names, new Uint8Array(names.length), now.names, now.kinds, true);
    names.forEach((n, i) => { if (n !== "") assert.equal(r.map[i], now.at(n), n); });
    assert.equal(r.map[OLD.at("IT_BEER")], -1);
    assert.equal(r.lost, 2, "the beer and its function");
});

test("an item with a new name in the scripts is found by its look, with its functions", () => {
    const now = build(CLASSES + PEOPLE + item("APPLE") + item("CHEESE") + `${eat("STOUT")}instance IT_STOUT(FoodProto) { name = "BEER"; value = PRICE; magic = 5; on_state[1] = Use_STOUT; };\n` + TALK);
    const logs = [], s = createSaveSymbols({ log: t => logs.push(t) });
    const e = { names: OLD.names.map((n, i) => OLD.sc.syms[i].type >= T.FUNC ? n : ""), kinds: OLD.kinds, kindsNow: now.kinds, exact: true, map: null };
    s.match(e, now.parser);
    assert.equal(e.map[OLD.at("IT_BEER")], -1);
    assert.ok(e.map instanceof Int32Array && e.map.length === OLD.names.length);
    const beer = { kind: "item", name: "BEER", visual: "ITFO_BREAD.3DS", value: 7, symbol: -1 };
    s.lost(beer);
    assert.equal(beer.symbol, now.at("IT_STOUT"));
    assert.equal(beer.magic, 5);
    assert.deepEqual(beer.on_state, [0, now.at("USE_STOUT"), 0, 0]);
    const other = { kind: "item", name: "BEER", visual: "ITFO_BREAD.3DS", value: 9, symbol: -1 };
    s.lost(other);
    assert.equal(other.symbol, now.at("IT_STOUT"), "another price is still the same thing");
    const gone = { kind: "item", name: "Wino", visual: "ItFo_Wine.3ds", value: 7, symbol: -1 };
    s.lost(gone);
    assert.equal(gone.symbol, -1);
    assert.match(logs.at(-1), /not in the scripts/);
});

test("a character is found by the id and the name; two that look the same are not guessed", () => {
    const now = build(CLASSES + `instance SMITH_NEW(C_NPC) { id = 10; name[0] = "Kowal"; };\ninstance G1(C_NPC) { id = 11; name[0] = "Strażnik"; };\ninstance G2(C_NPC) { id = 11; name[0] = "Strażnik"; };\n` + TALK);
    const s = createSaveSymbols();
    s.match({ names: OLD.names, kinds: OLD.kinds, kindsNow: now.kinds, exact: true }, now.parser);
    const ask = (id, name) => { const e = { kind: "npc", id, name, symbol: -1 }; s.lost(e); return e.symbol; };
    assert.equal(ask(10, "Kowal"), now.at("SMITH_NEW"));
    assert.equal(ask(11, "Strażnik"), -1);
    assert.equal(ask(10, "Ktoś"), -1);
});

test("the longest row in order: a moved symbol does not break the others", () => {
    assert.deepEqual([...inOrder(Int32Array.from([0, 5, 1, 2, -1, 3]))], [0, 2, 3, 5]);
    assert.deepEqual([...inOrder(new Int32Array(0))], []);
});

test("270 000 symbols: every number is right", () => {
    const names = [], kinds = [], oldNames = [], oldKinds = [], want = [];
    for (let i = 0; i < 90000; i++) {
        const group = [[`F${i}`, 0], [`F${i}.PAR0`, 2], [`I${i}`, 1]], fresh = i % 400 === 7;
        for (const [n, k] of group) { if (!fresh) { oldNames.push(k === 2 ? n : ""); oldKinds.push(k); want.push(names.length); } names.push(n); kinds.push(k); }
    }
    const r = matchSymbols(oldNames, Uint8Array.from(oldKinds), names, Uint8Array.from(kinds), false);
    let wrong = 0;
    want.forEach((n, i) => { if (r.map[i] !== n && r.map[i] !== -1) wrong++; });
    assert.equal(wrong, 0);
    assert.ok(r.lost < 500, `${r.lost} are not known`);
});
