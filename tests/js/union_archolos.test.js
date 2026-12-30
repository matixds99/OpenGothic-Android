// The Chronicles of Myrtana: what the module Union puts around the functions of its scripts (mods/union/lib/archolos.js): the events of the quests in
// every frame, the hero as SELF, the items without the list of the engine, the views of the bars. A small script made from nothing runs in the
// machine of daedalus_machine.js.
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..", "..");
const lib = name => require(path.join(ROOT, "mods", "union", "lib", name));
const { Script, createCompiler, T, F } = lib("compiler.js");
const { createAutorun } = lib("autorun.js");
const { archolosScripts, isArcholos } = lib("archolos.js");
const { machine } = require("./daedalus_machine.js");

const EXTERNALS = [["HLP_ISVALIDNPC", [T.INSTANCE]], ["NPC_GETINVITEMBYSLOT", [T.INSTANCE, T.INT, T.INT]], ["OLD_LOOP", [T.INT]], ["SEEN", [T.INSTANCE]], ["TAKE", [T.INT]], ["INFOMANAGER_HASFINISHED", []]];
const KM = `func void KM_PerFrame() { events += 1; Seen(self); };`;
const REST = `
const int ITEM_KAT_ARMOR = 16;
class C_NPC { var int id; };
class oCNpc { var int inventory2_oCItemContainer_contents; };
class C_ITEM { var int flags; var int mainflag; };
class oCGame { var int manaBar; };
class oCViewStatusBar { var int range_bar; var int value_bar; };
var C_NPC self; var C_NPC hero; var C_ITEM item;
var oCGame MEM_Game; var oCViewStatusBar theBar;
var int events; var int frames; var int fades;
func void _FF_Hook() { frames += 1; Seen(self); };
func void B_FuckItemFlags(var C_NPC npc) { Old_Loop(1); };
func void B_UnfuckItemFlags(var C_NPC npc) { Old_Loop(0); };
func void MEM_InitGlobalInst() { };
func int MEM_Alloc(var int size) { Take(size); return 4096 + size; };
func oCViewStatusBar MEM_PtrToInst(var int p) { return theBar; };
func void Init_FadeScreen_Always() { fades += 1; };
func void Program() { KM_PerFrame(); };
class oCInformationManager { var int npc; };
var oCInformationManager MEM_InformationMan; var int zsTalkBugFix2;
func int ZS_Talk_Loop() {
    if (MEM_InformationMan.npc) { zsTalkBugFix2 = 1; };
    if (InfoManager_HasFinished() && zsTalkBugFix2) { zsTalkBugFix2 = 0; return 1; };
    return 0;
};
`;

function dat(text) {
    const rows = [];
    for (const [name, params] of EXTERNALS) {
        const back = name === "OLD_LOOP" || name === "SEEN" || name === "TAKE" ? T.VOID : T.INT;
        rows.push([name, T.FUNC, F.CONST | F.EXTERNAL | (back === T.VOID ? 0 : F.RETURN), params.length, -1, 0, back]);
        params.forEach((t, i) => rows.push([`${name}.PAR${i}`, t, 0, 1, -1, -1, T.VOID]));
    }
    const sc = new Script(rows, () => 0, new Uint8Array(0));
    const r = createCompiler(sc).compile([{ name: "GAME.D", text }], { merge: "error" });
    assert.ok(r.ok, r.error);
    return sc;
}

