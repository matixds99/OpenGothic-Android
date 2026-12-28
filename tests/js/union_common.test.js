// The places that New Balance and The Chronicles of Myrtana both hook (0.9.116): the letters that are not read (lib/unread.js), an arrow that always hurts
// (lib/surehits.js), the health of the hero while the scripts hide his status and the function of an item (lib/scripthooks.js).
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const lib = name => require(path.join(__dirname, "..", "..", "mods", "union", "lib", name));
const { createUnread } = lib("unread.js");
const { createSureHits } = lib("surehits.js");
const { HOOKS } = lib("scripthooks.js");

const at = place => HOOKS.find(h => h.place === place);

test("a letter of the Chronicles has the sign until the hero has read it", () => {
    const read = [0, 1, 0, 0], told = [];
    const symbols = { DOCUMENTSREADSTATES: read, UNREADDOCUMENTSLABELENABLED: [1] };
    const unread = createUnread({ symbol: (name, i) => name in symbols && i < symbols[name].length ? symbols[name][i] : null, hasImage: n => n === "READ_DOCS_LABEL.TGA",
        hud: { configure: o => told.push(o), refreshLabels: () => told.push("again") } });
    const label = e => { const o = { image: "", category: 64, ...e }; unread.label(o); return o.image; };
    unread.newGame();
    assert.deepEqual(told, [{ labels: true }]);
    assert.equal(label({ nutrition: 2 }), "READ_DOCS_LABEL.TGA");
    assert.equal(label({ nutrition: 1 }), "", "he has read it");
    assert.equal(label({ nutrition: 0 }), "", "the scripts do not count it");
    assert.equal(label({}), "", "an older program does not tell the number");
    assert.equal(label({ nutrition: 2, category: 32 }), "", "food");
    assert.equal(label({ nutrition: 2, image: "OTHER.TGA" }), "OTHER.TGA");
    assert.equal(label({ nutrition: 9 }), "", "out of the list");
    read[2] = 1;
    unread.used();
    assert.equal(told[1], "again");
    assert.equal(label({ nutrition: 2 }), "");
    read[2] = 0; symbols.UNREADDOCUMENTSLABELENABLED[0] = 0;
    assert.equal(label({ nutrition: 2 }), "", "switched off by the scripts");
});

test("another game has no such sign and its labels are left alone", () => {
    const told = [], unread = createUnread({ symbol: () => null, hasImage: () => true, hud: { configure: o => told.push(o), refreshLabels: () => told.push(1) } });
    unread.newGame(); unread.used();
    const e = { image: "", category: 64, nutrition: 2 };
    unread.label(e);
    assert.deepEqual([told, e.image], [[], ""]);
});

test("the arrows always hurt only while a plugin has taken the dice out of the program", () => {
    let word = 0x019D8D0F;
    const given = [], hits = createSureHits({ rules: { configure: o => given.push(o) }, game: "G2", word: a => { assert.equal(a, 0x6A1A16); return word; } });
    hits.enter(); hits.apply();
    assert.deepEqual(given, []);
    word = -1869574000;                                  // 0x90909090 as a number with a sign
    hits.apply(); hits.apply();
    assert.deepEqual(given, [{ sureShots: true }]);
    word = 0x019D8D0F;
    hits.apply();
    assert.deepEqual(given[1], { sureShots: false });
    createSureHits({ rules: { configure: () => assert.fail() }, game: "G1", word: () => 0x90909090 }).apply();
    createSureHits({ rules: { configure: () => assert.fail() }, game: "G2", word: () => { throw new Error("no program"); } }).apply();
});

test("only the health is there when the scripts hide the status and want it all the same", () => {
    const h = at("oCGame::UpdatePlayerStatus"), asked = [];
    const run = (args, eax) => h.run(r => { asked.push(r); return eax === null ? null : { eax }; }, null, args);
    assert.equal(run([1, 0], 1), undefined, "it is shown");
    assert.equal(run([0, 0], 1), undefined, "a camera hides it");
    assert.equal(asked.length, 0);
    assert.equal(run([0, 1], 1), 2);
    assert.equal(run([0, 1], 0), undefined);
    assert.equal(run([0, 1], null), undefined, "no script is there");
});

test("the scripts hear of an item that is used, its function stays", () => {
    const h = at("oCItem::GetStateEffectFunc"), asked = [];
    assert.equal(h.at, 0x712B8D);
    assert.equal(h.run(r => { asked.push(r); return {}; }, {}, [{}, 0]), undefined);
    assert.deepEqual(asked, [{ ecx: { arg: 0 } }]);
});

test("a crossbow with several bolts asks the scripts before every shot, the overlay is taken off for the others", () => {
    const h = at("oCNpc::DoShootArrow"), asked = [], off = [];
    const names = { HUMANSCBOWT0NORELOADMDS: "HUMANS_CBOWT0_NoReload.MDS", HUMANSCBOWT1NORELOADMDS: "HUMANS_CBOWT1_NoReload.MDS" };
    const self = { overlays: ["Humans_1hST1.MDS", "humans_cbowt1_noreload.mds"], removeOverlay: n => off.push(n) };
    const shoot = (range, crossbow) => h.run(r => { asked.push(r); return {}; }, self, [{}, range, crossbow], null, null, n => names[n] || null);
    for (const range of [3, -23, -13, -3]) assert.equal(shoot(range, 1), undefined);
    assert.deepEqual(asked, [1, 2, 3, 4].map(() => ({ ecx: self })));
    assert.deepEqual(off, []);
    shoot(0, 0);
    assert.deepEqual(off, [], "a bow is not loaded so");
    shoot(0, 1); shoot(1, 1);
    assert.equal(asked.length, 4);
    assert.deepEqual(off, ["humans_cbowt1_noreload.mds", "humans_cbowt1_noreload.mds"]);
    h.run(() => null, { overlays: undefined }, [{}, 0, 1], null, null, () => null);
});

test("the scripts say how easily a pick breaks", () => {
    const h = at("oCMobLockable::PickLock#dice");
    assert.equal(h.run(r => { assert.deepEqual(r, { ecx: 100 }); return { ecx: 200 }; }), 200);
    assert.equal(h.run(() => ({ ecx: 0 })), undefined);
    assert.equal(h.run(() => null), undefined, "no script is there");
});
