// The hero aims and walks with the bow (mods/union/lib/aimwalk.js), the acrobatic roll (lib/sidesteps.js), the signs of the items
// (lib/itemsigns.js), and the hooks that are made there (`made` of lib/hooks.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createAimWalk } = require("../../mods/union/lib/aimwalk.js");
const { createSideSteps } = require("../../mods/union/lib/sidesteps.js");
const { createItemSigns, kindOf } = require("../../mods/union/lib/itemsigns.js");
const { createHooks, CALLS } = require("../../mods/union/lib/hooks.js");
const SITES = require("../../mods/union/lib/sites.js"), TABLES = require("../../mods/union/lib/tables.js");

function archer(weaponState = 4) {
    const c = { weaponState, plays: [], did: [], knows: () => true, overlays: [], scale: 1, animation: () => c.plays.map(n => [n, 0, 0, 0]),
        play(n) { if (!c.knows(n)) return false; c.did.push(n); if (/_MOVE[LRFB]/.test(n)) c.plays = [...c.plays.filter(p => !/_MOVE/.test(p)), n]; else c.plays = c.plays.filter(p => !/_MOVE/.test(p)); return true; },
        stopAnimation(n) { if (c.plays.includes(n)) c.did.push(`stop ${n}`); c.plays = c.plays.filter(p => p !== n); }, setMoveScale(k) { c.scale = k; } };
    return c;
}

test("the legs go the held way over the aim, and stand when the controls are free", () => {
    const c = archer(), w = createAimWalk({ hero: () => c }), go = (way, shoots = 0) => { let shots = 0; const r = w.place(c, [way, shoots], () => { ++shots; return 1; }); w.tick(); return `${r}/${shots}`; };
    assert.equal(go("F"), "0/0");                                   // the string is not drawn yet
    assert.deepEqual(c.did, []);
    c.plays = ["S_BOWAIM"];
    go("F"); go("F"); go("LF");
    assert.deepEqual(c.did, ["S_BOW_AIM_MOVEF", "S_BOW_AIM_MOVELF"]);
    assert.equal(go("LF", 1), "1/1");
    c.plays = ["S_BOW_AIM_MOVELF", "T_BOWRELOAD"];                  // he takes the next arrow
    assert.equal(go("LF", 1), "0/0");
    go("");
    assert.equal(c.did.at(-1), "T_BOW_AIM_MOVE_2_AIM_STAND");
    assert.equal(go("", 1), "1/1");
});

test("he stops aiming while he walks, a weapon without the animations shoots as always", () => {
    const c = archer(5), w = createAimWalk({ hero: () => c });
    c.plays = ["S_CBOWAIM"];
    w.place(c, ["B", 0], () => 1); w.tick(); w.tick();
    assert.deepEqual(c.did, ["S_CBOW_AIM_MOVEB", "T_CBOW_AIM_MOVE_2_AIM_STAND"]);
    c.did = []; w.place(c, ["B", 0], () => 1); c.weaponState = 0; w.tick(); w.tick();
    assert.deepEqual(c.did, ["S_CBOW_AIM_MOVEB", "stop S_CBOW_AIM_MOVEB"]);
    let now = 0, asked = 0;
    const d = archer(), v = createAimWalk({ hero: () => d, clock: () => now });
    d.knows = () => { ++asked; return false; }; d.plays = ["S_BOWAIM"];
    assert.equal(v.place(d, ["F", 1], () => 7), 7);
    v.place(d, ["F", 1], () => 7);
    assert.equal(asked, 1);                                         // the name is not looked for in every frame
    now = 3000; v.place(d, ["F", 1], () => 7);
    assert.equal(asked, 2);
});

test("the plugin counts the shots and the string: the game shoots first, and the string that he lets go is told once", () => {
    const c = archer(), seen = [], tints = [], ammo = n => n === 0 ? undefined : { instance: "ITRW_ARROW", count: n }, log = [];
    c.plays = ["S_BOWAIM"]; c.ammo = ammo(2);
    const w = createAimWalk({ hero: () => c, tint: v => tints.push(v), log: t => log.push(t) });
    w.hooked(true, o => { seen.push([o.held, o.left, o.ani]); return o.left ? 0xFF00FF00 : null; });
    const frame = (shoots, left) => { w.place(c, ["", shoots], () => { c.ammo = ammo(left); return 1; }); w.tick(); };
    frame(0, 2);
    assert.deepEqual([seen.at(-1), tints.at(-1)], [[[5, 25], false, "S_BOWAIM"], 0xFFFFFFFF]);
    frame(1, 2); assert.equal(seen.at(-1)[1], false, "the game has not shot: no arrow is gone");
    frame(1, 1); assert.deepEqual([seen.at(-1), tints.at(-1)], [[[5, 25], true, "S_BOWAIM"], 0xFF00FF00]);
    c.plays = []; frame(0, 1); assert.equal(seen.at(-1)[2], null);
    c.plays = ["S_BOWAIM"]; frame(1, 0); assert.equal(seen.at(-1)[1], true, "the last arrow");
    const n = seen.length; w.tick(); w.tick();
    assert.deepEqual([seen.length, seen.at(-1), tints.at(-1)], [n + 1, [[], false, "S_BOWAIM"], 0xFFFFFFFF]);
    assert.equal(log.length, 1);
    frame(0, 0); w.enter(); const m = seen.length; w.tick();
    assert.equal(seen.length, m, "another world: nothing to let go");
});

