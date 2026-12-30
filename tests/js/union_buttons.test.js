// The buttons on the screen for the keys of the plugins (mods/union/lib/hotkeys.js), the names of the keys (keynames.js) and a key that a
// button presses (pointer.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createHotkeys } = require("../../mods/union/lib/hotkeys.js");
const { defineKeyNames, combinationOf } = require("../../mods/union/lib/keynames.js");
const { createPointer } = require("../../mods/union/lib/pointer.js");
const { callScript } = require("../../mods/union/lib/scriptcalls.js");
const { Script, createCompiler, T, F } = require("../../mods/union/lib/compiler.js");
const { machine } = require("./daedalus_machine.js");
const tables = require("../../mods/union/lib/tables.js");

test("the names of the keys: the ones of the original and the ones that a plugin has added to its table", () => {
    assert.deepEqual(combinationOf("LSHIFT + G"), [0x2A, 0x22]);
    assert.deepEqual(combinationOf("lctrl + lalt + num plus"), [0x1D, 0x38, 0x4E]);
    assert.deepEqual(combinationOf("GRAVE ACCENT"), [0x29]);
    for (const none of ["", null, undefined, "DISABLED", "LSHIFT + WHAT", "WHAT + G"]) assert.equal(combinationOf(none), null);

    const bytes = new Map([[0x100, 0x51], [0x101, 0xA1]]), words = new Map([[0x102, 0x508], [0x500, 0x700], [0x508, 1], [0x700 + 20, 0x4E]]), texts = new Map([[0x700, "NUM PLUS"], [1, "lshift"], [2, "Num Plus"], [3, "7"], [4, "F11"]]), fn = {};
    defineKeyNames({ union: { u8: a => bytes.get(a) || 0, u16: a => words.get(a) || 0, u32: a => words.get(a) || 0 }, answer: (n, part, f) => { fn[n] = f; return [0x100]; }, text: p => texts.get(p) || "", makeText: (p, t) => texts.set(p, t) });
    assert.equal(fn["zCInput::GetControlValueByName"](1), 0, "the plugins know the modifiers themselves");
    assert.equal(fn["zCInput::GetControlValueByName"](2), 0x4E);
    assert.equal(fn["zCInput::GetControlValueByName"](3), 0x08);
    assert.equal(fn["zCInput::GetControlValueByName"](4), 0x57);
    for (const [key, name] of [[0x4E, "NUM PLUS"], [0x22, "G"], [0x4F, "NUM 1"], [0x0B, "0"], [0xEE, ""]]) { fn["zCInput::GetNameByControlValue"](9, key); assert.equal(texts.get(9), name); }
    // on a phone the buttons of the game are keys too: for the plugins their names are keys that no keyboard has
    defineKeyNames({ union: { u8: () => 0, u16: () => 0, u32: () => 0 }, answer: (n, part, f) => { fn[n] = f; return [0x100]; }, text: p => p, makeText() { }, touch: true });
    assert.deepEqual(["C", "Z", "1", "G", "E", "R", "GRAVE ACCENT"].map(fn["zCInput::GetControlValueByName"]), [0x5C, 0x62, 0x63, 0x22, 0x12, 0x13, 0x29]);
    assert.deepEqual([combinationOf("LSHIFT + C", true), combinationOf("C"), combinationOf("G", true)], [[0x2A, 0x5C], [0x2E], [0x22]]);
    for (const game of ["G2", "G1"]) for (const name of Object.keys(fn)) assert.equal(tables[game].functions[name].length, 1, `${game} ${name}`);
});

