// A weapon goes back into an empty hand (mods/union/lib/equipweapon.js): a small script made from nothing in the machine of daedalus_machine.js.
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..", "..");
const lib = name => require(path.join(ROOT, "mods", "union", "lib", name));
const { Script, createCompiler, T, F } = lib("compiler.js");
const { weaponScripts } = lib("equipweapon.js");
const { machine } = require("./daedalus_machine.js");

const EXTERNALS = [["NPC_HASREADIEDWEAPON", [T.INSTANCE], T.INT], ["NPC_GETREADIEDWEAPON", [T.INSTANCE], T.INSTANCE], ["HLP_ISVALIDITEM", [T.INSTANCE], T.INT],
    ["NPC_HASITEMS", [T.INSTANCE, T.INT], T.INT], ["NPC_GETINVITEM", [T.INSTANCE, T.INT], T.INT], ["CREATEINVITEMS", [T.INSTANCE, T.INT, T.INT], T.VOID], ["MEM_INSTTOPTR", [T.INT], T.INT],
    ["CALL_PTRPARAM", [T.INT], T.VOID], ["CALL__THISCALL", [T.INT, T.INT], T.VOID]];
const BASE = `
class C_NPC { var int id; };
class C_ITEM { var int mainflag; var int flags; };
var C_ITEM item; var C_ITEM drawn; var int plain;
const int ITEM_KAT_NF = 2; const int ITEM_KAT_FF = 4; const int ITEM_ACTIVE_LEGO = 1073741824; const int oCNpc__EquipWeapon = 7577648;`;
const EQUIP = `
func void EquipWeapon(var C_NPC slf, var int itemInst) { plain = plain + itemInst; };`;

function dat(text) {
    const rows = [];
    for (const [name, params, back] of EXTERNALS) {
        rows.push([name, T.FUNC, F.CONST | F.EXTERNAL | (back === T.VOID ? 0 : F.RETURN), params.length, -1, 0, back]);
        params.forEach((t, i) => rows.push([`${name}.PAR${i}`, t, 0, 1, -1, -1, T.VOID]));
    }
    const sc = new Script(rows, () => 0, new Uint8Array(0));
    const r = createCompiler(sc).compile([{ name: "GAME.D", text }], { merge: "error" });
    assert.ok(r.ok, r.error);
    return sc;
}

const KNIFE = 70, SWORD = { name: "sword" };
/// EquipWeapon with the hero as he is: [the function of the engine is called, the one of the scripts is called]
function equip({ stance, hand = null, has = 1, mainflag = 2, flags = 0 }) {
    const sc = dat(BASE + EQUIP), hero = { name: "hero" }, calls = [];
    for (const p of weaponScripts(sc)) { const r = createCompiler(sc).compile([{ name: "UNION.D", text: p.text }], p); assert.ok(r.ok, r.error); }
    const vm = machine(sc, {
        NPC_HASREADIEDWEAPON: n => { assert.equal(n, hero); return stance ? 1 : 0; },
        // an instance comes back as the variable that holds it
        NPC_GETREADIEDWEAPON: () => { vm.setInstance("DRAWN", hand); return sc.find("DRAWN").index; },
        HLP_ISVALIDITEM: i => i === null ? 0 : 1,
        NPC_HASITEMS: (n, i) => { assert.equal(i, KNIFE); return has; },
        CREATEINVITEMS: (n, i, k) => { assert.deepEqual([n, i, k], [hero, KNIFE, 1]); has = 1; },
        NPC_GETINVITEM: () => { if (has === 0) return 0; vm.setInstance("ITEM", { "C_ITEM.MAINFLAG": [mainflag], "C_ITEM.FLAGS": [flags] }); return 1; },
        MEM_INSTTOPTR: i => sc.syms[i].name,
        CALL_PTRPARAM: p => { calls.push(p); },
        CALL__THISCALL: (self, address) => { calls.push(self, address); }
    });
    vm.call("EQUIPWEAPON", hero, KNIFE);
    return [calls, vm.values[sc.find("PLAIN").index][0]];
}
test("the knife goes back into the hand of a hero who has it drawn in a talk", () => {
    // RefreshStackedItems has taken all of them away before
    for (const has of [0, 1]) assert.deepEqual(equip({ stance: true, has }), [["ITEM", "EQUIPWEAPON.SLF", 7577648], 0]);
});

test("everything else is left to the function of the scripts", () => {
    for (const as of [{ stance: false }, { stance: true, hand: SWORD }, { stance: true, mainflag: 16 }, { stance: true, flags: 1073741824 }])
        assert.deepEqual(equip(as), [[], KNIFE], JSON.stringify(as));
});

test("scripts without it stay as they are, and the module uses it for the ones with LeGo", () => {
    assert.deepEqual(weaponScripts(dat(BASE)), []);
    assert.deepEqual(weaponScripts(dat(BASE + "func void EquipWeapon(var C_NPC slf) { };")), []);
    assert.deepEqual(weaponScripts(dat(BASE.replace("oCNpc__EquipWeapon", "other") + EQUIP)), []);
    const index = fs.readFileSync(path.join(ROOT, "mods", "union", "index.js"), "utf8");
    assert.equal(index.split("...weaponScripts(sc)").length - 1, 2);
});
