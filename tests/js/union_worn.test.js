// The helmet and the trophies of the hero (mods/union/lib/worn.js), the wisp of the scripts (lib/summonedwisp.js), the way of the game past the
// hooks (lib/places.js), a hook that does not know a thing that is used or does not teleport (lib/hooks.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createWorn, nakedScript } = require("../../mods/union/lib/worn.js");
const { createSummonedWisp } = require("../../mods/union/lib/summonedwisp.js");
const { createPlaces, PLAIN } = require("../../mods/union/lib/places.js");
const { callScript } = require("../../mods/union/lib/scriptcalls.js");
const { createHotkeys } = require("../../mods/union/lib/hotkeys.js");

const MAGIC = 0x80000000 | 0;
const ITEMS = {
    CROWN: { category: 16, flags: 0, wear: 2, on: 101, off: 102, protection: [0, 0, 5], atr: [3], value: [15] },
    HOOD: { category: 16, flags: 0, wear: 2, on: 0, off: 0, atr: [], value: [] },
    MAIL: { category: 16, flags: 0, wear: 1, on: 0, off: 0 },
    TUSK: { category: MAGIC, flags: 1 << 25, on: 103, off: 104 },
    BOOK: { category: MAGIC, flags: 1 << 25, on: 105, off: 106 },
    SCEPTRE: { category: MAGIC, flags: 0, on: 107, off: 108 },
    RING: { category: MAGIC, flags: 1 << 11, on: 109, off: 110 },
    CLAW: { category: 1, flags: 0, on: 0, off: 0, use: 111 }
};
function game({ bone = "ZS_HELMET", settled = () => true, more = {} } = {}) {
    const bag = new Map(Object.keys(ITEMS).map(n => [n, 1])), saved = new Map(), calls = [], silent = [], drawn = new Map(), names = Object.keys(ITEMS);
    let pictures = [], self = "nobody";
    const h = { valid: true, isPlayer: true, serial: 1, instance: "PC_HERO", armor: "MAIL", health: 40, maxHealth: 40, mana: 10, maxMana: 10, strength: 10, dexterity: 10, protection: [0, 0, 0, 0, 0, 0, 0, 0],
        itemCount: n => bag.get(n) || 0, addItem: (n, c) => { bag.set(n, (bag.get(n) || 0) + c); return true; }, removeItem: (n, c) => { bag.set(n, bag.get(n) - c); },
        setProtection(i, v) { this.protection[i] = v; }, setAttribute(i, v) { this[["health", "maxHealth", "mana", "maxMana", "strength", "dexterity"][i]] = v; },
        setDecor(slot, n) { if (slot !== bone) return false; if (n === "") return drawn.delete(slot); drawn.set(slot, n); return true; } };
    const scripts = { symbol: n => n === "UNION_ITEM_FUNCTION" ? { index: 1 } : names.includes(n) ? { index: 50 + names.indexOf(n) } : null,
        instance(n, who) { if (who === undefined) return self; self = who; return true; }, call(f, ...a) { calls.push([f, self === h, ...a]); } };
    const worn = createWorn({ ...more, settled, hero: () => h, scripts, call: (n, index, which) => { if (n === "UNION_SILENT") { silent.push(index === h); return null; } const i = ITEMS[names[index - 50]]; return [i.on, i.off, i.use || 0][which]; },
        itemData: () => ({ of: index => { const i = ITEMS[names[index - 50]]; return { fields: [["PROTECTION", i.protection || []], ["CHANGE_ATR", i.atr || []], ["CHANGE_VALUE", i.value || []]].flatMap(([field, all]) => all.map(number => ({ field, number }))) }; } }),
        savegame: { get: (k, d) => saved.has(k) ? JSON.parse(saved.get(k)) : d, set: (k, v) => saved.set(k, JSON.stringify(v)) }, pictures: l => { pictures = l; } });
    const item = (n, more) => ({ instance: n, condAtr: [0, 0, 0], condValue: [0, 0, 0], ...ITEMS[n], ...more });
    return { h, bag, calls, silent, drawn, worn, item, scripts, use: (n, more) => worn.equip(h, [item(n, more)]), self: () => self, pictures: () => pictures.flatMap(p => p.instances) };
}