/// the scripts with the part of the module, running: `state` is what the externals of the engine say and hear
function game(state) {
    const sc = dat(KM + REST), c = createCompiler(sc);
    const parts = archolosScripts(sc);
    assert.equal(parts.length, 4);
    for (const p of parts) { const r = c.compile([{ name: "UNION.D", text: p.text }], p); assert.ok(r.ok, r.error); }
    const vm = machine(sc, {
        HLP_ISVALIDNPC: n => n ? 1 : 0,
        SEEN: n => { state.seen.push(n); },
        OLD_LOOP: v => { state.loops.push(v); },
        TAKE: n => { state.taken.push(n); },
        INFOMANAGER_HASFINISHED: () => state.open ? 0 : 1,
        NPC_GETINVITEMBYSLOT: (who, category, slot) => {
            const list = state.items.filter(i => i.category === category), found = list[slot - 1] || null;
            vm.setInstance("ITEM", found);
            return found === null ? 0 : 1;
        }
    });
    return { sc, vm, value: n => vm.values[sc.find(n).index][0], self: () => vm.instances[sc.find("SELF").index] };
}
const empty = () => ({ seen: [], loops: [], taken: [], items: [] });

test("the events of the quests run once in every frame, for the hero", () => {
    const st = empty(), g = game(st), hero = {};
    g.vm.setInstance("HERO", hero);
    for (let i = 0; i < 5; i++) g.vm.call("_FF_HOOK");
    assert.equal(g.value("FRAMES"), 5);
    assert.equal(g.value("EVENTS"), 5);
    assert.ok(st.seen.length === 10 && st.seen.every(n => n === hero));
    assert.equal(g.self() ?? null, null, "after the frame SELF is nobody again");
    // somebody is SELF: it stays
    const other = {};
    g.vm.setInstance("SELF", other);
    g.vm.call("_FF_HOOK");
    assert.equal(st.seen.at(-1), other);
    assert.equal(g.self(), other);
});

test("a program that calls KM_PerFrame itself (0.9.108, 0.9.109) does it alone", () => {
    const st = empty(), g = game(st), hero = {};
    g.vm.setInstance("HERO", hero);
    for (let i = 0; i < 5; i++) { g.vm.call("_FF_HOOK"); g.vm.call("PROGRAM"); }
    assert.equal(g.value("EVENTS"), 6, "only the first frame has it twice");
    assert.ok(st.seen.every(n => n === hero), "in the call of the program the hero is SELF too");
});

test("the items of who may not be robbed: without the list of the engine one by one, with it as in the scripts", () => {
    const st = empty(), g = game(st);
    const item = (category, mainflag, flags) => ({ category, "C_ITEM.MAINFLAG": [mainflag], "C_ITEM.FLAGS": [flags] });
    st.items = [item(1, 2, 256), item(1, 2, 0), item(2, 16, 16), item(8, 1, 0)];
    const flags = () => st.items.map(i => i["C_ITEM.FLAGS"][0]);
    const npc = { "OCNPC.INVENTORY2_OCITEMCONTAINER_CONTENTS": [0] };
    g.vm.call("B_FUCKITEMFLAGS", npc);
    assert.deepEqual(flags(), [256 | 16, 16, 16, 16]);
    g.vm.call("B_UNFUCKITEMFLAGS", npc);
    assert.deepEqual(flags(), [256, 0, 16, 0], "an armour keeps its flag");
    assert.deepEqual(st.loops, []);
    npc["OCNPC.INVENTORY2_OCITEMCONTAINER_CONTENTS"][0] = 1234;
    g.vm.call("B_FUCKITEMFLAGS", npc);
    g.vm.call("B_UNFUCKITEMFLAGS", npc);
    assert.deepEqual(st.loops, [1, 0]);
    assert.deepEqual(flags(), [256, 0, 16, 0]);
});

test("the bar of the mana gets its views once", () => {
    const st = empty(), g = game(st), bar = {};
    g.vm.setInstance("THEBAR", bar);
    g.vm.setInstance("MEM_GAME", { "OCGAME.MANABAR": [77] });
    g.vm.call("INIT_FADESCREEN_ALWAYS");
    g.vm.call("INIT_FADESCREEN_ALWAYS");
    assert.deepEqual(st.taken, [256, 256]);
    assert.equal(bar["OCVIEWSTATUSBAR.RANGE_BAR"][0], 4096 + 256);
    assert.equal(bar["OCVIEWSTATUSBAR.VALUE_BAR"][0], 4096 + 256);
    assert.equal(g.value("FADES"), 2);
});