test("the free aim is the one of the plugin: its setting, its picture and its size", () => {
    const given = [], set = { AutoAIM: 0, aimLastTextureId: 2, aimLastTextureSize: 10 };
    const w = createAimWalk({ hero: () => null, rules: { configure: o => given.push(o) }, setting: (s, k) => set[k], exists: n => n === "RETICLEDOT.TGA" });
    w.apply();
    assert.equal(given.length, 0);                                  // no plugin aims itself: nothing is changed
    w.hooked(true); w.apply();
    assert.equal(given.length, 1);
    assert.equal(given[0].freeAim, true); assert.equal(given[0].aimImage, "RETICLEDOT.TGA"); assert.ok(Math.abs(given[0].aimSize - 128 / 54) < 1e-9);
    set.AutoAIM = 1; w.apply();
    assert.equal(given[1].freeAim, false);
    set.AutoAIM = 0; set.aimLastTextureId = 1; w.apply();
    assert.equal(given[2].aimImage, "");
    w.hooked(false);
    assert.equal(given[3].freeAim, false);
});

test("the spells have their own setting of the free aim, the bow keeps its one", () => {
    const given = [], lines = [], c = { weaponState: 4 }, set = { AutoAIM: 0, bToggleNontargetMagic: 0 };
    const w = createAimWalk({ hero: () => c, rules: { configure: o => given.push(o.freeAim) }, setting: (s, k, n = 0) => set[k] === undefined ? n : set[k], log: t => lines.push(t) });
    const hold = state => { c.weaponState = state; w.tick(); w.tick(); return given.at(-1); };
    w.hooked(true);
    assert.deepEqual([hold(4), hold(6), hold(4), hold(6), hold(0)], [true, false, true, false, true]);
    assert.equal(given.length, 5, "only when it changes");
    assert.deepEqual(lines, ["the hero aims with the camera", "the hero aims his spells at the one in his focus"]);
    c.weaponState = 6; w.tick(); set.bToggleNontargetMagic = 1; w.apply();
    assert.equal(given.at(-1), true, "changed with the rune in the hand");
    delete set.bToggleNontargetMagic; set.AutoAIM = 1;
    assert.deepEqual([hold(4), hold(6)], [false, true], "not set: the plugin has it on");
});

test("one press of a side step is one roll of an acrobat, and it is shorter", () => {
    const c = archer(0), s = createSideSteps({ hero: () => c }), hold = (side = 1) => { const r = s.place(c, [side], () => 1); s.tick(); return r; };
    c.plays = ["S_RUN"]; assert.deepEqual([hold(), hold()], [1, 1]); s.tick(); s.tick();
    assert.equal(c.scale, 1);                                       // not an acrobat: as always
    c.overlays = ["Humans_Acrobatic.mds"];
    assert.equal(hold(), 1); assert.ok(Math.abs(c.scale - 275 / 394) < 1e-9);
    c.plays = ["T_1HRUNSTRAFER"]; for (let i = 0; i < 9; ++i) assert.equal(hold(), 1);
    assert.notEqual(c.scale, 1);
    c.plays = ["S_RUN"]; assert.equal(hold(), 0); assert.equal(hold(), 0);
    assert.equal(c.scale, 1);
    s.tick(); s.tick();
    assert.equal(hold(), 1);                                        // the next press
    s.enter(); assert.equal(c.scale, 1);
});

