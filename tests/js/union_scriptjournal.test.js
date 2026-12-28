// The bestiary and the bounties of The Chronicles of Myrtana in the journal (mods/union/lib/scriptjournal.js): the scripts write their texts into variables,
// the game gets the lists.
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const ROOT = path.join(__dirname, "..", "..");
const lib = name => require(path.join(ROOT, "mods", "union", "lib", name));
const { Script, createCompiler, T, F } = lib("compiler.js");
const { journalScripts, createScriptJournal } = lib("scriptjournal.js");
const { machine } = require("./daedalus_machine.js");

const EXTERNALS = [["HLP_STRCMP", [T.STRING, T.STRING], T.INT], ["CONCATSTRINGS", [T.STRING, T.STRING], T.STRING], ["ENGINE", [], T.VOID]];
const GAME = `
const string newlineString = "|";
const string BestiaryItemListName = "MENU_ITEM_LIST_BESTIARY"; const string BountyLogItemListName = "MENU_ITEM_LIST_BOUNTYLOG";
const string BestiaryContentViewer = "B_VIEW"; const string BestiaryContentViewerDetails = "B_DETAILS"; const string BestiaryContentViewerImage = "B_IMAGE";
const string BountyLogContentViewer = "N_VIEW"; const string BountyLogContentViewerImage = "N_IMAGE"; const string BountyLogContentViewerBack = "N_BACK";
var int bestiaryUnlocked; var int bountyLogUnlocked; var int bestiary_SelectedItemId; var int bountyLog_SelectedItemId; var int cleared;
func void zCMenuItemList__DeleteContent(var string menuName) { ENGINE(); };
func void zCMenuItemList__InsertEnd(var string title, var string content, var string menuName, var string contentViewerName) { ENGINE(); };
func void zCMenuItemText_SetText(var string name, var string val) { ENGINE(); };
func void zCMenuItemText_SetTopLine(var string name, var int line) { ENGINE(); };
func void zCMenuItem_InsertBack(var string name, var string tex) { ENGINE(); };
func void Bestiary_ClearTmp() { cleared += 1; };
func void BountyLog_ClearTmp() { cleared += 1; };
func void Bestiary_SetTopics() {
    zCMenuItemList__DeleteContent(BestiaryItemListName);
    zCMenuItemList__InsertEnd("Dzik", "a", BestiaryItemListName, BestiaryContentViewer);
    zCMenuItemList__InsertEnd("Wilk", "b", BestiaryItemListName, BestiaryContentViewer);
};
func void BountyLog_SetTopics() { zCMenuItemList__InsertEnd("Akton", "c", BountyLogItemListName, BountyLogContentViewer); };
func void Bestiary_UpdateSelectedItem() {
    if (bestiary_SelectedItemId == 1) {
        zCMenuItemText_SetText(BestiaryContentViewerDetails, "Obrażenia: - ogień"); zCMenuItem_InsertBack(BestiaryContentViewerImage, "WOLF.TGA"); zCMenuItemText_SetText(BestiaryContentViewer, "Szary.");
    } else { zCMenuItemText_SetText(BestiaryContentViewer, "Tłusty."); };
    zCMenuItemText_SetTopLine(BestiaryContentViewer, 1);
};
func void BountyLog_UpdateSelectedItem() {
    zCMenuItem_InsertBack(BountyLogContentViewerImage, "AKTON.TGA"); zCMenuItem_InsertBack(BountyLogContentViewerBack, "PAPER.TGA"); zCMenuItemText_SetText(BountyLogContentViewer, "Poszukiwany.");
};`;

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

function journal() {
    const sc = dat(GAME), given = [], logs = [];
    let engine = 0;
    for (const p of journalScripts(sc)) { const r = createCompiler(sc).compile([{ name: "UNION.D", text: p.text }], p); assert.ok(r.ok, r.error); }
    const vm = machine(sc, { HLP_STRCMP: (a, b) => a === b ? 1 : 0, CONCATSTRINGS: (a, b) => a + b, ENGINE: () => { ++engine; } });
    vm.get = n => vm.values[sc.find(n).index][0]; vm.set = (n, v) => { vm.values[sc.find(n).index][0] = v; };
    const scripts = { symbol: n => sc.find(n), call: (n, ...a) => vm.call(n, ...a), text: n => String(vm.get(n)).replaceAll("|", "\n") };
    const j = createScriptJournal({ scripts, rules: { configure: o => given.push(o.journalTopics) }, number: n => vm.get(n), log: t => logs.push(t), clock: () => 0 });
    return { j, vm, given, logs, scripts, engine: () => engine, sc };
}

test("the journal gets the bestiary and the bounties as the scripts have them", () => {
    const w = journal();
    assert.ok(w.j.opening());
    assert.deepEqual(w.given[0].map(l => [l.name, l.open, l.topics.length]), [["MENU_ITEM_LIST_BESTIARY", false, 0], ["MENU_ITEM_LIST_BOUNTYLOG", false, 0]]);
    w.vm.set("BESTIARYUNLOCKED", 1); w.vm.set("BOUNTYLOGUNLOCKED", 1);
    w.j.opening(); w.j.opening();
    const [beasts, bounties] = w.given[2];
    assert.deepEqual(beasts.topics, [{ name: "Dzik", entries: ["Tłusty."], image: "" }, { name: "Wilk", entries: ["Obrażenia: - ogień", "Szary."], image: "WOLF.TGA" }]);
    assert.deepEqual([bounties.open, bounties.topics], [true, [{ name: "Akton", entries: ["Poszukiwany."], image: "AKTON.TGA" }]]);
    assert.equal(w.engine(), 0, "nothing of the menu of the old engine is called");
    assert.equal(w.vm.get("CLEARED"), 6);
});

test("scripts that fail are asked once, the journal is as before", () => {
    const w = journal();
    let calls = 0;
    w.scripts.call = () => { ++calls; throw new Error("no memory"); };
    assert.equal(w.j.opening(), false);
    assert.deepEqual(w.given, [[]]);
    const n = calls;
    assert.equal(w.j.opening(), false);
    assert.equal(calls, n);
    w.j.newGame(); w.j.opening();
    assert.ok(calls > n);
});

test("another modification is left alone", () => {
    const sc = dat("var int x;");
    assert.deepEqual(journalScripts(sc), []);
    const j = createScriptJournal({ scripts: { symbol: () => null }, rules: { configure: () => assert.fail() }, number: () => 0 });
    assert.equal(j.opening(), false);
    assert.equal(createScriptJournal({ scripts: null, rules: null, number: () => 0 }).opening(), false);
});