test("a key that a button presses is down until the next frame of the plugins is over, or a plugin has used it", () => {
    const bytes = new Map(), state = (k, v) => v === undefined ? bytes.get(k) || 0 : void bytes.set(k, v);
    const p = createPointer({ union: {}, display: { size: () => ({}) }, views: { hasCursor: () => false, hasWindow: () => false }, state });
    const seen = [];
    assert.equal(p.press([0x2A, 0x22], k => seen.push(k)), false, "nobody has asked in the event");
    assert.deepEqual(seen, [0x22]);
    assert.ok(p.isDown(0x2A) && p.isDown(0x22) && p.isToggled(0x22) && !p.isDown(0x36));
    p.next();
    assert.ok(!p.isDown(0x2A) && !p.isDown(0x22) && !p.isToggled(0x22));
    // a script that asks in the event and uses the key: the frame after it does not see it, the next press does
    for (let i = 0; i < 2; ++i) {
        assert.equal(p.press([0x29], k => { assert.ok(p.isDown(k)); bytes.set(k, 0); }), true);
        assert.ok(!p.isDown(0x29) && !p.isToggled(0x29));
        p.next();
    }
    // the hero walks (Shift) and holds the action (Control)
    globalThis.input = { isDown: n => n === "Shift" || n === "Control" };
    try {
        const w = createPointer({ union: {}, display: { size: () => ({}) }, views: { hasCursor: () => false, hasWindow: () => false }, state });
        assert.ok(w.isDown(0x2A) && w.isDown(0x1D));
        w.press([0x2A, 0x22], () => assert.ok(w.isDown(0x2A) && w.isDown(0x22) && !w.isDown(0x1D)));
        w.next();
        w.press([0x29], () => assert.ok(!w.isDown(0x2A) && w.isDown(0x29)));
        w.next();
        assert.ok(w.isDown(0x2A) && w.isDown(0x1D));
    } finally { delete globalThis.input; }
    // the same without the bytes of the original
    const q = createPointer({ union: {}, display: { size: () => ({}) }, views: { hasCursor: () => false, hasWindow: () => false } });
    assert.equal(q.press([0x29], () => q.isDown(0x29)), true);
    q.next();
    assert.ok(!q.isDown(0x29));
});

const createHotkeysWith = (g, hold) => createHotkeys({ ...g.options, hold });
/// a mod with a sprint, summoned creatures and kinds of arrows
function game(extra = {}) {
    const log = [], said = [], calls = [], pressed = [], vars = { SPRINT_ACTIVE: 0, RX_SUMMON_ID: 13771, RX_SUMMONMODE: 0, USE_ARROWTYPE: 0, USE_BOLTTYPE: 0, GIL_SEPERATOR_HUM: 16,
        ARROWTYPE_COMMONARROW: 0, ARROWTYPE_FIREARROW: 1, ARROWTYPE_MAGICARROW: 2, BOLTTYPE_COMMONBOLT: 0, BOLTTYPE_MAGICBOLT: 1 };
    const bag = { ITRW_ARROW: 5, ITRW_ADDON_MAGICARROW: 7 };
    const hero = { id: 0, valid: true, dead: false, x: 0, y: 10, z: 0, isPlayer: true, rangedItem: "", ammo: null, itemCount: i => bag[i] || 0 };
    const creature = (id, more) => ({ id, x: 3000, y: 0, z: 0, instance: "SUMMONED_WOLF", dead: false, target: null, aiVar: i => i === 91 ? 13771 : 0, setPosition(x, y, z) { Object.assign(this, { x, y, z }); }, remove() { this.gone = true; }, ...more });
    const g = {
        log, said, calls, pressed, vars, bag, hero, creature, others: [], target: null, asked: true, off: new Set(), keys: {}, functions: new Set(["B_HOTKEY_SPRINT", "EQUIPARROW", "EQUIPBOLT", "RX_QUICKPANEL_SUMMONMODE"]),
        by: { B_HOTKEY_SPRINT: () => { vars.SPRINT_ACTIVE ^= 1; }, EQUIPARROW: t => { vars.USE_ARROWTYPE = t; }, EQUIPBOLT: t => { vars.USE_BOLTTYPE = t; }, RX_QUICKPANEL_SUMMONMODE: () => { vars.RX_SUMMONMODE ^= 1; } }, onPress: () => { }, ...extra
    };
    g.options = {
        setting: k => g.keys[k], press: keys => { pressed.push(keys); g.onPress(keys); return g.asked; }, call: (n, ...a) => { calls.push([n, ...a]); g.by[n](...a); }, has: n => g.functions.has(n),
        variable: n => n in vars ? vars[n] : null, hero: () => g.hero, around: () => g.others.filter(c => !c.gone), focus: () => g.target, attack: (c, t) => { c.target = t; calls.push(["attack", c.id, t.id]); },
        screen: { textSize: t => ({ width: t.length * 100, height: 230 }), hasImage: () => true }, language: () => "pl", say: t => said.push(t), wanted: n => !g.off.has(n), log: t => log.push(t)
    };
    g.h = createHotkeys(g.options);
    g.tick = (ms = 400) => g.h.tick(ms, true);
    g.ids = () => { g.tick(); return g.h.buttons().map(b => b.id); };
    g.tap = text => {
        const at = g.tick().find(p => p.text === text);
        assert.ok(at, `${text} is in the list`);
        g.h.touch({ x: at.x + 10, y: at.y + 10, phase: "down" }); g.h.touch({ x: at.x + 10, y: at.y + 10, phase: "up" });
    };
    return g;
}

