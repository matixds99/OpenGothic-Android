// The things in the hands of a character: the flask at the table of alchemy, the tongs at the one of runes, the arrow of a bow. A hook that
// replaced oCNpc::EV_DestroyInteractItem (New Balance) found nothing in the slots of the old model and did nothing, so the hero kept them
// (mods/union/lib/hooks.js, lib/objects.js, lib/worn.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createObjects } = require("../../mods/union/lib/objects.js");
const { createHooks } = require("../../mods/union/lib/hooks.js");
const { createWorn } = require("../../mods/union/lib/worn.js");
const tables = require("../../mods/union/lib/tables.js"), SITES = require("../../mods/union/lib/sites.js"), engines = require("../../mods/union/lib/engines.js");

const MUNITION = 1 << 3, NAMES = { 601: "ITRW_ARROW", 602: "ITMI_FLASK", 603: "ITMI_TUSK" }, FLAGS = { 601: MUNITION };
const MESSAGES = ["Insert", "Exchange", "Destroy"].map(n => `oCNpc::EV_${n}InteractItem`);

/// `work({name, ptr, ask, make, original})`: what the hook of the plugin does
function world(gothic, work) {
    const words = new Map(), texts = new Map(), at = new Map(), answers = new Map(), places = new Map(), log = [], S = SITES[gothic], T = tables[gothic], hooked = new Map(MESSAGES.map(n => [S.functions[n][0], n]));
    let next = 0x20000000;
    const u32 = (a, v) => v === undefined ? words.get(a) || 0 : void words.set(a, v >>> 0), f = new DataView(new ArrayBuffer(4));
    const ask = (name, sig, ...args) => at.get(T.functions[name].find(x => x[2].startsWith(sig))[0])(...args);
    const text = t => { const p = union.alloc(32); texts.set(p, t); return p; };
    const make = index => ask("oCWorld::CreateVob", "(zTVobType,int)", 0, 0x81, index);
    const union = { version: 6, u32, i32: a => u32(a) | 0, f32: (a, v) => { if (v === undefined) { f.setUint32(0, u32(a)); return f.getFloat32(0); } f.setFloat32(0, v); u32(a, f.getUint32(0)); }, u16: () => 0, str: () => "",
        ints: (a, n) => Array.from({ length: n }, (_, i) => u32(a + i * 4) | 0), alloc(n) { const a = next; next += (n + 15) & ~15; return a; }, free() { }, allow() { }, define: (a, how, fn) => { at.set(a, fn); answers.set(a, { how, fn }); },
        isPatched: a => hooked.has(a), call: (a, ptr, ...rest) => hooked.has(a) ? work({ name: hooked.get(a), ptr, ask, make, text, original: () => at.get(a)(ptr, ...rest) }) | 0 : 0 };
    const bag = new Map([["ITRW_ARROW", 20], ["ITMI_FLASK", 1]]), decor = new Map();
    const hero = { id: 1, serial: 1, valid: true, isPlayer: true, name: "Hero", instance: "PC_HERO", weaponState: 0, weaponItem: "", rangedItem: "", health: 10, maxHealth: 10, mana: 5, maxMana: 5, strength: 10, dexterity: 10, protection: [], x: 0, y: 0, z: 0, rotation: 0,
        setAttribute() { }, setProtection() { }, setMana() { }, itemCount: n => bag.get(n) || 0, addItem(n, k) { bag.set(n, (bag.get(n) || 0) + k); return true; }, removeItem(n, k) { bag.set(n, (bag.get(n) || 0) - k); return true; }, setDecor(slot, n) { if (n === "") decor.delete(slot); else decor.set(slot, n); return true; },
        get inventory() { return [...bag].filter(([, n]) => n > 0).map(([instance, count]) => ({ instance, instanceId: Number(Object.keys(NAMES).find(k => NAMES[k] === instance)), count, name: instance })); } };
    const index = n => Object.keys(NAMES).find(k => NAMES[k] === String(n).toUpperCase());
    const objects = createObjects({ union, gothic, engine: engines[gothic], game: { player: hero, focus: { get: () => null, items: own => own ? hero.inventory : [] } }, makeText: (p, t) => texts.set(p, t), setText: (p, t) => texts.set(p, t), textOf: p => texts.get(p) || "",
        symbol: n => index(n) === undefined ? null : { index: Number(index(n)), name: NAMES[index(n)] }, itemData: { of: i => ({ name: NAMES[i], instance: NAMES[i], fields: [{ field: "MAINFLAG", number: FLAGS[i] || 64, text: null, at: T.fields.oCItem.mainflag - T.fields.oCItem.idx }] }) },
        weaponMode: () => 0, log: t => log.push(t), sound() { }, nameOf: i => NAMES[i] || "", script: () => undefined, particles: () => [], exists: () => false });
    objects.define();
    const hooks = createHooks({ union, gothic, objects, views: { hasWindow: () => false }, makeText: (p, t) => texts.set(p, t), setText: (p, t) => texts.set(p, t), textOf: p => texts.get(p) || "", answers: new Map(answers), watch: () => true,
        wrap: (name, fn) => { places.set(name, fn); return true; }, guarded: (place, value, fn) => fn(), log: t => log.push(t) });
    hooks.define(); hooks.refresh();
    objects.refresh(16, null);
    const come = (name, item) => { let times = 0; places.get(name)(hero, [6, null, item, 0, 0, "ZS_LEFTHAND"], () => { ++times; return 1; }); return times; };
    return { hero, bag, decor, ask, make, text, come, field: T.fields.oCNpc.interactItem, u32, ptr: () => objects.npcObject(hero) };
}