test("a crown is worn with the armor: its scripts, its protection and mana, taken off again", () => {
    const g = game();
    assert.equal(g.use("CROWN"), 0);
    assert.deepEqual([g.h.maxMana, g.h.protection[2], g.h.armor, g.drawn.get("ZS_HELMET")], [25, 5, "MAIL", "CROWN"]);
    assert.deepEqual(g.calls, [[101, true]]);
    assert.equal(g.self(), "nobody", "SELF is as it was");
    assert.deepEqual(g.pictures(), ["CROWN"]);
    g.use("HOOD");
    assert.deepEqual([g.h.maxMana, g.h.protection[2], g.drawn.get("ZS_HELMET"), g.worn.helmet()], [10, 0, "HOOD", "HOOD"]);
    g.use("HOOD");
    assert.deepEqual([g.drawn.size, g.worn.helmet(), g.pictures()], [0, "", []]);
});

test("one trophy at a time, a sceptre beside it; rings, armor and things that are used are not from here", () => {
    const g = game();
    g.use("TUSK"); g.use("SCEPTRE"); g.use("BOOK");
    assert.deepEqual(g.calls.map(c => c[0]), [103, 107, 104, 105]);
    assert.deepEqual(["TUSK", "BOOK", "SCEPTRE"].map(g.worn.isWorn), [false, true, true]);
    for (const n of ["RING", "MAIL", "CLAW"]) assert.equal(g.use(n), undefined, n);
    assert.equal(g.worn.equip({ ...g.h, isPlayer: false }, [g.item("CROWN")]), undefined);
});

test("the conditions, a helmet that a script puts on, a thing that is sold, a savegame, a model without the bone of the helmet", () => {
    const g = game({ bone: "BIP01 HEAD" });
    g.use("CROWN", { condAtr: [4, 0, 0], condValue: [50, 0, 0] });
    assert.deepEqual([g.calls, g.worn.helmet()], [[["G_CANNOTUSE", true, 1, 4, 50]], ""]);
    assert.equal(g.worn.equipItem(g.h, [g.item("CROWN")]), 1);
    assert.equal(g.worn.equipItem(g.h, [g.item("MAIL")]), undefined);
    assert.equal(g.drawn.get("BIP01 HEAD"), "CROWN");
    g.drawn.clear(); g.worn.enter(); g.worn.tick(600);
    assert.deepEqual([g.drawn.get("BIP01 HEAD"), g.h.maxMana, g.pictures()], ["CROWN", 25, ["CROWN"]]);
    g.bag.set("CROWN", 0); g.worn.tick(600);
    assert.deepEqual([g.h.maxMana, g.worn.helmet(), g.bag.get("CROWN"), g.calls.at(-1)], [10, "", 0, [102, true]]);
    g.worn.mark("claw", true); assert.deepEqual(g.pictures(), ["CLAW"]);
    g.worn.mark("claw", false); assert.deepEqual(g.pictures(), []);
});

test("a savegame of the original with a helmet: it is worn, what it gives is not added again", () => {
    const g = game();
    assert.equal(g.worn.making(g.h, [g.item("MAIL")]), undefined);
    assert.equal(g.worn.making(g.h, [g.item("CROWN")]), 1);
    g.worn.enter(); g.worn.tick(600);
    assert.deepEqual([g.h.maxMana, g.worn.helmet(), g.drawn.get("ZS_HELMET"), g.calls], [10, "CROWN", "CROWN", []]);
    g.use("CROWN");
    assert.deepEqual([g.worn.helmet(), g.calls], ["", [[102, true]]]);
});