test("the buttons are there only for what the scripts have and the hero can use now", () => {
    const g = game();
    assert.deepEqual(g.ids(), ["sprint"]);
    g.hero.rangedItem = "ITRW_BOW"; g.hero.ammo = { instance: "ITRW_ARROW", count: 5, crossbow: false }; g.others = [g.creature(7)];
    assert.deepEqual(g.ids(), ["sprint", "ammo", "summons"]);
    assert.deepEqual(g.h.buttons().map(b => [b.slot, b.text, b.on]), [[0, "BIEG", false], [1, "STRZAŁY", false], [2, "STWORY", false]]);
    g.hero.ammo.crossbow = true;
    g.tick();
    assert.equal(g.h.buttons()[1].text, "BEŁTY");
    g.off.add("summons"); g.off.add("sprint");
    assert.deepEqual(g.ids(), ["ammo"]);
    g.off.clear();
    g.hero.rangedItem = "ITRW_SHADOWBOW"; g.others = [g.creature(8, { instance: "PET_JINA" }), g.creature(9, { dead: true }), g.creature(10, { aiVar: () => 0 })];
    assert.deepEqual(g.ids(), ["sprint"], "a bow with its own arrows, a pet, a dead one, a stranger");
    g.hero.dead = true;
    assert.deepEqual(g.ids(), []);
    g.hero.dead = false;
    assert.deepEqual(g.h.tick(400, false), []);
    assert.deepEqual(g.h.buttons(), [], "a window, a menu");
    // the game itself, without a mod
    const plain = game({ functions: new Set() });
    for (const k of Object.keys(plain.vars)) delete plain.vars[k];
    plain.hero.rangedItem = "ITRW_BOW"; plain.hero.ammo = { instance: "ITRW_ARROW", count: 5, crossbow: false }; plain.others = [plain.creature(7)];
    assert.deepEqual(plain.ids(), []);
});

test("the sprint: the key of the plugin, the function of the scripts only when nobody has asked for the key", () => {
    const g = game({ onPress: () => { g.vars.SPRINT_ACTIVE = 1; } });
    g.h.press("sprint");
    assert.deepEqual([g.pressed, g.calls], [[[0x29]], []]);
    g.tick();
    assert.equal(g.h.buttons()[0].on, true);
    g.keys.KEY_SPRINT = "LSHIFT + X"; g.asked = false; g.onPress = () => { };
    g.h.press("sprint");
    assert.deepEqual(g.pressed[1], [0x2A, 0x2D]);
    assert.deepEqual(g.calls, [["B_HOTKEY_SPRINT"]]);
    g.keys.KEY_SPRINT = "DISABLED";
    assert.deepEqual(g.ids(), []);
});