for (const gothic of ["G2", "G1"]) test(`${gothic}: a hook that does the work itself does not keep the thing in the hand`, () => {
    const g = world(gothic, () => 1);
    for (const name of MESSAGES) assert.equal(g.come(name, "ITMI_FLASK"), 1, name);
});

test("what such a hook has done to the bag and the hands is not done twice", () => {
    const seen = [];
    const g = world("G2", ({ ptr, ask, make, text }) => {
        const item = make(602);
        ask("oCNpc::PutInInv", "(oCItem *", ptr, item);
        ask("oCNpc::PutInInv", "(oCItem *", ptr, item);
        seen.push(g.bag.get("ITMI_FLASK"));
        ask("oCNpc::RemoveFromInv", "(int,", ptr, 602, 1);
        ask("oCNpc::PutInSlot", "(zSTRING", ptr, text("ZS_LEFTHAND"), item, 1);
        return 1;
    });
    assert.equal(g.come(MESSAGES[1], "ITMI_FLASK"), 1);
    assert.deepEqual(seen, [3]);
    assert.deepEqual([g.bag.get("ITMI_FLASK"), g.decor.size, g.u32(g.ptr() + g.field)], [1, 0, 0]);
});

test("a hook that calls the original: the game does it once, and what the hook does besides stays", () => {
    const g = world("G2", ({ ptr, ask, make, text, original }) => {
        original();
        ask("oCNpc::PutInInv", "(oCItem *", ptr, make(603));
        ask("oCNpc::PutInSlot", "(zSTRING", ptr, text("ZS_LEFTHAND"), make(603), 1);
        return 1;
    });
    assert.equal(g.come(MESSAGES[2], "ITMI_FLASK"), 1);
    assert.deepEqual([g.bag.get("ITMI_TUSK"), g.decor.get("ZS_LEFTHAND")], [1, "ITMI_TUSK"]);
});

test("an arrow that a plugin puts into the hand is the one of the game: it does not stay, and the bag has not one more", () => {
    let had = 0;
    const g = world("G2", () => 0), put = (slot, index, into = true) => { const i = g.make(index); if (into) g.ask("oCNpc::PutInInv", "(oCItem *", g.ptr(), i); had = g.bag.get("ITRW_ARROW"); g.ask("oCNpc::PutInSlot", "(zSTRING", g.ptr(), g.text(slot), i, 1); };
    put("ZS_RIGHTHAND", 601);
    assert.equal(had, 21);
    assert.deepEqual([g.bag.get("ITRW_ARROW"), g.decor.size], [20, 0]);
    put("ZS_RIGHTHAND", 601, false);
    assert.deepEqual([g.bag.get("ITRW_ARROW"), g.decor.size], [20, 0]);
    put("ZS_RIGHTHAND", 603, false); put("BIP01 SPINE", 601, false);        // another thing, and a quiver on the back
    assert.deepEqual([...g.decor], [["ZS_RIGHTHAND", "ITMI_TUSK"], ["BIP01 SPINE", "ITRW_ARROW"]]);
    g.ask("oCNpc::RemoveFromSlot", "(zSTRING", g.ptr(), g.text("ZS_RIGHTHAND"), 0, 1);
    assert.deepEqual([...g.decor.keys()], ["BIP01 SPINE"]);
});

test("a savegame with an arrow in the hand (0.9.86 to 0.9.88): it is gone, the other things of the model stay", () => {
    const drawn = new Map(), saved = { worn: { places: {}, marks: [], decor: { ZS_RIGHTHAND: "ITRW_ARROW", "BIP01 SPINE": "ITAR_QUIVER" } } };
    const h = { valid: true, serial: 1, instance: "PC_HERO", armor: "", itemCount: () => 1, setDecor(slot, n) { drawn.set(slot, n); return true; } };
    const worn = createWorn({ hero: () => h, scripts: { symbol: () => null }, call: () => 0, itemData: () => null, savegame: { get: k => saved[k], set: (k, v) => { saved[k] = JSON.parse(JSON.stringify(v)); } } });
    worn.tick(600);
    assert.deepEqual([...drawn], [["BIP01 SPINE", "ITAR_QUIVER"]]);
    worn.decor("BIP01 PELVIS", "TUSK");
    assert.deepEqual(Object.keys(saved.worn.decor), ["BIP01 SPINE", "BIP01 PELVIS"]);
});

for (const gothic of ["G2", "G1"]) test(`${gothic}: a plugin that reads the list of the bag itself finds the things (Harad and Bosper of New Balance buy weapons)`, () => {
    const g = world(gothic, () => 1), { oCNpc: N, oCNpcInventory: V, oCItem: I } = tables[gothic].fields, bag = g.ptr() + N.inventory2, seen = [];
    g.ask("oCNpcInventory::UnpackAllItems", "", bag);
    const list = g.u32(bag + V.contents);
    assert.equal(list, g.ask("oCItemContainer::GetContents", "", bag));
    for (let n = g.u32(list + 8); n !== 0; n = g.u32(n + 8)) seen.push(g.u32(g.u32(n + 4) + I.amount));
    assert.deepEqual(seen, [20, 1]);
});
