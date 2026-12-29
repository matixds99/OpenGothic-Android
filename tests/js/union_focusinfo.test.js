// What a plugin shows with the one in the focus and with the bars of the hero (mods/union/lib/focusinfo.js), and the settings that change while
// the plugins run (zCOption::InsertChangeHandler, lib/options.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createFocusInfo, NPC_VAR } = require("../../mods/union/lib/focusinfo.js");
const { createOptions } = require("../../mods/union/lib/options.js");

function make(set, extra = {}) {
    const s = { hud: [], rules: [], vars: {}, asked: 0, set, hero: { weaponState: 0, talent: n => n === 6 ? 1 : 0 } };
    s.info = createFocusInfo({ game: { hud: { configure: o => s.hud.push(o) }, rules: { configure: o => s.rules.push(o) }, get player() { return s.hero; } },
        setting: (section, key) => key in s.set ? s.set[key] : null, npcVar: (who, i) => { ++s.asked; return s.vars[i] || 0; }, ...extra });
    s.show = (who, e = {}) => { const o = { kind: "npc", npc: who, ...e }; s.info.focus(o); return o; };
    return s;
}
const man = (attitude, more = {}) => ({ id: 1, name: "Bennet", dead: false, attitude: () => attitude, aiVar: () => 0, canPickpocket: () => true, ...more });

test("without a plugin that has asked for the settings nothing changes", () => {
    const s = make({});
    s.info.apply();
    assert.deepEqual([s.hud, s.rules], [[], []]);
    const e = s.show(man(0));
    assert.deepEqual([e.color, e.name, e.barPart], [undefined, undefined, undefined]);
});

test("the bar of a rare, a legendary and an epic enemy has its own frame, when the pictures are there", () => {
    const has = new Set(["BAR_EPIC.TGA", "BAR_HEALTH_EPIC.TGA", "BAR_RARE.TGA", "BAR_HEALTH_RARE.TGA", "BAR_LEGEND.TGA"]);
    const s = make({ bHealthAboveTarget: 1 }, { hasImage: n => has.has(n) });
    const bar = (rank, id, more) => { const e = s.show(man(0, { id, aiVar: n => n === 94 ? rank : 0, ...more })); return [e.barBack, e.barFill]; };
    assert.deepEqual(bar(30, 1), ["BAR_EPIC.TGA", "BAR_HEALTH_EPIC.TGA"]);
    assert.deepEqual(bar(10, 2), ["BAR_RARE.TGA", "BAR_HEALTH_RARE.TGA"]);
    assert.deepEqual(bar(20, 3), [undefined, undefined], "one of the two pictures is not there");
    assert.deepEqual(bar(0, 4), [undefined, undefined]);
    has.add("BAR_BACK_NEW.TGA").add("BAR_HEALTH_NEW.TGA");
    assert.deepEqual(bar(0, 5), ["BAR_BACK_NEW.TGA", "BAR_HEALTH_NEW.TGA"]);
    assert.deepEqual(bar(30, 6, { dead: true }), [undefined, undefined]);
    const other = make({}, { hasImage: () => true });
    assert.equal(other.show(man(0, { aiVar: () => 30 })).barBack, undefined, "no plugin has asked for it");
});

test("the name has the color of the attitude, a dead one has none", () => {
    const s = make({ bSetColorNames: 1 });
    assert.deepEqual([0, 1, 2, 3].map((a, id) => s.show(man(a, { id })).color), [0xAC1207, 0xDF7900, 0xF5F7E1, 0x34C804]);
    assert.equal(s.show(man(0, { id: 9, dead: true })).color, undefined);
    s.set.bSetColorNames = 0;
    s.info.apply();
    assert.equal(s.show(man(0)).color, undefined);
});

