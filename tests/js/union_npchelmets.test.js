// The helmets of the characters that are not the hero (mods/union/lib/npchelmets.js): a skeleton keeps its body
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createNpcHelmets } = require("../../mods/union/lib/npchelmets.js");

const ITEMS = { HELM: { id: 7, wear: 2, protection: [0, 5] }, BONES: { id: 8, wear: 1, protection: [0, 250] }, FULL: { id: 9, wear: 3, protection: [0, 9] } };
const nameOf = id => Object.keys(ITEMS).find(n => ITEMS[n].id === id);
function game({ bones = ["ZS_HELMET"], saved = new Map() } = {}) {
    const people = [], calls = [], lines = [];
    let world = "OLDWORLD.ZEN", serial = 0;
    const add = (id, more = {}) => {
        const c = { valid: true, id, serial: ++serial, instance: "SKELETON", armor: "BONES", bag: ["BONES"], head: {}, protection: [0, 255], isPlayer: false, dead: false,
            setDecor(b, n) { if (!bones.includes(b)) return false; this.head[b] = n; return true; }, setProtection(i, v) { this.protection[i] = v; }, ...more };
        people.push(c);
        return c;
    };
    const helmets = createNpcHelmets({
        npcs: { nearby: () => people, byId: id => people.find(c => c.id === id) || null }, world: () => world, log: t => lines.push(t),
        scripts: { symbol: n => ITEMS[n] ? { index: ITEMS[n].id } : null },
        itemData: () => ({ of: id => ({ fields: [{ field: "WEAR", number: ITEMS[nameOf(id)].wear }, ...ITEMS[nameOf(id)].protection.map(number => ({ field: "PROTECTION", number }))] }) }),
        call(name, c, v) {
            calls.push(name);
            if (name === "UNION_BODY_ARMOR") { const n = c.bag[v - 1]; return n === undefined ? 0 : ITEMS[n].wear & 1 ? ITEMS[n].id : -1; }
            if (name === "UNION_WEAR") { c.armor = nameOf(v); return null; }
        },
        savegame: { get: (k, d) => saved.has(k) ? JSON.parse(saved.get(k)) : d, set: (k, v) => saved.set(k, JSON.stringify(v)) }
    });
    if (saved.size === 0) helmets.enter();
    const item = n => ({ instance: n, category: 16, wear: ITEMS[n].wear });
    return { add, helmets, calls, lines, saved, people, equip: (c, n) => helmets.equipItem(c, [item(n)]), go: w => { world = w; helmets.enter(); } };
}

test("a helmet goes on the head, the armor of the body stays and both protect", () => {
    const g = game(), c = g.add(1);
    assert.equal(g.equip(c, "HELM"), 1);
    g.helmets.tick(500);
    assert.deepEqual([c.armor, c.head, c.protection], ["BONES", { ZS_HELMET: "HELM" }, [0, 260]]);
    assert.equal(g.equip(c, "HELM"), 1);
    g.helmets.tick(500);
    assert.deepEqual(c.protection, [0, 260], "once");
});

test("an armor, one with a hood, a weapon and the things of the hero are for the game", () => {
    const g = game();
    assert.equal(g.equip(g.add(1), "BONES"), undefined);
    assert.equal(g.equip(g.add(2), "FULL"), undefined);
    assert.equal(g.equip(g.add(3, { isPlayer: true }), "HELM"), undefined);
    assert.equal(g.helmets.equipItem(g.add(4), [{ instance: "SWORD", category: 2, wear: 2 }]), undefined);
    assert.equal(g.helmets.equipItem(g.add(5), [null]), undefined);
});

