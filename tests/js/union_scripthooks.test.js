// The hooks that the scripts of a modification with LeGo have in the original program (mods/union/lib/scripthooks.js) and the places of the game under them.
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const lib = name => require(path.join(__dirname, "..", "..", "mods", "union", "lib", name));
const { createScriptHooks } = lib("scripthooks.js");
const { createPlaces, PLAIN } = lib("places.js");

/// a game with the places, and scripts that answer `answers[address](registers)`
function world(answers, { lego = true, able = true } = {}) {
    const wrapped = new Map(), asked = [], told = [];
    const list = ["oCAIArrow::ReportCollisionToAI", "oCNpc::DoDie", "oCNpc::OpenDeadNpc", "oCNpcInventory::Insert", "oCItem::GetDescription", "oCInformationManager::OnTradeBegin"];
    const places = { list: () => list.map(name => ({ name })), wrap: (name, fn) => { if (fn === null) wrapped.delete(name); else wrapped.set(name, fn); } };
    const scripts = !able ? {} : { hook: (at, registers) => { asked.push([at, registers]); return at in answers ? answers[at](registers) : null; } };
    const at = createPlaces(places), state = { lego };
    const hooks = createScriptHooks({ scripts, around: at.around, lego: () => state.lego, nothing: h => told.push(h) });
    hooks.tick();
    /// the place `name` as the game asks it: [the answer, the arguments of the work of the game or null]
    const go = (name, self, args, answer = 1) => {
        let seen = null;
        const engine = values => { seen = values === undefined ? args : args.map((x, i) => typeof x === "object" || values[i] === undefined ? x : values[i]); return answer; };
        const fn = wrapped.get(name), r = fn === undefined ? undefined : fn(self, args, engine);
        return [r === undefined && seen === null ? engine() : r === undefined ? answer : r, seen];
    };
    return { go, asked, told, wrapped, hooks, state, at };
}
const HERO = { id: 1 }, OTHER = { id: 2 };
const ARROW = ["ITRW_ARROW", 1, 2, 3, OTHER, null, 1];

test("an arrow does not hurt whom the scripts keep from it", () => {
    let chance = 0;
    const w = world({ 0x6A1A0A: r => ({ args: r.args.map((x, i) => i === 5 ? chance : x) }) });
    assert.deepEqual(w.go("oCAIArrow::ReportCollisionToAI", HERO, ARROW), [1, [...ARROW.slice(0, 6), 0]]);
    assert.equal(w.asked[0][1].ebp.at[92], HERO);
    assert.equal(w.asked[0][1].args[6], OTHER, "[esp+28] is the one who is hit");
    chance = 100;
    assert.deepEqual(w.go("oCAIArrow::ReportCollisionToAI", HERO, ARROW), [1, ARROW]);
    const wall = [...ARROW]; wall[4] = null;
    assert.deepEqual(w.go("oCAIArrow::ReportCollisionToAI", HERO, wall), [1, wall]);
    assert.equal(w.asked.length, 2, "a wall is not asked about");
});

test("the weapon stays in the hand of one who may not be robbed, and his body is not opened", () => {
    let hands = true, eax = 5;
    const w = world({ 0x736898: () => ({ hands }), 0x762996: () => ({ eax, given: { eax: 5 } }) });
    assert.deepEqual(w.go("oCNpc::DoDie", OTHER, [HERO, 0], 0), [0, [HERO, 1]]);
    hands = false;
    assert.deepEqual(w.go("oCNpc::DoDie", OTHER, [HERO, 0], 0), [0, [HERO, 0]]);
    assert.deepEqual(w.go("oCNpc::OpenDeadNpc", HERO, [OTHER]), [1, [OTHER]]);
    eax = 9;
    assert.deepEqual(w.go("oCNpc::OpenDeadNpc", HERO, [OTHER]), [0, null]);
    assert.deepEqual(w.told, [HERO]);
});

test("the descriptions come before the game goes on, the count of the gold after the trade is open", () => {
    const steps = [], w = world({ 0x749393: () => ({}), 0x7120E0: () => ({}), 0x662E60: () => { steps.push("scripts"); return {}; } });
    w.go("oCNpcInventory::Insert", HERO, [{}]);
    w.go("oCItem::GetDescription", null, [{}]);
    assert.deepEqual(w.asked, [[0x749393, { esi: { arg: 0 } }], [0x7120E0, { ecx: { arg: 0 } }]]);
    w.wrapped.get("oCInformationManager::OnTradeBegin")(null, [], () => { steps.push("game"); return 0; });
    assert.deepEqual(steps, ["game", "scripts"]);
});

test("without hooks of the scripts the game is as it was, and without LeGo or in an older program nobody asks", () => {
    const w = world({});
    for (const [name, args] of [["oCAIArrow::ReportCollisionToAI", ARROW], ["oCNpc::DoDie", [HERO, 0]], ["oCNpc::OpenDeadNpc", [OTHER]], ["oCItem::GetDescription", [{}]]])
        assert.deepEqual(w.go(name, HERO, args), [1, args], name);
    w.state.lego = false; w.hooks.tick();
    assert.equal(w.wrapped.size, 0, "another game gives the places back");
    assert.equal(world({}, { lego: false }).wrapped.size, 0);
    assert.equal(world({}, { able: false }).wrapped.size, 0, "a program without scripts.hook does it itself");
});

test("the hooks of the plugins are over it, and the work of the game is done once", () => {
    const w = world({ 0x736898: () => ({ hands: true }) });
    w.at.hook("oCNpc::DoDie", (self, args, original) => { original(); original(); return 3; });
    let n = 0;
    const [r, seen] = (() => { let s = null; const v = w.wrapped.get("oCNpc::DoDie")(OTHER, [HERO, 0], values => { ++n; s = values; return 0; }); return [v, s]; })();
    assert.deepEqual([r, n, seen], [3, 1, [HERO, 1]]);
    w.at.hook("oCNpc::DoDie", null);
    w.at.first("oCNpc::DoDie", () => PLAIN);
    assert.deepEqual(w.go("oCNpc::DoDie", OTHER, [HERO, 0], 0), [0, [HERO, 1]]);
});