test("the kinds of the weapons, with the bits of the plugin", () => {
    const k = (category, flags, more = {}) => kindOf({ category, flags, ...more });
    assert.deepEqual([k(2, 1 << 14), k(2, 1 << 15), k(2, 1 << 15, { damageType: 2 }), k(2, 1 << 16), k(2, 1 << 17), k(2, 1 << 17, { damageType: 2 }), k(2, 1 << 17, { condition: 3 }), k(2, 1 << 18)],
        ["INV_SWORD", "INV_AXE", "INV_MACE", "INV_2H_SWORD", "INV_2H_AXE", "INV_2H_HAMMER", "INV_2H_STAFF", "INV_SHIELD"]);
    assert.deepEqual([k(2, 1 << 14, { hp: 2 }), k(2, 1 << 14, { hp: 1 << 16 }), k(2, 1 << 17, { hp: 1 << 17 }), k(4, 1 << 19), k(4, 1 << 20), k(8, 0), k(64, 0), k(2, 0)],
        ["INV_RAPIER", "INV_UNDEADWEAPON", "INV_2H_HELLEBARDE", "INV_BOW", "INV_CROSSBOW", "INV_AMMO", "", ""]);
});

function bags({ settings = {}, others = {}, pictures = () => true } = {}) {
    const kept = new Map(), out = { configured: 0, refreshed: 0, icons: [], bag: ["ITFO_APPLE"], kept };
    out.game = { hud: { configure() { ++out.configured; }, refreshLabels() { ++out.refreshed; } }, inventory: { icons: l => out.icons.push(l) }, screen: { hasImage: pictures },
        savegame: { get: (k, n) => kept.has(k) ? kept.get(k) : n, set: (k, v) => kept.set(k, v) }, focus: { items: () => out.bag.map(instance => ({ instance, count: 1 })) }, player: { valid: true } };
    out.signs = createItemSigns({ game: out.game, setting: (s, k, n) => settings[k] === undefined ? n : settings[k], others: () => others });
    out.label = e => { out.signs.label(e); return e.image; };
    return out;
}

test("the signs in the slots: a letter that is not read, a weapon of a quest, the kinds only when the player wants them", () => {
    const b = bags(), letter = () => ({ category: 64, flags: 0, useFunction: "use_letter_s1" });
    assert.equal(b.label(letter()), undefined);                     // no plugin draws them
    b.signs.hooked(true);
    assert.equal(b.configured, 1);
    assert.equal(b.label(letter()), "DOC_NEW.TGA");
    b.signs.used("USE_LETTER_S1");
    assert.equal(b.label(letter()), undefined);
    assert.equal(b.label({ category: 2, flags: 1 << 14, hp: 1 << 19 }), "INV_QUESTWEAPON.TGA");
    assert.equal(b.label({ category: 2, flags: 1 << 14 }), undefined);
    assert.equal(bags({ settings: { bToggleInventoryLabels: 1 } }).label({ category: 2, flags: 1 << 14 }), undefined);
    const on = bags({ settings: { bToggleInventoryLabels: 1 } }); on.signs.hooked(true);
    assert.equal(on.label({ category: 2, flags: 1 << 14 }), "INV_SWORD.TGA");
    assert.equal(on.label({ image: "OTHER.TGA", category: 2, flags: 1 << 14 }), "OTHER.TGA");
    const none = bags({ pictures: () => false, others: { labels: true } }); none.signs.hooked(true);
    assert.equal(none.configured, 0); assert.equal(none.label(letter()), undefined);
});

test("a frame behind the things that are new, until the hero looks at them", () => {
    const b = bags(), last = () => b.icons.at(-1).flatMap(i => i.instances);
    b.signs.hooked(true); b.signs.enter(); b.signs.tick();
    assert.deepEqual(last(), []);                                   // what he has at the begin is not new
    b.signs.changed({ items: [{ instance: "ITMW_NEW", count: 1 }, { instance: "ITMI_GOLD", count: 5, gold: true }, { instance: "ITFO_APPLE", count: 2 }] });
    assert.deepEqual(last(), ["ITMW_NEW"]);
    b.signs.enter(); b.bag = ["ITFO_APPLE", "ITMW_NEW"]; b.signs.tick();
    assert.deepEqual(last(), ["ITMW_NEW"]);                         // a savegame keeps it
    b.signs.selected({ instance: "ITMW_NEW" });
    assert.deepEqual(last(), []);
    const other = bags({ others: { frames: true } }); other.signs.hooked(true); other.signs.tick(); other.signs.changed({ items: [{ instance: "ITMW_NEW", count: 1 }] });
    assert.deepEqual(other.icons, []);
});