test("a skeleton that lost its body to a helmet in an older savegame gets it back", () => {
    const g = game(), c = g.add(1, { armor: "HELM", bag: ["HELM", "BONES"] }), lost = g.add(2, { armor: "HELM", bag: ["HELM"], instance: "GHOST" });
    g.helmets.tick(500);
    assert.deepEqual([c.armor, c.head], ["BONES", { ZS_HELMET: "HELM" }]);
    assert.deepEqual([lost.armor, lost.head], ["HELM", {}]);
    const asked = g.calls.length;
    g.helmets.tick(500);
    assert.equal(g.calls.length, asked, "the one without an armor is asked once");
    assert.equal(g.lines.some(l => l.includes("GHOST has only HELM")), true);
});

test("after a savegame the helmet is drawn again without a second protection, and the one who is gone is forgotten", () => {
    const saved = new Map(), a = game({ saved }), c = a.add(1);
    a.add(2);
    a.equip(c, "HELM"); a.equip(a.people[1], "HELM");
    a.helmets.tick(500);
    const b = game({ saved }), again = b.add(1, { protection: [0, 260], head: {} });
    b.go("OLDWORLD.ZEN");
    b.helmets.tick(500);
    assert.deepEqual([again.head, again.protection], [{ ZS_HELMET: "HELM" }, [0, 260]]);
    assert.deepEqual(Object.keys(JSON.parse(saved.get("helmets"))["OLDWORLD.ZEN"]), ["1"]);
});

test("a model without the bone of the helmet has it on the bone of the head; a character of another world does not get it", () => {
    const g = game({ bones: ["BIP01 HEAD"] }), c = g.add(1);
    g.equip(c, "HELM");
    g.helmets.tick(500);
    assert.deepEqual(c.head, { "BIP01 HEAD": "HELM" });
    const d = g.add(2);
    g.equip(d, "HELM");
    d.serial = 99;                       // the number belongs to somebody else now
    g.helmets.tick(500);
    assert.deepEqual(d.head, {});
});

test("the functions of the scripts find the armor for the body in a bag, and take the voice of a creature away", () => {
    const { callScript } = require("../../mods/union/lib/scriptcalls.js"), { machine } = require("./daedalus_machine.js");
    const { Script, createCompiler, T, F } = require("../../mods/union/lib/compiler.js");
    const external = (name, result, ...args) => [[name, T.FUNC, F.CONST | F.EXTERNAL | (result === T.VOID ? 0 : F.RETURN), args.length, -1, 0, result], ...args.map((t, i) => [`${name}.PAR${i}`, t, 0, 1, -1, -1, 0])];
    const I = T.INT, N = T.INSTANCE, sc = new Script([...external("NPC_GETINVITEMBYSLOT", I, N, I, I), ...external("HLP_GETINSTANCEID", I, N), ...external("EQUIPITEM", T.VOID, N, I)], () => 0, new Uint8Array(0)), c = createCompiler(sc);
    assert.ok(c.compile([{ name: "GAME.D", text: "class C_NPC { var int voice; }; class C_ITEM { var int wear; }; instance item(C_ITEM);" }], { merge: "error" }).ok);
    const r = c.compile([{ name: "UNION.D", text: callScript(sc) }], { merge: "error" });
    assert.ok(r.ok, r.error);
    const bag = [{ "C_ITEM.WEAR": [2] }, { "C_ITEM.WEAR": [1] }], worn = [];
    const m = machine(sc, { NPC_GETINVITEMBYSLOT: (n, kind, at) => { assert.equal(kind, 2); const i = bag[at - 1]; if (i === undefined) return 0; m.instances[sc.syms.findIndex(s => s.name === "ITEM")] = i; return 1; }, HLP_GETINSTANCEID: () => 77, EQUIPITEM: (n, i) => { worn.push(i); } });
    assert.deepEqual([1, 2, 3].map(at => m.call("UNION_BODY_ARMOR", {}, at)), [-1, 77, 0]);
    m.call("UNION_WEAR", {}, 77);
    assert.deepEqual(worn, [77]);
    const fly = { "C_NPC.VOICE": [15] };
    m.call("UNION_SILENT", fly);
    assert.deepEqual(fly["C_NPC.VOICE"], [0]);
});