test("while a game is made nothing is read from the savegame, what a plugin puts on the bones is kept for later", () => {
    let settled = false;
    const g = game({ bone: "BIP01 PELVIS", settled: () => settled });
    g.worn.decor("Bip01 Pelvis", "tusk"); g.worn.mark("CLAW", true);
    assert.deepEqual([g.worn.isWorn("CLAW"), g.worn.helmet(), g.drawn.get("BIP01 PELVIS")], [false, "", "TUSK"]);
    settled = true; g.drawn.clear(); g.worn.enter(); g.worn.tick(600);
    assert.equal(g.drawn.get("BIP01 PELVIS"), "TUSK");
    g.worn.decor("BIP01 PELVIS", ""); g.drawn.clear(); g.worn.enter(); g.worn.tick(600);
    assert.equal(g.drawn.size, 0);
});

test("the hero is a creature for a while: nothing on its bones, nothing is taken off or given twice, no word about a naked hero", () => {
    let told = 0;
    const g = game({ more: { creature: h => h.guild >= 21, variable: n => n === "WARNNAKEDDAY" ? told : null } });
    const { symbol, call } = g.scripts;
    g.scripts.symbol = n => n === "UNION_NAKED_TOLD" ? { index: 2 } : symbol(n); g.scripts.call = (f, ...a) => f === "UNION_NAKED_TOLD" ? void (told = 1) : call(f, ...a);
    Object.assign(g.h, { guild: 1, x: 0, y: 0, z: 0 });
    g.use("CROWN"); g.use("TUSK"); g.worn.mark("CLAW", true); g.worn.tick(600);
    const calls = g.calls.length, bag = new Map(g.bag), mana = g.h.maxMana;
    g.worn.turns();
    assert.deepEqual([g.drawn.size, told, g.worn.helmet()], [0, 1, "CROWN"]);
    // the creature has no such bone, an empty bag and the numbers of its own
    const setDecor = g.h.setDecor;
    Object.assign(g.h, { guild: 41, instance: "BLOODFLY", armor: "", maxMana: 0, setDecor: () => { throw new Error("not on a creature"); } }); g.bag.clear(); told = 0;
    for (let i = 0; i < 5; ++i) g.worn.tick(600);
    assert.equal(g.worn.equip(g.h, [g.item("CROWN")]), undefined);
    assert.deepEqual([told, g.worn.helmet(), g.worn.isWorn("TUSK"), g.worn.isWorn("CLAW"), g.calls.length, g.bag.size], [1, "CROWN", true, true, calls, 0]);
    assert.deepEqual(g.silent, [true], "it does not cry with the voice of the hero, told once");
    Object.assign(g.h, { guild: 1, instance: "PC_HERO", armor: "MAIL", maxMana: mana, setDecor }); for (const [k, v] of bag) g.bag.set(k, v);
    g.worn.tick(600);
    assert.deepEqual([g.drawn.get("ZS_HELMET"), g.h.maxMana, g.calls.length], ["CROWN", mana, calls]);
});

test("a teleport: what he wears is put on his bones again, not at every step", () => {
    const g = game(); Object.assign(g.h, { x: 0, y: 0, z: 0 });
    g.use("CROWN"); g.worn.tick(600); g.drawn.clear();
    g.h.x = 400; g.worn.tick(600); assert.equal(g.drawn.size, 0);
    g.h.x = 90000; g.worn.tick(600); assert.equal(g.drawn.get("ZS_HELMET"), "CROWN");
    // the spell did not turn him into a creature after all
    g.worn.turns(); assert.equal(g.drawn.size, 0); g.worn.tick(600); assert.equal(g.drawn.get("ZS_HELMET"), "CROWN");
});

test("the function for the warning is only in scripts that have it", () => {
    const sc = s => ({ find: n => s[n] || null });
    assert.equal(nakedScript(sc({})), "");
    assert.equal(nakedScript(sc({ WARNNAKEDDAY: { type: 2, count: 1, flags: 1 } })), "", "a constant");
    assert.match(nakedScript(sc({ WARNNAKEDDAY: { type: 2, count: 1, flags: 0 } })), /func void UNION_NAKED_TOLD\(\) \{ WARNNAKEDDAY = 1; \};/);
});