test("a talk ends when its dialog was not seen by the loop", () => {
    const st = empty(), g = game(st), manager = { "OCINFORMATIONMANAGER.NPC": [0] };
    g.vm.setInstance("MEM_INFORMATIONMAN", manager);
    assert.equal(g.vm.call("ZS_TALK_LOOP"), 1, "only the other one has spoken: the loop runs after it");
    st.open = true;
    assert.equal(g.vm.call("ZS_TALK_LOOP"), 0, "the dialog begins");
    manager["OCINFORMATIONMANAGER.NPC"][0] = 7;
    assert.equal(g.vm.call("ZS_TALK_LOOP"), 0, "the hero chooses");
    st.open = false;
    assert.equal(g.vm.call("ZS_TALK_LOOP"), 1);
    // the scripts alone wait for ever
    const sc = dat(KM + REST), vm = machine(sc, { INFOMANAGER_HASFINISHED: () => 1 });
    vm.setInstance("MEM_INFORMATIONMAN", { "OCINFORMATIONMANAGER.NPC": [0] });
    for (let i = 0; i < 20; ++i) assert.equal(vm.call("ZS_TALK_LOOP"), 0);
});

test("another modification gets nothing, and a part without its functions is left out", () => {
    assert.deepEqual(archolosScripts(dat(REST.replace(/func void Program.*/, ""))), []);
    assert.equal(archolosScripts(dat(KM + REST.replace("B_FuckItemFlags", "B_Other"))).length, 3);
    const event = { name: "GAME", mod: "GOTHICGAME", vdfs: [] };
    assert.equal(isArcholos(event), false);
    assert.equal(isArcholos({ ...event, vdfs: ["KM_Scripts.mod"] }), true);
    assert.equal(isArcholos({ ...event, mod: "THECHRONICLESOFMYRTANA" }), true);
    assert.equal(isArcholos({ ...event, name: "MENU", vdfs: ["KM_Scripts.mod"] }), false);
});

test("the loader gives them to the parser of the game, and index.js uses it for the scripts with LeGo", () => {
    const sc = dat(KM + REST), logs = [];
    let given = null;
    const parser = {
        symbols: () => sc.syms.map(s => [s.name, s.type, s.flags, s.count, s.parent, s.address, s.rtype]),
        value: (i, k) => sc.get(sc.syms[i], k), code: () => sc.code.slice().buffer, apply: ch => { given = ch; }
    };
    const a = createAutorun({ union: { scripts: () => [], ninja: () => [], setting: () => null }, log: t => logs.push(t), own: (e, s) => archolosScripts(s) });
    a.onParser({ name: "GAME", file: "GOTHIC.DAT", engine: "G2A", mod: "X", vdfs: [] }, parser);
    const names = given.symbols.map(s => s.name);
    for (const n of ["KM_PERFRAME_OLD", "_FF_HOOK_OLD", "B_FUCKITEMFLAGS_OLD", "B_UNFUCKITEMFLAGS_OLD", "INIT_FADESCREEN_ALWAYS_OLD"]) assert.ok(names.includes(n), n);
    assert.ok(!logs.some(t => /not compiled/.test(t)), logs.join("\n"));
    const index = fs.readFileSync(path.join(ROOT, "mods", "union", "index.js"), "utf8");
    assert.match(index, /if \(lego\.scan\(sc\)\) return \[\.\.\.archolosScripts\(sc\), \.\.\.attackScripts\(sc\), \.\.\.weaponScripts\(sc\), \.\.\.journalScripts\(sc\), \.\.\.scriptWorld\.scripts\(sc\), wheelScript\(sc\), guildScript\(sc\), wayScript\(sc\)\];/);
    // the program has only the bridges: the rules of this modification are not in it
    for (const f of ["directmemory.cpp", "directmemory_events.cpp"])
        assert.doesNotMatch(fs.readFileSync(path.join(ROOT, "common/game/compatibility", f), "utf8"), /KM_PerFrame|frameSelf/);
});
