// An item that a plugin makes from the number of an instance (mods/union/lib/itemdata.js, objects.js): the function of Daedalus that reads
// the fields is compiled into the scripts, and the object of the engine gets them at their places.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { Script, createCompiler, T, F } = require("../../mods/union/lib/compiler.js");
const { itemScript, createItemData } = require("../../mods/union/lib/itemdata.js");
const { createObjects } = require("../../mods/union/lib/objects.js");
const tables = require("../../mods/union/lib/tables.js");
const { machine } = require("./daedalus_machine.js");

const external = (name, result, ...args) => [[name, T.FUNC, F.CONST | F.EXTERNAL | (result === T.VOID ? 0 : F.RETURN), args.length, -1, 0, result], ...args.map((t, i) => [`${name}.PAR${i}`, t, 0, 1, -1, -1, T.VOID])];
const GAME = `
class C_NPC { var int id; };
class C_ITEM { var int id; var string name; var int mainflag; var int damage[2]; var func on_equip; var string text[2]; };
instance ItPo_Health(C_ITEM) { name = "Potion"; mainflag = 128; damage[1] = -7; text[0] = "Bonus"; };
var C_ITEM item;
var C_NPC hero;
`;

function scripts() {
    const sc = new Script([...external("CONCATSTRINGS", T.STRING, T.STRING, T.STRING), ...external("INTTOSTRING", T.STRING, T.INT), ...external("NPC_GETINVITEM", T.INT, T.INSTANCE, T.INT)], () => 0, new Uint8Array(0));
    const c = createCompiler(sc);
    let r = c.compile([{ name: "GAME.D", text: GAME }], { merge: "error" });
    assert.ok(r.ok, r.error);
    const own = itemScript(sc);
    r = c.compile([{ name: "UNION.D", text: own }], { merge: "error" });
    assert.ok(r.ok, r.error);
    assert.equal(itemScript(sc), "", "only once");
    return sc;
}

/// the places of the fields as the class of Gothic 2 has them behind its first one
const AT = { ID: 288, NAME: 292, MAINFLAG: 340, DAMAGE: 364, TEXT: 648 };
function game() {
    const sc = scripts(), bag = [], log = [];
    const m = machine(sc, {
        CONCATSTRINGS: (a, b) => (a || "") + (b || ""), INTTOSTRING: n => String(n),
        NPC_GETINVITEM(who, index) { if (!bag.includes(index)) return -1; m.setInstance("ITEM", m.create(sc.sym(index).name)); return index; }
    });
    const symbol = i => { const s = typeof i === "string" ? sc.find(i.toUpperCase()) : i >= 0 && i < sc.size ? sc.sym(i) : null; return s === null ? null : { index: s.index, name: s.name, type: s.type, count: s.count, offset: AT[s.name.split(".")[1]] || 0 }; };
    const hero = { valid: true, itemCount: n => bag.filter(i => i === symbol(n).index).length, addItem(n) { bag.push(symbol(n).index); return true; }, removeItem(n) { bag.splice(bag.indexOf(symbol(n).index), 1); return true; } };
    const data = createItemData({ scripts: { symbol, call: (i, ...a) => m.call(sc.sym(i).name, ...a) }, hero: () => hero, log: t => log.push(t) });
    return { data, symbol, bag, log, index: symbol("ItPo_Health").index };
}

test("the fields of an item that the hero does not have", () => {
    const g = game(), r = g.data.of(g.index);
    assert.deepEqual(g.log, []);
    assert.equal(r.instance, "ITPO_HEALTH");
    assert.deepEqual(r.fields.map(f => [f.at, f.text === null ? f.number : f.text]), [[0, 0], [4, "Potion"], [52, 128], [76, 0], [80, -7], [360, "Bonus"], [380, ""]]);
    assert.deepEqual(g.bag, [], "it is not left in the bag");
    g.bag.push(g.index);
    g.data.forget();
    assert.ok(g.data.of(g.index));
    assert.deepEqual(g.bag, [g.index], "the one of the hero stays");
    assert.equal(g.data.of(0), null, "a function is not an item");
});