test("the kinds of arrows: the list, the choice, what the hero does not have", () => {
    const g = game();
    g.hero.rangedItem = "ITRW_BOW"; g.hero.ammo = { instance: "ITRW_ARROW", count: 5, crossbow: false };
    g.tick();
    g.h.press("ammo");
    assert.ok(g.h.isOpen());
    const texts = g.tick().filter(p => p.text !== undefined).map(p => p.text);
    assert.deepEqual(texts, ["Zwykłe", "5", "Ogniste", "0", "Magiczne", "7", "ZAMKNIJ"], "the kinds that the scripts have");
    g.tap("Magiczne");
    assert.deepEqual(g.calls, [["EQUIPARROW", 2, 0, 1]]);
    assert.ok(!g.h.isOpen());
    g.h.press("ammo"); g.tap("Magiczne");
    g.h.press("ammo"); g.tap("Ogniste");
    assert.equal(g.calls.length, 1);
    assert.deepEqual(g.said, ["Już używasz: Magiczne", "Nie masz takiej amunicji: Ogniste"]);
    // beside the list, the button again, the finger that has opened it, a finger that slides away
    g.h.press("ammo"); g.tick(); g.h.touch({ x: 10, y: 10, phase: "up" }); assert.ok(g.h.isOpen());
    const row = g.tick().find(p => p.text === "Zwykłe");
    g.h.touch({ x: row.x, y: row.y, phase: "down" }); g.h.touch({ x: row.x, y: row.y + 900, phase: "move" }); g.h.touch({ x: row.x, y: row.y, phase: "up" });
    assert.ok(g.h.isOpen() && g.calls.length === 1);
    g.h.touch({ x: 10, y: 10, phase: "down" }); g.h.touch({ x: 10, y: 10, phase: "up" });
    assert.ok(!g.h.isOpen());
    g.h.press("ammo"); assert.ok(g.h.close()); assert.ok(!g.h.close());
    // the bow is put away while the list is open
    g.h.press("ammo"); g.hero.rangedItem = ""; g.tick(); assert.ok(!g.h.isOpen());
});

test("the commands for the creatures: the keys of the plugin, and what it has not done is done by the button", () => {
    const g = game(), a = g.creature(7), b = g.creature(8, { z: 100, x: 0 }), wolf = { id: 20, name: "Wilk", dead: false };
    g.others = [a, b];
    const open = () => { if (!g.h.isOpen()) g.h.press("summons"); };
    open(); g.tap("ATAK"); assert.deepEqual([g.said, g.pressed], [["Najpierw wybierz cel."], []]);
    g.target = wolf; b.target = wolf;
    open(); g.tap("ATAK"); assert.deepEqual(g.pressed.pop(), [0x22]);
    assert.deepEqual(g.calls, []);
    g.tick(); assert.deepEqual(g.calls.splice(0), [["attack", 7, 20]], "the one that the plugin has not sent");
    open(); g.tap("ATAK"); g.tick(); assert.deepEqual(g.calls, [], "all of them fight already");
    // the mode: the list stays open; the plugin changes it, or the scripts do
    g.onPress = () => { g.vars.RX_SUMMONMODE = 1; };
    open(); g.tap("AKTYWNE"); assert.deepEqual(g.pressed.pop(), [0x2A, 0x13]); assert.ok(g.h.isOpen());
    g.tick(); assert.deepEqual([g.calls, g.vars.RX_SUMMONMODE], [[], 1]);
    g.onPress = () => { };
    g.tap("PASYWNE"); g.tick(); assert.deepEqual([g.calls.splice(0), g.vars.RX_SUMMONMODE], [[["RX_QUICKPANEL_SUMMONMODE"]], 0]);
    // the call: only the far one is put next to the hero, and not again at once
    g.tap("PRZYWOŁAJ"); assert.deepEqual(g.pressed.pop(), [0x2A, 0x12]);
    g.tick(); assert.deepEqual([Math.round(Math.hypot(a.x, a.z)), a.y, b.z], [180, 10, 100]);
    const n = g.pressed.length;
    open(); g.tap("PRZYWOŁAJ"); assert.equal(g.pressed.length, n); assert.match(g.said.pop(), /^Przywołanie możliwe za \(s\): (29|30)$/);
    open(); g.tap("ODEŚLIJ"); assert.deepEqual(g.pressed.pop(), [0x2A, 0x22]);
    g.tick(); assert.ok(a.gone && b.gone);
    assert.deepEqual(g.ids(), ["sprint"]);
});