test("PLAIN: the game does its work, the hooks are not asked", () => {
    const at = new Map(), p = createPlaces({ list: () => [{ name: "A" }], wrap: (n, f) => at.set(n, f) });
    let plain = false, asked = 0;
    p.hook("A", () => { ++asked; return 0; });
    p.first("A", () => plain ? PLAIN : undefined);
    assert.equal(at.get("A")(null, [], () => 1), 0);
    plain = true;
    assert.equal(at.get("A")(null, [], () => 1), undefined);
    assert.equal(asked, 1);
});

function wispGame({ skills = {}, things = [], amulet = true, guilds = [] } = {}) {
    const said = [], h = { valid: true, x: 0, y: 0, z: 0, rotation: 0, hasItem: () => amulet };
    const w = { id: 7, valid: true, instance: "WISP_DETECTOR", name: "Wisp", guild: 30, x: 100, y: 0, z: 0, puppet: false, setPuppet(on) { this.puppet = on; }, setRotation() { }, setPosition(x, y, z) { Object.assign(this, { x, y, z }); }, remove() { this.valid = false; } };
    let there = true;
    const near = (r, o) => things.filter(i => !i.body && Math.hypot(i.x - o.x, i.y - o.y, i.z - o.z) <= r && (!o.category || (o.category & i.category) !== 0)).map(i => ({ owned: false, count: 1, name: i.instance, ...i, index: things.indexOf(i) }));
    const items = { nearby: near, pickup(i, o) { assert.equal(o.fetched, true); things.splice(i, 1); return true; }, corpses: (r, u, o) => things.filter(i => i.body && Math.hypot(i.x - o.x, i.z - o.z) <= r), lootCorpse(id) { things.find(b => b.id === id).loot = []; return true; } };
    const wisp = createSummonedWisp({ game: { items, npcs: { nearby: () => [...(there && w.valid ? [w] : []), ...guilds], find: () => there && w.valid ? w : null, spawn: () => { there = true; w.valid = true; return w; } } }, hero: () => h, variable: n => n.startsWith("WISPSKILL") && skills !== null ? skills[n.slice(9)] || 0 : null, humans: () => 22, exists: () => true, say: t => said.push(t), language: () => "pl" });
    return { h, w, wisp, said, things, gone: () => { there = false; }, run(ms) { for (let i = 0; i < ms; i += 16) wisp.tick(16, true); } };
}
const thing = (instance, category, x, more) => ({ instance, category, x, y: 0, z: 0, ...more });

test("the wisp brings what it has learned, not the keys and not what somebody would miss", () => {
    const list = () => [thing("ITMI_GOLD", 1, 700), thing("ITWR_NOTE", 0x40, 600), thing("ITMW_SWORD", 2, 500), thing("ITKE_CITY", 1, 400), thing("ITMI_CUP", 1, 650, { owned: true })];
    const g = wispGame({ skills: { 7: 1 }, things: list(), guilds: [{ id: 9, guild: 3, instance: "MAN", x: 800, y: 0, z: 0 }] });
    g.run(8000);
    assert.deepEqual(g.things.map(i => i.instance), ["ITMW_SWORD", "ITKE_CITY", "ITMI_CUP"]);
    assert.ok(g.said.includes("Ognik: ITMI_GOLD"));
    assert.equal(g.w.puppet, false, "at rest it is a character as the others");
    const all = wispGame({ skills: { 1: 1, 7: 1 }, things: list() });
    all.run(8000);
    assert.deepEqual(all.things.map(i => i.instance), ["ITKE_CITY"]);
});

