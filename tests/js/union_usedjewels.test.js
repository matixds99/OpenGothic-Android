// A ring of teleportation and a sleeping bag are used and not put on (mods/union/lib/usedjewels.js)
"use strict";
const test = require("node:test"), assert = require("node:assert");
const { createPlaces } = require("../../mods/union/lib/places.js");
const { createUsedJewels } = require("../../mods/union/lib/usedjewels.js");
const { callScript } = require("../../mods/union/lib/scriptcalls.js");
const { Script, createCompiler, T, F } = require("../../mods/union/lib/compiler.js");
const { machine } = require("./daedalus_machine.js");

const TAP = "oCNpc::Equip", PLACE = "oCNpc::EquipItem", RING = 1 << 11, AMULET = 1 << 22, BELT = 1 << 24, MISSION = 1 << 12, MAGIC = -2147483648;
const KINDS = {
    TELEPORT: { flags: RING | MISSION, category: MAGIC, on: 0, use: 77 }, SLEEPSACK: { flags: BELT, category: MAGIC, on: 0, use: 78 }, POWER: { flags: RING, category: MAGIC, on: 90, use: 0 },
    WISP: { flags: AMULET, category: MAGIC, on: 91, use: 92 }, PLAINRING: { flags: RING, category: MAGIC, on: 0, use: 0 }, MAP: { flags: MISSION, category: 1 << 8, on: 0, use: 93 }, ARMOR: { flags: BELT, category: 1 << 4, on: 0, use: 94 }
};

/// the bag of the game: the flag decides, as in Inventory::implUse
function game() {
    const wrapped = new Map(), names = Object.keys(KINDS), bag = new Map(names.map(n => [n, { flags: KINDS[n].flags, equipped: false }])), g = { runs: true, used: [], hooked: [], log: [], bag, hero: { isPlayer: true } };
    const at = createPlaces({ list: () => [TAP, PLACE].map(name => ({ name })), wrap: (n, fn) => void wrapped.set(n, fn) });
    const ask = (place, self, args, engine) => { const fn = wrapped.get(place), r = fn ? fn(self, args, engine) : undefined; return r === undefined ? engine() : r; };
    const view = n => ({ instance: n, name: n, category: KINDS[n].category, flags: bag.get(n).flags, equipped: bag.get(n).equipped });
    const implUse = n => { const i = bag.get(n); if ((i.flags & (RING | AMULET | BELT)) !== 0) i.equipped = true; else { g.used.push(n); if (g.gone) bag.delete(n); } return 1; };
    g.use = (n, self = g.hero) => ask(PLACE, self, [view(n)], () => implUse(n));
    g.tap = n => ask(TAP, g.hero, [view(n)], () => { if (bag.get(n).equipped) bag.get(n).equipped = false; else g.use(n); return 0; });
    at.hook(TAP, (self, [i], original) => { g.hooked.push(i.instance); return original(); });
    createUsedJewels({ before: at.before, around: at.around, symbol: n => names.includes(n) ? { index: names.indexOf(n) } : null, ready: () => g.runs, log: t => g.log.push(t),
        call(name, index, x) {
            const n = names[index];
            if (name === "UNION_ITEM_FUNCTION") return !bag.has(n) ? 0 : x === 0 ? KINDS[n].on : x === 2 ? KINDS[n].use : 0;
            assert.equal(name, "UNION_ITEM_FLAGS");
            if (!bag.has(n)) return 0;
            bag.get(n).flags = x; return 1;
        } });
    return g;
}

test("a ring of teleportation and a sleeping bag are used, every time, and keep their flags", () => {
    const g = game();
    g.tap("TELEPORT"); g.tap("TELEPORT"); g.use("SLEEPSACK");
    assert.deepEqual([g.used, g.hooked], [["TELEPORT", "TELEPORT", "SLEEPSACK"], []]);
    assert.deepEqual(["TELEPORT", "SLEEPSACK"].map(n => [g.bag.get(n).flags, g.bag.get(n).equipped]), [[RING | MISSION, false], [BELT, false]]);
    g.gone = true; g.tap("TELEPORT");                       // used up: nothing is left to get its flags back
    assert.equal(g.used.length, 4);
});

test("one that is on a finger from before comes off, then it is used", () => {
    const g = game(); g.bag.get("TELEPORT").equipped = true;
    g.tap("TELEPORT"); assert.deepEqual([g.used, g.bag.get("TELEPORT").equipped], [[], false]);
    g.tap("TELEPORT"); assert.deepEqual(g.used, ["TELEPORT"]);
});

test("everything else is put on or used as before", () => {
    const g = game();
    for (const n of ["POWER", "WISP", "PLAINRING", "ARMOR"]) { g.tap(n); assert.ok(g.bag.get(n).equipped, n); }
    g.tap("MAP"); assert.deepEqual([g.used, g.hooked.length, g.log], [["MAP"], 5, []]);
    g.use("TELEPORT", { isPlayer: false }); assert.ok(g.bag.get("TELEPORT").equipped, "another character");
    const off = game(); off.runs = false; off.tap("TELEPORT"); assert.ok(off.bag.get("TELEPORT").equipped, "no plugins: the game as it is");
});

test("the function of the scripts changes the flags of the thing in the bag", () => {
    const N = T.INSTANCE, I = T.INT, sc = new Script([["NPC_GETINVITEM", T.FUNC, F.CONST | F.EXTERNAL | F.RETURN, 2, -1, 0, I], ["NPC_GETINVITEM.PAR0", N, 0, 1, -1, -1, 0], ["NPC_GETINVITEM.PAR1", I, 0, 1, -1, -1, 0]], () => 0, new Uint8Array(0)), c = createCompiler(sc);
    assert.ok(c.compile([{ name: "GAME.D", text: "class C_NPC { var int id; }; class C_ITEM { var int flags; }; instance hero(C_NPC); instance item(C_ITEM);" }], { merge: "error" }).ok);
    const r = c.compile([{ name: "UNION.D", text: callScript(sc) }], { merge: "error" });
    assert.ok(r.ok, r.error);
    const thing = {}, m = machine(sc, { NPC_GETINVITEM: (who, i) => { m.instances[sc.syms.findIndex(s => s.name === "ITEM")] = i === 5 ? thing : null; return i === 5 ? 5 : -1; } });
    assert.deepEqual([m.call("UNION_ITEM_FLAGS", 5, MISSION), m.call("UNION_ITEM_FLAGS", 6, 1)], [1, 0]);
    assert.deepEqual(Object.values(thing), [[MISSION]]);
});