for (const gothic of ["G2", "G1"]) test(`oCWorld::CreateVob gives the item with its fields, ${gothic}`, () => {
    const g = game(), words = new Map(), texts = new Map(), at = new Map();
    let next = 0x20000000;
    const union = { version: 5, u32: (a, v) => v === undefined ? words.get(a) || 0 : void words.set(a, v >>> 0), i32: a => (words.get(a) || 0) | 0, f32() { }, alloc(n) { const a = next; next += (n + 15) & ~15; return a; }, free() { }, define: (a, how, fn) => at.set(a, fn), call: () => 0, allow() { } };
    const objects = createObjects({ itemData: g.data, setText: (p, t) => texts.set(p, t), makeText: (p, t) => texts.set(p, t), textOf: p => texts.get(p) || "", union, gothic, game: {},
        engine: require("../../mods/union/lib/engines.js")[gothic] || { npc: { size: 0x9B0, aiVarCount: 100 }, view: { functions: {} } }, symbol: n => g.symbol(n), weaponMode: () => 0, log() { }, sound: null, nameOf: i => { const s = g.symbol(i); return s === null ? "" : s.name; } });
    objects.define();
    const { functions, fields } = tables[gothic], I = fields.oCItem;
    const [byName, byNumber] = functions["oCWorld::CreateVob"].map(f => at.get(f[0])), release = at.get(functions["zCObject::Release"][0][0]);
    const ptr = byNumber(1, 129, g.index);
    assert.ok(ptr > 0);
    assert.equal(texts.get(ptr + I.idx + AT.NAME - AT.ID), "Potion");
    assert.equal(texts.get(ptr + I.idx + AT.TEXT - AT.ID), "Bonus");
    assert.equal(words.get(ptr + I.mainflag), 128);
    assert.equal(words.get(ptr + I.flags) & 128, 128, "the category is a flag too");
    assert.equal(words.get(ptr + I.instanz), g.index);
    assert.equal(words.get(ptr + I.idx + AT.DAMAGE - AT.ID + 4) | 0, -7);
    texts.set(1, "itpo_health");
    const other = byName(1, 129, 1);
    assert.notEqual(other, ptr);
    assert.equal(byNumber(1, 129, 0x7FFFFFF), 0);
    // one that is let go is the next one, the other one keeps what the plugin has written into it
    texts.set(other + I.name, "mine");
    release(ptr);
    assert.equal(byNumber(1, 129, g.index), ptr);
    assert.equal(texts.get(other + I.name), "mine");
});

test("many new items at once: the ones that take too long get their fields in the next frames", () => {
    const words = new Map(), texts = new Map(), at = new Map(), now = Date.now;
    let next = 0x20000000, clock = 0;
    Date.now = () => clock;
    try {
        const union = { version: 5, u32: (a, v) => v === undefined ? words.get(a) || 0 : void words.set(a, v >>> 0), i32: a => (words.get(a) || 0) | 0, f32() { }, alloc(n) { const a = next; next += (n + 15) & ~15; return a; }, free() { }, str: () => "", allow() { }, define: (a, how, fn) => at.set(a, fn) };
        const known = new Set();
        const itemData = { has: i => known.has(i), of(i) { if (!known.has(i)) { known.add(i); clock += 100; } return { instance: `ITEM${i}`, fields: [{ at: 0, text: null, number: i }, { at: 4, text: `name ${i}`, number: 0 }] }; } };
        const objects = createObjects({ itemData, setText: (p, t) => texts.set(p, t), makeText: (p, t) => texts.set(p, t), textOf: p => texts.get(p) || "", union, gothic: "G2", game: {},
            engine: { npc: { size: 0x9B0, aiVarCount: 100 }, view: { functions: {} } }, symbol: () => null, weaponMode: () => 0, log() { }, sound: null, nameOf: i => `Item${i}` });
        objects.define();
        const { functions, fields } = tables.G2, I = fields.oCItem, make = at.get(functions["oCWorld::CreateVob"][1][0]);
        const all = [1, 2, 3, 4].map(i => make(1, 129, i));
        assert.deepEqual(all.map(p => words.get(p + I.idx) || 0), [1, 2, 0, 0]);
        assert.ok(all.every(p => p > 0), "every one is an item");
        texts.set(all[2] + I.idx + 4, "of the plugin");
        objects.countFrame(16);
        objects.countFrame(16);
        assert.deepEqual(all.map(p => words.get(p + I.idx)), [1, 2, 3, 4]);
        assert.deepEqual(all.map(p => texts.get(p + I.idx + 4)), ["name 1", "name 2", "of the plugin", "name 4"]);
    } finally { Date.now = now; }
});
