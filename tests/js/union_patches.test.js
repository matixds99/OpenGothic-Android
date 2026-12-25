// Tests of the .patch files of the modifications (mods/union/lib/unionpatch.js, patchinfo.js, patchrules.js): the variables, IF and
// the options of the patches of New Balance, the patches that OpenGothic does not need, the files in System/ of a volume, the rules
// of the game that the patches bring (the weapons of the dexterity, the crossbows of the strength).
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const lib = name => require(path.join(__dirname, "..", "..", "mods", "union", "lib", name));
const { parsePatch, applyPatches, evaluate } = lib("unionpatch.js");
const { knownPatch, KNOWN_FILES } = lib("patchinfo.js");
const { createPatchRules, fieldOfInstances } = lib("patchrules.js");
const { Script, createCompiler } = lib("compiler.js");
const { programMemory } = require("./union_memory.js");

test("the expressions of the patches: numbers, the operators, the options", () => {
    assert.equal(evaluate("0x10 + 2 * 3", {}), 22);
    assert.equal(evaluate("(1 << 4) | 1", {}), 17);
    assert.ok(evaluate("!0 && 2 > 1"));
    assert.equal(evaluate("A - 1", { vars: new Map([["A", 5]]) }), 4);
    assert.ok(evaluate("@SYSTEMPACK:INTERFACE:SCALERATE == 1080", { option: () => 1080 }));
    assert.equal(evaluate("@SYSTEMPACK:INTERFACE:SCALERATE", { option: () => null }), 0, "an option that is not there reads as 0, as in Union");
});

test("the patches of New Balance: variables, IF/ELSE/END, the options, a comment after #engine", () => {
    const text = `#engine [G2A] GOTHIC II NOTR  Gothic2.exe 2.6 (fix)
#patch [Vars] // a comment
INT begin = 0x00402000
INT length = 0x10
INT @begin = length + 1
IF length > 8
HEX @0x00402010 = '01 02'
ELSE
HEX @0x00402020 = '03'
END
IF BOOL @SYSTEMPACK:PARAMETERS:Unknown
INT @0x00402030 = 1
END
INT @SYSTEMPACK:INTERFACE:ScaleRate = 1080
#/patch
#patch
INT @0x00402040 = 2
#/patch
#/engine
`;
    const r = parsePatch(text, "G2A");
    const by = Object.fromEntries(r.patches.map(p => [p.name, p]));
    assert.deepEqual(by.Vars.writes, [
        { type: "INT", address: 0x402000, value: 17 }, { type: "HEX", address: 0x402010, value: [1, 2] }]);
    assert.deepEqual(by.Vars.unsupported, [], "IF of an option that is not there: false, as in Union");
    assert.equal(by.Vars.options.length, 1);
    assert.ok(by["(line 16)"], "a patch without a name");
});

test("the patches OpenGothic does not need: code is not written, the data is", () => {
    const { union, bytes } = programMemory();
    const files = {
        "SYSTEM/AUTORUN/MY.PATCH": `#engine [G2A]
#patch [Data]
INT @0x00403000 = 7
#/patch
#patch [InCode]
HEX @0x00401800 = 'E9 00 00 00 00'
#/patch
#patch [Call]
HEX @0x00403100 = CALL(0x00401000, 0x00401100)
#/patch
#/engine
`
    };
    Object.assign(union, { patches: () => [{ name: "MY.PATCH", where: "Autorun", path: "SYSTEM/AUTORUN/MY.PATCH" }], text: p => files[p] ?? null });
    const out = applyPatches({ union, game: "G2", ready: true });
    assert.equal(out[0].state, "applied", out[0].detail);
    assert.equal(union.i32(0x403000), 7);
    assert.equal(bytes.has(0x401800), false);
    assert.equal(bytes.has(0x403100), false);
    assert.match(out[0].detail, /InCode: not needed in OpenGothic/);
    // without the header of the program nothing could be told from code: nothing is written
    const bare = { ...union, u8: () => 0, i32: (a, v) => v === undefined ? 0 : bytes.set(a, v) };
    bytes.clear();
    applyPatches({ union: bare, game: "G2", ready: true });
    assert.equal(bytes.size, 0);
});