test("the attack in the scripts: a human and a monster, the target is OTHER for the state", () => {
    const external = (name, result, ...args) => [[name, T.FUNC, F.CONST | F.EXTERNAL | (result === T.VOID ? 0 : F.RETURN), args.length, -1, 0, result], ...args.map((t, i) => [`${name}.PAR${i}`, t, 0, 1, -1, -1, T.VOID])];
    const N = T.INSTANCE, V = T.VOID;
    const sc = new Script([["NPC_CLEARAIQUEUE", V, N], ["NPC_SETTARGET", V, N, N], ["NPC_GETTARGET", T.INT, N], ["AI_STARTSTATE", V, N, T.FUNC, T.INT, T.STRING]].flatMap(e => external(...e)), () => 0, new Uint8Array(0)), c = createCompiler(sc);
    assert.ok(c.compile([{ name: "GAME.D", text: "class C_NPC { var int id; }; func void ZS_Attack() {}; func void ZS_MM_Attack() {};" }], { merge: "error" }).ok);
    const r = c.compile([{ name: "UNION.D", text: callScript(sc) }], { merge: "error" });
    assert.ok(r.ok, r.error);
    const got = [], put = (n, v) => (...a) => { got.push([n, ...a]); return v; };
    const m = machine(sc, { NPC_CLEARAIQUEUE: put("clear"), NPC_SETTARGET: put("target"), NPC_GETTARGET: put("other", 1), AI_STARTSTATE: put("state") });
    const a = { id: 1 }, b = { id: 2 };
    m.call("UNION_ATTACK", a, b); m.call("UNION_ATTACK_BEAST", a, b);
    assert.deepEqual(got.map(g => g[0]), ["clear", "target", "other", "state", "clear", "target", "other", "state"]);
    assert.deepEqual([got[1].slice(1), got[3][2], got[7][2]], [[a, b], sc.find("ZS_ATTACK").index, sc.find("ZS_MM_ATTACK").index]);
});

test("the combo: one press is a short step to the left (25 ms) and the blow after 150 ms for 75 ms; a press while it runs is one more", () => {
    assert.deepEqual((g => { g.hero.weaponState = 2; return g.ids(); })(game()), ["sprint"], "an older app cannot hold a control");
    const start = () => {
        const g = game(), held = new Set(), did = []; let at = 0;
        const make = createHotkeysWith(g, (c, on) => { if (on === held.has(c)) return; on ? held.add(c) : held.delete(c); did.push([at, (on ? "+" : "-") + c]); });
        Object.assign(g, { held, did, h: make, what: () => did.map(d => d[1]).join(" "), run(ms, step = 20, free = true) { for (let t = 0; t < ms; t += step) { at += step; g.h.tick(step, free); } } });
        g.hero.weaponState = 2; g.run(400);
        return g;
    };
    const ONE = "+stepLeft -stepLeft +action -action", of = x => x.h.buttons().find(b => b.id === "combo");
    const g = start();
    assert.deepEqual([of(g).slot, of(g).on, g.held.size], [3, false, 0]);
    g.h.press("combo"); g.run(20); assert.ok(of(g).on); g.run(4000);
    assert.equal(g.what(), ONE, "once, and nothing after it");
    assert.deepEqual(g.did.map(d => d[0] - g.did[0][0]), [0, 40, 180, 260], "to the next frame, two of them at least");
    assert.deepEqual((x => { x.h.press("combo"); x.run(600, 25); return x.did.map(d => d[0] - x.did[0][0]); })(start()), [0, 50, 175, 250], "the times that the player has found");
    assert.equal(of(g).on, false);
    g.h.press("combo"); g.run(2000); assert.equal(g.what(), ONE + " " + ONE);
    // three presses while it runs: one more; what the hero plays is only for the log
    const twice = start(); twice.hero.animation = () => [["t_1hRunStrafeL", 0, 0, 0]];
    for (let i = 0; i < 3; ++i) twice.h.press("combo");
    twice.run(5000); assert.equal(twice.what(), ONE + " " + ONE);
    // slow frames: every state lasts two of them at least
    const slow = start(); slow.h.press("combo"); slow.run(6000, 700); assert.equal(slow.what(), ONE);
    // the weapon is put away, the hero dies, a window or a menu, another world, the button is turned off
    for (const stop of [x => { x.hero.weaponState = 0; }, x => { x.hero.dead = true; }, x => x.run(20, 20, false), x => x.h.newGame(), x => x.off.add("combo")]) {
        const x = start(); x.h.press("combo"); x.run(20); assert.equal(x.held.size, 1);
        stop(x); x.run(400); assert.equal(x.held.size, 0); x.hero.weaponState = 2; x.hero.dead = false; x.off.clear(); x.run(2000); assert.equal(x.held.size, 0, "it does not begin again by itself");
    }
});

