// The names and the slots of the quick saves of zUtilities (mods/union/lib/quicksaves.js) and the theft that somebody sees (lib/theft.js).
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const lib = name => require(path.join(__dirname, "..", "..", "mods", "union", "lib", name));
const { createQuickSaves, spreadSlot } = lib("quicksaves.js");
const { createTheft } = lib("theft.js");

const ask = (more = {}) => ({ slot: 3, slots: 5, name: "Quick save 3", text: "", saves: [], ...more });

test("the number goes on after the highest one", () => {
    const q = createQuickSaves({ mode: () => 1, text: () => null });
    const first = ask(); q.save(first);
    assert.deepEqual([first.name, first.slot, first.text], ["QuickSave 1", 3, ""]);
    const next = ask({ saves: [{ slot: 1, name: "QuickSave 12" }, { slot: 2, name: "QuickSave 9" }, { slot: 4, name: "Quick save 80" }, { slot: 5, name: "QuickSave x" }] }); q.save(next);
    assert.equal(next.name, "QuickSave 13");
});

test("the second mode keeps older ones, the text tells the name and the slot", () => {
    assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 16, 32].map(n => spreadSlot(n, 5)), [1, 2, 1, 3, 1, 2, 1, 4, 5, 1]);
    const q = createQuickSaves({ mode: () => 2, text: () => ({ saved: "Saved.", loaded: "Loaded." }) });
    const e = ask({ saves: [{ slot: 1, name: "QuickSave 7" }] }); q.save(e);
    assert.deepEqual([e.name, e.slot, e.text], ["QuickSave 8", 4, "Saved. 'QuickSave 8' #4"]);
    const l = { slot: 4, name: "QuickSave 8", text: "" }; q.load(l);
    assert.equal(l.text, "Loaded. 'QuickSave 8' #4");
});

test("switched off, the game names them itself", () => {
    const q = createQuickSaves({ mode: () => 0, text: () => ({ saved: "Saved.", loaded: "Loaded." }) }), e = ask();
    q.save(e);
    assert.deepEqual(e, ask());
});

const HERO = { x: 0, y: 0, z: 0 };
const man = (more = {}) => ({ x: 300, y: 0, z: 0, dead: false, unconscious: false, npcType: 0, perceives: () => 1000, guildAttitude: () => 2, attitude: () => 2, notices: () => true, ...more });
const item = (more = {}) => ({ owned: true, ownedRoom: false, x: 1, y: 2, z: 3, ...more });
const sees = (who, thing = item(), isGothic2 = true, symbols = {}) => createTheft({ isGothic2, around: () => [who], constant: n => n in symbols ? symbols[n] : null })(HERO, thing, 1000);

test("a theft is seen by one who minds it, is near enough and looks there", () => {
    assert.equal(sees(man()), true);
    for (const more of [{ dead: true }, { unconscious: true }, { perceives: () => 0 }, { perceives: () => 200 }, { guildAttitude: () => 3 }, { attitude: () => 3 }, { notices: () => false }])
        assert.equal(sees(man(more)), false, JSON.stringify(Object.keys(more)));
    assert.equal(sees(man({ npcType: 4 }), item(), true, { NPCTYPE_FRIEND: 4 }), false);
    assert.equal(sees(man({ y: 300 }), item({ ownedRoom: true })), false, "another floor of the house");
    assert.equal(sees(man({ y: 300 }), item({ ownedRoom: true }), true, { PERC_DIST_INDOOR_HEIGHT: 400 }), true);
    assert.equal(sees(man(), item({ owned: false }), false), false, "Gothic 1: a thing of nobody");
    assert.equal(sees(man(), item({ owned: false }), true), true);
});

test("the characters are asked four times a second, and never in an older program", () => {
    let asked = 0;
    const watched = createTheft({ isGothic2: true, around: () => { ++asked; return []; }, constant: () => null });
    for (let now = 0; now <= 1000; now += 16) watched(HERO, item(), now);
    assert.ok(asked >= 3 && asked <= 5, String(asked));
    watched(HERO, item({ x: 9 }), 1001);
    assert.ok(asked <= 6);
    const before = asked;
    assert.equal(watched(HERO, { watched: true }, 5000), true);
    assert.equal(asked, before);
});