test("the sign of the thief: only with the skill, without a weapon, for a pocket that was not picked", () => {
    const s = make({ bToggleShowCanSteal: 1 }), name = (who = man(2)) => { s.info.apply(); return s.show(who).name; };
    assert.equal(name(), "$ Bennet");
    assert.equal(name(man(2, { aiVar: i => i === 6 ? 1 : 0 })), undefined);
    assert.equal(name(man(2, { canPickpocket: () => false })), undefined);
    s.hero.weaponState = 3;
    assert.equal(name(), undefined);
    s.hero = { weaponState: 0, talent: () => 0 };
    assert.equal(name(), undefined);
});

test("the rage of Beliar has its mark before or behind the name", () => {
    const s = make({ RX_BeliarRage_ShowVisualPos: 1 });
    assert.equal(s.show(man(2)).name, undefined);
    s.vars[0xD0] = 1;
    s.info.apply(); assert.equal(s.show(man(2)).name, "* Bennet");
    s.set.RX_BeliarRage_ShowVisualPos = 2;
    s.info.apply(); assert.equal(s.show(man(2)).name, "Bennet *");
    s.set.RX_BeliarRage_ShowVisualPos = 0;
    s.info.apply(); assert.equal(s.show(man(2)).name, undefined);
    assert.equal(NPC_VAR, "RX_GETNPCVAR");
});

test("the bar of the stagger, and the plugin is not asked in every frame", () => {
    const s = make({ bGlobalStaggerEnabled: 1, bShowStaggerVisual: 1 });
    s.vars[0x98] = 250;
    for (let i = 0; i < 10; ++i) { assert.equal(s.show(man(0)).barPart, 0.25); s.info.tick(16); }
    assert.equal(s.asked, 1);
    s.vars[0x98] = 5000;
    s.info.tick(200);
    assert.equal(s.show(man(0)).barPart, 1);
    s.set.bShowStaggerVisual = 0;
    s.info.apply();
    assert.equal(s.show(man(0)).barPart, undefined);
});

test("the bars: hidden, over the name, with numbers; the same is not given twice", () => {
    const s = make({ bHideStatusBars: 0, bHealthAboveTarget: 1, bShowEnemyHealth: 1, bHideBarsText: 0, bHideBarsTextValues: 0 });
    s.info.apply(); s.info.apply();
    assert.deepEqual(s.hud, [{ hideBars: false, focusBar: true, focusValues: 3, barValues: 1, barNames: ["Zdrowie", "Mana", "Powietrze"] }]);
    Object.assign(s.set, { bHideStatusBars: 1, bHealthAboveTarget: 0, bShowEnemyHealth: 0, bHideBarsText: 1, bHideBarsTextValues: 1 });
    s.info.apply();
    assert.deepEqual(s.hud[1], { hideBars: true, focusBar: false, focusValues: 0, barValues: 0, barNames: ["", "", ""] });
    // ItemsAndStatusbar has its own settings for the names and the numbers
    const t = make({ bHideStatusBars: 1, bHealthAboveTarget: 1, bSetColorNames: 1 }, { drawn: () => true });
    t.info.apply();
    assert.deepEqual([t.hud, t.show(man(0)).color], [[{ hideBars: true }], undefined]);
    // its numbers have no names: the ones of the plugin are there too
    const u = make({ bHideBarsTextValues: 0, bHideBarsText: 0 }, { drawn: () => true });
    u.info.apply();
    assert.deepEqual(u.hud, [{ barNames: ["Zdrowie", "Mana", "Powietrze"] }]);
});

test("the turn to the one in the focus: a bit for every kind of weapon", () => {
    const s = make({ bStrafeNFocusMelee: 0, bStrafeNFocusBow: 0, bStrafeNFocusMag: 0 });
    s.info.apply();
    assert.deepEqual(s.rules, []);
    Object.assign(s.set, { bStrafeNFocusMelee: 1, bStrafeNFocusMag: 1 }); s.info.apply();
    Object.assign(s.set, { bStrafeNFocusMelee: 0, bStrafeNFocusMag: 0 }); s.info.apply();
    assert.deepEqual(s.rules, [{ turnFree: 5 }, { turnFree: 0 }]);
});