test("the window of SnC: the scripts do not get its key, the one that opens locks took it away", () => {
    const g = game(), quiet = [], bound = [["KEY_SHOW_SNC", "LSHIFT + Z"], ["KEY_BREAKCHEST_DEX", "LSHIFT + Z"], ["KEY_BREAKCHEST_STR", "Y"], ["KEY_X", ""]];
    const h = createHotkeys({ ...g.options, quiet: keys => { quiet.push(keys); }, bound: () => bound });
    h.press("snc");
    assert.deepEqual([quiet, g.pressed], [[combinationOf("LSHIFT + Z")], []]);
    h.tick(400, true); h.tick(400, true);
    assert.ok(g.log.some(t => t.includes("has not opened; the same key: KEY_BREAKCHEST_DEX;")), g.log.join("\n"));
    h.press("snc"); h.tick(16, false); h.tick(400, true); h.tick(400, true);
    assert.equal(g.log.filter(t => t.includes("has not opened")).length, 1);
    assert.ok(g.log.some(t => t.endsWith("the window of SnC is open")));
});

test("the key of SnC is for the loop of the plugins alone: a script or a hook that asks before it does not use it up", () => {
    const bytes = new Map(), state = (k, v) => { if (v !== undefined) bytes.set(k, v); return bytes.get(k) || 0; };
    const p = createPointer({ union: {}, display: { size: () => ({}) }, views: { hasCursor: () => false, hasWindow: () => false }, state });
    const keys = combinationOf("LSHIFT + Z", true), [shift, key] = keys;
    // a plugin asks as New Balance does: the key, the other keys up, and it makes the byte 0 when it has used the key
    const ask = () => { const is = p.isDown(key) && p.isDown(shift) && !p.isDown(0x1D); if (is) bytes.set(key, 0); return is; };
    p.press(keys, () => { });
    assert.deepEqual([p.script("RX_KEYPRESSED", ask), p.loop(ask)], [true, false], "without it the first one has the key");
    p.next(); assert.equal(p.report(), null);
    p.press(keys, () => { }, true);
    assert.deepEqual([p.script("RX_KEYPRESSED", ask), ask(), p.loop(() => p.script("RX_KEYPRESSED", ask)), p.loop(ask), p.loop(ask)], [false, false, false, true, false]);
    p.next();
    assert.deepEqual(p.report(), { asked: 2, seen: 1, used: true, hidden: ["RX_KEYPRESSED 2 times", "a hook of the engine 1 times"], keys: [key, shift, 0x1D] });
    assert.equal(p.loop(ask), false, "one frame only");
    // the other buttons are as before
    p.press(keys, () => { }); assert.equal(p.script("RX_KEYPRESSED", ask), true);
});

test("the window of SnC without a mouse (Absolute SnC): it is known by the window, and why it has not come is in the log", () => {
    const g = game(); let there = false;
    const h = createHotkeys({ ...g.options, quiet: () => { }, hasWindow: () => there, why: () => "singleStep 1" });
    h.press("snc"); assert.equal(h.hasGrown(), false);
    there = true; h.tick(16, true); assert.equal(h.hasGrown(), true);
    h.tick(400, false); h.tick(400, false); assert.equal(h.hasGrown(), true);
    there = false; h.tick(16, false); assert.equal(h.hasGrown(), false);
    assert.deepEqual(g.log.filter(t => t.includes("window of SnC")).map(t => t.replace("[button] ", "")), ["the window of SnC is open", "the window of SnC is closed"]);
    h.press("snc"); h.tick(400, true); h.tick(400, true);
    assert.ok(g.log.some(t => t.endsWith("has not opened; the same key: none; singleStep 1")), g.log.join("\n"));
    // another window was there before
    there = true; h.press("snc"); h.tick(16, true); assert.equal(h.hasGrown(), false);
    h.newGame(); assert.equal(h.hasGrown(), false);
});