test("the wisp: the dead with the talent for it, the amulet, a hero who has gone far, a talk", () => {
    const body = () => [{ body: true, id: 3, name: "Wolf", x: 600, y: 0, z: 0, loot: [{ instanceId: 5, name: "Meat", count: 2 }] }];
    const no = wispGame({ things: body() }); no.run(6000); assert.equal(no.things[0].loot.length, 1);
    const yes = wispGame({ things: body(), skills: { 0: 1 } }); yes.run(6000); assert.equal(yes.things[0].loot.length, 0);
    assert.deepEqual(yes.said, ["Ognik: Meat x2"]);
    yes.h.x = 9000; yes.run(100); assert.ok(Math.abs(yes.w.x - 9120) < 1);
    const far = wispGame({ things: [thing("ITMI_GOLD", 1, 900)] }); far.run(400); assert.ok(far.w.x > 200); assert.equal(far.w.puppet, false, "nothing is left when the mod stops");
    far.h.talking = true; const x = far.w.x; far.run(50); assert.equal(far.w.x, x);
    const raven = wispGame({ skills: null, things: [thing("ITMI_GOLD", 1, 300)] }); raven.run(3000); assert.deepEqual([raven.things.length, raven.w.x, raven.wisp.known()], [1, 100, false], "the wisp of the original is led by its scripts");
    const poor = wispGame({ amulet: false }); poor.gone(); poor.wisp.call(true); assert.deepEqual(poor.said, ["Nie masz amuletu wędrującego ognika."]);
    const rich = wispGame(); rich.gone(); rich.wisp.call(true); assert.ok(rich.wisp.isCalled()); rich.wisp.call(false); assert.ok(!rich.wisp.isCalled());
});

/// a world with any number of wisps, as the savegames of New Balance had them
function manyWisps({ amulet = true, wisps = 0 } = {}) {
    let next = 1, all = [];
    const said = [], h = { valid: true, instance: "PC_HERO", guild: 1, x: 0, y: 0, z: 0, rotation: 0, hasItem: n => amulet && n === "ITAM_ADDON_WISPDETECTORNEW" };
    const add = (x = 100) => { const w = { id: next++, valid: true, dead: false, instance: "WISP_DETECTOR", name: "Wisp", guild: 30, x, y: 0, z: 0, setPuppet() { }, setRotation() { }, setPosition(px, py, pz) { Object.assign(this, { x: px, y: py, z: pz }); }, remove() { this.valid = false; all = all.filter(o => o !== this); } }; all.push(w); return w; };
    for (let i = 0; i < wisps; ++i) add();
    const npcs = { nearby: r => all.filter(w => Math.hypot(w.x - h.x, w.z - h.z) <= r), find: () => all[0] || null, spawn: (n, x) => add(x) };
    const wisp = createSummonedWisp({ game: { npcs, items: { nearby: () => [], corpses: () => [] } }, hero: () => h, variable: n => n.startsWith("WISPSKILL") ? 0 : null, humans: () => 16, exists: () => true, say: t => said.push(t), language: () => "pl" });
    const g = { h, wisp, said, add, get all() { return all; }, run(ms) { for (let i = 0; i < ms; i += 16) wisp.tick(16, true); }, world(list = 0) { all = []; for (let i = 0; i < list; ++i) add(); wisp.enter(); g.run(600); } };
    return g;
}

test("the wisp lives for one session, and there is never more than one", () => {
    const g = manyWisps();
    g.world(4); assert.equal(g.all.length, 0, "the ones of the savegame are sent away"); assert.equal(g.wisp.state().on, false);
    g.run(5000); assert.equal(g.all.length, 0, "nobody has called it");
    g.wisp.call(true); assert.equal(g.all.length, 1); assert.deepEqual(g.said, ["Ognik przywołany"]);
    g.world(3); assert.equal(g.all.length, 0, "the ones of that world go"); g.run(2500); assert.equal(g.all.length, 1, "a new one comes");
    g.world(0); assert.equal(g.all.length, 0); g.run(2500); assert.equal(g.all.length, 1, "it goes along to another world");
    g.add(); g.run(600); assert.equal(g.all.length, 1);
    g.all[0].dead = true; g.run(5000); assert.deepEqual(g.all.map(w => w.dead), [false], "a dead one comes back");
    const id = g.all[0].id; g.h.x = 50000; g.run(1200); assert.deepEqual([g.all.length, g.all[0].id, Math.abs(g.all[0].x - g.h.x) < 300], [1, id, true], "it follows a teleport");
    g.wisp.call(false); g.run(9000); assert.equal(g.all.length, 0); g.world(2); assert.equal(g.all.length, 0);
});