for (const gothic of ["G1", "G2"]) test(`the hooks that are made here, and the ones that ask the code of the plugin (${gothic})`, () => {
    const S = SITES[gothic], on = new Set(["oCAIHuman::BowMode", "zCRigidBody::SetVelocity", "oCItem::RenderItem", "oCNpc::FocusCheck"]), places = new Map(), told = [], answers = new Map(), asked = [];
    const name = a => Object.keys(S.functions).find(n => S.functions[n][0] === a);
    const union = { version: 6, isPatched: a => on.has(name(a)), alloc: () => 0x9000, free() { }, u32: () => 0, f32: () => 0, u16: () => 0, i32: () => 0, str: () => "", ints: () => [], define: () => { }, call(a, ptr, ...rest) { asked.push([name(a), ptr, ...rest]); return 0; } };
    const paint = c => 0x1000 + c.id, objects = { npcObject: paint, paint, repaint() { }, collectOf() { }, collectAll() { }, inFrame: () => [], character: () => undefined, hasHero: () => true, player: () => null };
    const symbols = { instead: (i, r, f) => f() }, made = { aim: { hooked: v => told.push(`aim ${v}`), place: (self, args) => `aim ${args}` }, signs: { hooked: v => told.push(`signs ${v}`) } };
    const hooks = createHooks({ made, union, engine: { view: {}, npc: {} }, sites: S, gothic, objects, symbols, tables: TABLES[gothic], makeText() { }, answers, guarded: (n, x, f) => f(), log() { }, watch: () => { }, wrap: (n, f) => { places.set(n, f); return true; } });
    hooks.define(); hooks.refresh();
    assert.deepEqual(told, ["aim true", "signs true"]);
    const hero = { id: 1, isPlayer: true, valid: true, x: 0, y: 0, z: 0 }, other = { id: 2, valid: true, x: 0, y: 0, z: 0 };
    assert.equal(places.get("oCAIHuman::BowMode")(hero, ["F", 0], () => 1), "aim F,0");
    assert.equal(places.has("oCAIHuman::PC_Strafe"), false);        // nobody makes it: the hook is not there
    assert.equal(places.get("oCNpc::FocusCheck")(hero, [other], () => 1), 0);
    assert.deepEqual(asked.at(-1).slice(0, 7), ["oCNpc::FocusCheck", 0x1001, 0x1002, 130, 0, 0, 0]);
    hooks.stop();
    assert.deepEqual(told.slice(2), ["aim false", "signs false"]);
    assert.equal(CALLS.filter(c => c.made !== undefined).length, 3);
});

for (const gothic of ["G1", "G2"]) test(`the own numbers of the hook of the aim (${gothic})`, () => {
    const S = SITES[gothic], SITE = "oCAIHuman::BowMode", order = [], places = new Map();
    let run = null, fails = false, inside = () => { };
    const union = { version: 6, isPatched: a => a === S.functions[SITE][0], alloc: () => 0x9000, free() { }, u32: () => 0, f32: () => 0, u16: () => 0, i32: () => 0, str: () => "", ints: () => [], define() { },
        call(a, ptr, ...rest) { order.push(["plugin", ptr, rest[0]]); inside(); if (fails) throw new Error("no"); return 0; } };
    const paint = c => 0x1000 + c.id, objects = { npcObject: paint, paint, repaint() { }, collectOf: p => order.push(["collect", p]), collectAll() { }, inFrame: () => [], character: () => undefined, hasHero: () => true, player: () => null,
        humanOf: p => p + 0x100, byGame(ani, fn) { order.push(["by game", ani]); return fn(); } };
    const made = { aim: { hooked: (v, r) => { run = r; }, place: () => 1 } };
    const hooks = createHooks({ made, union, engine: { view: {}, npc: {} }, sites: S, gothic, objects, symbols: { instead: (i, r, f) => f() }, tables: TABLES[gothic], makeText() { }, answers: new Map(), views: { colorOf(fn) { fn(); return 7; } },
        withActions: (a, l, fn) => { order.push(["holds", a, l]); return fn(); }, guarded: (n, x, f) => { try { return f(); } catch { return x; } }, log() { }, watch: () => { }, wrap: (n, f) => { places.set(n, f); return true; } });
    hooks.define(); hooks.refresh();
    const hero = { id: 1, isPlayer: true, valid: true, x: 0, y: 0, z: 0 }, ask = { self: hero, held: [5, 25], left: true, ani: "S_BOWAIM" };
    inside = () => assert.equal(run(ask), null, "not in itself");
    assert.equal(run(ask), 7);
    assert.deepEqual(order, [["by game", "S_BOWAIM"], ["holds", [5, 25], true], ["plugin", 0x1101, 0], ["collect", 0x1001]]);
    inside = () => { }; fails = true; assert.equal(run(ask), null); fails = false;
    assert.equal(run(ask), 7, "it runs again after a fault");
    hooks.stop();
    assert.equal(run, null);
});