// --- the settings
function options(touch = false) {
    const file = new Map(), tab = {}, seen = {}, defined = {};
    const union = { alloc: () => 1, define: (a, o, f) => { defined[a] = f; }, str: p => p, setting: (s, k) => file.has(`${s}.${k}`) ? file.get(`${s}.${k}`) : null,
        keepSettings: l => { for (const [s, k, v] of l) file.set(`${s}.${k}`, v); } };
    const f = b => ({ bool: b, int: b + 1, dword: b + 2, float: b + 3, text: b + 4 });
    const o = createOptions({ union, touch, option: { read: f(100), readNamed: f(110), write: f(120), writeNamed: f(130), exists: [], getDir: 140, rootDir: 9 }, text: a => a, makeText() { },
        store: { has: id => id in tab, get: id => tab[id], set: (id, v) => { tab[id] = v; }, seen: (id, v) => { seen[id] = v; } } });
    o.define();
    const read = (s, k, normal) => defined[101](0, s, k, normal), write = (s, k, v) => defined[121](0, s, k, v, 0);
    const told = () => { const l = []; o.tell((...a) => l.push(a.join(" "))); return l; };
    return { o, file, tab, seen, read, write, told };
}

test("the function of a setting is called when the player has changed it, in the tab or in a menu of the game", () => {
    const { o, file, tab, read, write, told } = options();
    o.watch("AST", "bOptionLP", 7); o.watch("AST", "bG1ComboEnable", 8); o.watch("AST", "nobody", 0);
    read("AST", "bOptionLP", 10); read("AST", "bOther", 1);
    assert.deepEqual(told(), [], "what the plugin takes without a setting is no change");
    o.flush(); o.mark();
    assert.equal(o.turned(), false);
    o.mark(); file.set("AST.bOptionLP", "5");
    assert.equal(o.turned(), true);
    assert.deepEqual([told(), told()], [["7 AST bOptionLP 5"], []]);
    // the tab Union
    tab["AST.bG1ComboEnable"] = 1; o.changed("AST.bG1ComboEnable");
    assert.deepEqual(told(), ["8 AST bG1ComboEnable 1"]);
    // the plugin itself writes while the menu is open
    o.mark(); write("AST", "bOptionLP", 3);
    assert.equal(o.turned(), false);
    // one that has no function: only the plugin reads all of them again
    o.flush(); o.mark(); file.set("AST.bOther", "0");
    assert.equal(o.turned(), true);
    assert.deepEqual(told(), []);
    // another game has begun: its scripts read the settings themselves
    o.mark(); file.set("AST.bOptionLP", "1"); o.turned(); o.settle();
    assert.deepEqual(told(), []);
});

test("what a setting is now, null when nobody has asked for it", () => {
    const { o, file, read } = options();
    assert.equal(o.current("AST", "bSetColorNames"), null);
    read("AST", "bSetColorNames", 1);
    assert.deepEqual([o.current("AST", "bSetColorNames"), o.asked("ast", "bSetColorNames")], [1, true]);
    o.flush(); file.set("AST.bSetColorNames", "0");
    assert.equal(o.current("AST", "bSetColorNames"), 0);
});

test("on a touch screen the hero turns to the enemy until the player wants it otherwise", () => {
    const { o, file, tab, seen, read } = options(true);
    file.set("AST.bStrafeNFocusMelee", "1");
    assert.equal(read("AST", "bStrafeNFocusMelee", 1), 0);
    assert.equal(seen["AST.bStrafeNFocusMelee"], 0);
    o.flush();
    assert.equal(file.get("AST.bStrafeNFocusMelee"), "0", "the page of the settings shows what is true");
    tab["AST.bStrafeNFocusMelee"] = 1;
    assert.equal(read("AST", "bStrafeNFocusMelee", 1), 1);
});