test("the wisp is away while the hero is a creature, and needs the amulet", () => {
    const g = manyWisps(); g.world(); g.wisp.call(true);
    Object.assign(g.h, { guild: 25, instance: "WOLF" }); g.run(1200); assert.equal(g.all.length, 0); assert.equal(g.wisp.state().text, "Ognik: wróci po przemianie");
    Object.assign(g.h, { guild: 1, instance: "PC_HERO" }); g.run(1200); assert.equal(g.all.length, 1);
    g.wisp.call(false); Object.assign(g.h, { guild: 25, instance: "WOLF" }); g.wisp.call(true); assert.equal(g.said.at(-1), "Ognik przyjdzie po przemianie"); assert.equal(g.all.length, 0);
    Object.assign(g.h, { guild: 1, instance: "PC_HERO" }); g.run(1200); assert.equal(g.all.length, 1);
    const poor = manyWisps({ amulet: false }); poor.world(); poor.wisp.call(true); poor.run(9000); assert.equal(poor.all.length, 0);
    assert.equal(poor.wisp.state().needs, "Potrzebny amulet wędrującego ognika."); assert.equal(poor.wisp.isCalled(), false);
});

test("the editor of the buttons gets all of them, each in its place", () => {
    const h = createHotkeys({ setting: () => undefined, press() { }, call() { }, has: n => n !== "EQUIPBOLT", variable: () => 1, hero: () => null, around: () => [], focus: () => null, attack() { }, screen: {}, language: () => "pl", say() { }, hold() { } });
    assert.deepEqual(h.all().map(b => [b.slot, b.text]), [[0, "BIEG"], [3, "COMBO"]]);
});

test("the function that asks for the scripts of an item is in the scripts of a game that has them", () => {
    const sc = names => ({ find: n => names === null || names.includes(n) ? { count: 5 } : null });
    assert.ok(!callScript(sc(["C_NPC", "ITEM", "HERO", "NPC_GETINVITEM"])).includes("UNION_ITEM_FUNCTION"));
});

test("a function of a plugin that is called for nobody works again, one that fails for somebody is off", () => {
    const { createExternals } = require("../../mods/union/lib/externals.js");
    const at = new Map(), failed = [];
    let there = false;
    const union = { define: (a, how, fn) => at.set(a, fn), call() { if (!there) throw new Error("wrong read at 0x668"); if (there === "broken") throw new Error("wrong read"); at.get(5)(0, 9); return 0; } };
    const e = createExternals({ union, parser: { defineExternal: 1, takeInt: 2, takeFloat: 3, takeText: 4, takeInstance: 6, giveInt: 5, giveFloat: 7, giveInstance: 8, giveText: 9 }, owner: () => "P", textOf: () => "PUT", setText() { },
        objects: { hasHero: () => there !== false, paint: () => 1, later() { }, collectOf() { } }, symbols: { pull() { }, push() { }, restore() { } }, failed: (...a) => failed.push(a) });
    e.define(); at.get(1)(0, 1, 77, 2, 7, 0);
    const who = { instance: "A", valid: true };
    assert.equal(e.run("PUT", [null]), undefined);
    there = true; assert.equal(e.run("PUT", [who]), 9);
    there = "broken"; assert.equal(e.run("PUT", [who]), undefined);
    there = true; assert.equal(e.run("PUT", [who]), undefined);
    assert.equal(failed.length, 1);
});

test("the light of a thing on a bone: of the mod in an older app, of the game in a newer one", () => {
    const { createWorn: make } = require("../../mods/union/lib/worn.js");
    const run = setDecor => {
        const set = [], h = { valid: true, isPlayer: true, serial: 1, setDecor };
        const w = make({ hero: () => h, call: () => 0, scripts: { symbol: () => null }, itemData: () => null, savegame: { get: () => null, set() { } }, light: { set: (...a) => set.push(a), tick: () => set.push("tick"), enter: () => set.push("enter") } });
        w.decor("bip01 l hand", "torch"); w.decor("bip01 l hand", ""); w.enter();
        return set;
    };
    assert.deepEqual(run(function (slot, n) { return arguments[2] === true; }), [["BIP01 L HAND", "TORCH"], ["BIP01 L HAND", ""], "enter"]);
    assert.deepEqual(run((slot, n, effect) => effect), ["enter"]);
});