test("the button of SnC: only in the way of the game where the hero grows from the damage, it presses the key of the plugin", () => {
    const g = game();
    for (const mode of [undefined, 0]) {
        if (mode !== undefined) g.vars.RX_FMODE = mode;
        assert.deepEqual(g.ids(), ["sprint"]);
        assert.ok(!g.h.all().some(b => b.id === "snc"), "not in the editor either");
    }
    g.vars.RX_FMODE = 1;
    assert.deepEqual(g.ids(), ["sprint", "snc"]);
    assert.deepEqual(g.h.buttons().map(b => [b.slot, b.text]), [[0, "BIEG"], [5, "SnC"]]);
    g.h.press("snc");
    // on a phone Z is a button of the game, the plugins know it by another number
    const phone = createHotkeys({ ...g.options, phone: true });
    phone.press("snc");
    assert.deepEqual(g.pressed, [combinationOf("LSHIFT + Z"), combinationOf("LSHIFT + Z", true)]);
    g.keys.KEY_SHOW_SNC = "LSHIFT + X";
    g.h.press("snc");
    assert.deepEqual(g.pressed[2], combinationOf("LSHIFT + X"));
    g.off.add("snc");
    assert.deepEqual(g.ids(), ["sprint"]);
});

test("in the window of SnC a finger that stays buys ten or fifty, in the other windows it is one click", () => {
    const real = Date.now, said = [];
    let now = 1000, snc = true;
    globalThis.input = { isDown: () => false };
    const p = createPointer({ union: {}, display: { size: () => ({ width: 800, height: 600 }) }, views: { hasCursor: () => true, hasWindow: () => true }, amounts: () => snc, say: t => said.push(t) });
    const LEFT = 0x20C, SHIFT = 0x2A, CTRL = 0x1D, hold = (ms, move = 0) => {
        p.next();
        p.touch({ x: 100, y: 100, phase: "down" });
        for (let t = 0; t < ms; t += 100) { now += 100; p.next(); }
        p.touch({ x: 100, y: 100 + move, phase: "up" });
        p.next();
        const keys = [LEFT, SHIFT, CTRL].map(k => p.isDown(k));
        p.next();
        assert.ok(!p.isDown(LEFT) && !p.isDown(SHIFT) && !p.isDown(CTRL));
        return keys;
    };
    try {
        Date.now = () => now;
        assert.deepEqual(hold(100), [true, false, false]);
        assert.deepEqual(said, []);
        assert.deepEqual(hold(700), [true, true, false]);
        assert.deepEqual(said, ["+10"]);
        assert.deepEqual(hold(1600), [true, false, true]);
        assert.deepEqual(said, ["+10", "+10", "+50"]);
        assert.deepEqual(hold(700, 500), [false, false, false], "a swipe is not a click");
        snc = false;
        assert.deepEqual(hold(1600), [true, false, false]);
    } finally { Date.now = real; }
});

test("the button that leaves out a scene is alone on the screen, only while the scripts say that there is one", () => {
    let scene = 0; const calls = [], names = new Set(["RX_ISCUTSCENEACTIVE", "SCRIPT_USE_BUTTON_CUTSCENE"]), off = new Set();
    // in a scene the hero may be in the middle of a talk
    const hero = { valid: true, dead: false, unconscious: false, talking: true, rangedItem: "" };
    const h = createHotkeys({ setting: () => undefined, press: () => false, call: n => { calls.push(n); return n === "RX_ISCUTSCENEACTIVE" ? scene : undefined; }, has: n => names.has(n), variable: () => null, hero: () => hero,
        around: () => [], focus: () => null, attack() { }, screen: null, language: () => "pl", say() { }, wanted: n => !off.has(n) });
    h.tick(400, true);
    assert.deepEqual(h.buttons(), []);
    h.press("skip");
    assert.ok(!calls.includes("SCRIPT_USE_BUTTON_CUTSCENE"), "the scene is over already");
    scene = 1; h.tick(400, true);
    assert.deepEqual(h.buttons().map(b => [b.id, b.text]), [["skip", "POMIŃ"]]);
    h.press("skip");
    assert.equal(calls.filter(c => c === "SCRIPT_USE_BUTTON_CUTSCENE").length, 1);
    off.add("skip"); h.tick(400, true);
    assert.deepEqual(h.buttons(), []);
    off.clear(); names.clear(); calls.length = 0; h.tick(400, true);
    assert.deepEqual([h.buttons(), calls], [[], []], "another game has no such function");
});