test("New Balance: the patches of System/ in a volume, the catalogue, the rules", () => {
    assert.ok(KNOWN_FILES.includes("AB_PATCH.PATCH"));
    assert.equal(knownPatch("DAM_DEX_OwnerGuild_123").rule, "dexterityWeapons");
    assert.equal(knownPatch("RETURNING2_10_STR_CROSSBOW").rule, "crossbowStrength");
    assert.equal(knownPatch("oCGame_Render_Precaching_Time").kind, "engine");
    const { union } = programMemory();
    const files = {
        "SYSTEM/AB_PATCH.PATCH": `#engine [G2A]
#patch [DAM_DEX_OwnerGuild_123]
HEX @0x0082D8AA = 'E9 00'
#/patch
#patch [RETURNING2_10_STR_CROSSBOW]
#assembler
#/assembler
#/patch
#patch [oCGame_Render_Precaching_Time]
#assembler
#/assembler
#/patch
#/engine
`
    };
    // the program of 0.9.8 does not list it: the mod asks for the files it knows
    Object.assign(union, { patches: () => [], text: p => files[p] ?? null });
    const out = applyPatches({ union, game: "G2", ready: true });
    assert.equal(out.length, 1);
    assert.equal(out[0].name, "AB_PATCH.PATCH");
    assert.equal(out[0].state, "applied", out[0].detail);
    assert.deepEqual([...out.rules].sort(), ["crossbowStrength", "dexterityWeapons"]);
    // the program of 0.9.9 lists it: it is read once
    union.patches = () => [{ name: "AB_PATCH.PATCH", where: "System", path: "SYSTEM/AB_PATCH.PATCH" }];
    assert.equal(applyPatches({ union, game: "G2", ready: true }).length, 1);
});

const ITEMS = `
class C_ITEM { var int ownerGuild; var int flags; };
prototype ItemPr_Thief(C_ITEM) { ownerGuild = 123; };
instance ItMw_Rapier(C_ITEM) { ownerGuild = 123; flags = 2; };
instance ItMw_Dagger(ItemPr_Thief) { flags = 2; };
instance ItMw_Axe(ItemPr_Thief) { ownerGuild = 0; };
instance ItMw_Sword(C_ITEM) { flags = 2; };
`;

test("the rules of the patches: the guilds of the weapons from the scripts", () => {
    const sc = new Script([], () => 0, new Uint8Array(0));
    const r = createCompiler(sc).compile([{ name: "ITEMS.D", text: ITEMS }], { merge: "error" });
    assert.ok(r.ok, r.error);
    const guilds = fieldOfInstances(sc, "C_ITEM", "OWNERGUILD");
    assert.equal(guilds.get("ITMW_RAPIER"), 123);
    assert.equal(guilds.get("ITMW_DAGGER"), 123, "from the prototype");
    assert.equal(guilds.get("ITMW_AXE"), 0, "the instance has the last word");
    assert.equal(guilds.has("ITMW_SWORD"), false);
});

test("the rules of the patches: dexterity of the weapons of guild 123, strength of the crossbows", () => {
    const rules = createPatchRules();
    const hit = (extra) => ({ attacker: { weaponItem: "" }, strength: 30, dexterity: 80, weaponMode: 3, bonus: 30, weapon: null, ...extra });
    let e = hit({ weapon: { ownerGuild: 123 } });
    rules.attributes(e);
    assert.equal(e.bonus, 30, "no rules: nothing changes");
    rules.set(new Set(["dexterityWeapons", "crossbowStrength"]));
    e = hit({ weapon: { ownerGuild: 123 } });
    rules.attributes(e);
    assert.equal(e.bonus, 80);
    e = hit({ weapon: { ownerGuild: 0 } });
    rules.attributes(e);
    assert.equal(e.bonus, 30);
    // a crossbow: the shot gives the dexterity, the rule the strength
    e = hit({ ranged: true, victim: null, bonus: 80, weaponMode: 6, weapon: { crossbow: true } });
    rules.attributes(e);
    assert.equal(e.bonus, 30);
    e = hit({ ranged: true, victim: null, bonus: 80, weaponMode: 5, weapon: { crossbow: false } });
    rules.attributes(e);
    assert.equal(e.bonus, 80, "a bow stays by the dexterity");
    // an older program: the weapon by its instance, from the scripts
    const sc = new Script([], () => 0, new Uint8Array(0));
    assert.ok(createCompiler(sc).compile([{ name: "ITEMS.D", text: ITEMS }], { merge: "error" }).ok);
    rules.scan({ name: "GAME" }, sc);
    e = hit({ attacker: { weaponItem: "ItMw_Dagger" }, weapon: { condAtr: [0, 0, 0], condValue: [0, 0, 0] } });
    rules.attributes(e);
    assert.equal(e.bonus, 80);
});
