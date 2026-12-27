// The action at a locked chest opens it with what the hero has learned (mods/union/lib/locks.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createLocks, lockScript } = require("../../mods/union/lib/locks.js");
const { combinationOf } = require("../../mods/union/lib/keynames.js");
const { Script, createCompiler } = require("../../mods/union/lib/compiler.js");
const { machine } = require("./daedalus_machine.js");

const Y = 0x15, SHIFT = 0x2A;
function game({ scripts = true, setting = () => undefined, asks = true } = {}) {
    const h = { x: 0, z: 0, dead: false, unconscious: false, weaponState: 0, handItem: "", dexterity: 50, mana: 10, skill: 0, rune: 0, talent: t => t === 5 ? h.skill : 0, itemCount: n => n === "ITRU_UNLOCK" ? h.rune : 0 };
    const vars = { force: 0, rune: 0 }, pressed = [], shown = [];
    const g = { h, vars, pressed, shown, chest: { kind: "mob", name: "Chest", scheme: "CHESTBIG", container: true, door: false, locked: true, lock: 4, key: "", hasKey: false } };
    g.locks = createLocks({
        setting, keysOf: t => combinationOf(t), hero: () => h, focus: { get: () => g.chest, locks: on => shown.push(on) },
        press(keys) { pressed.push([keys, { ...vars }]); return asks; }, has: n => scripts && ["HANDLEEVENT", "UNION_LOCK_FORCE", "UNION_LOCK_RUNE"].includes(n),
        isAsked: () => g.late === true,
        call(name, v) { if (name === "HANDLEEVENT") { g.called = v; return null; } const k = name === "UNION_LOCK_RUNE" ? "rune" : "force", was = vars[k]; vars[k] = v; return was; }, variable: n => n === "RX_FORCEPICKLOCK" ? vars.force : null
    });
    return g;
}

test("a weapon in the hand is the strength, the rune is the magic: the key of the plugin, the other way is hidden while it is pressed", () => {
    const g = game(); Object.assign(g.vars, { force: 1, rune: 1 });
    g.h.weaponState = 2; assert.equal(g.locks.action(), true);
    Object.assign(g.h, { weaponState: 6, handItem: "ItRu_Unlock" }); assert.equal(g.locks.action(), true);
    assert.deepEqual(g.pressed, [[[Y], { force: 1, rune: 0 }], [[Y], { force: 0, rune: 1 }]]);
    assert.deepEqual(g.vars, { force: 1, rune: 1 }, "both are back");
    // not learned, a bow, another spell, a scroll: the game as always
    g.vars.force = 0; g.h.weaponState = 2; assert.equal(g.locks.action(), false);
    g.vars.force = 1; g.h.weaponState = 4; assert.equal(g.locks.action(), false);
    for (const handItem of ["ITRU_FIREBOLT", "ITSC_UNLOCK"]) { Object.assign(g.h, { weaponState: 6, handItem }); assert.equal(g.locks.action(), false); }
    assert.equal(g.pressed.length, 2);
});

test("empty hands: the lockpicks with the talent and 100 of dexterity, else the rune, else the game; a lock that stays shut is for the game", () => {
    const g = game(); assert.equal(g.locks.action(), false);
    Object.assign(g.h, { dexterity: 100, skill: 1 }); assert.equal(g.locks.action(), true);
    assert.deepEqual(g.pressed.pop()[0], [SHIFT, Y]);
    assert.equal(g.locks.action(), false, "the second time at the same chest");
    g.locks.tick(11000, true); assert.equal(g.locks.action(), true);
    const w = game(); w.vars.force = 1; Object.assign(w.h, { dexterity: 100, skill: 1, weaponState: 2 }); w.locks.action();
    w.h.weaponState = 0; assert.equal(w.locks.action(), true, "a try with the weapon is another one");
    const m = game(); Object.assign(m.h, { mana: 80, rune: 1 }); m.vars.rune = 1;
    assert.equal(m.locks.action(), true); assert.deepEqual([m.pressed[0][0], m.vars.rune], [[Y], 1]);
    m.locks.newGame(); m.h.mana = 74; assert.equal(m.locks.action(), false);
    // it has the key, it is open, it needs a key, nothing is there
    for (const chest of [{ hasKey: true }, { locked: false }, { lock: 0 }]) { const k = game(); Object.assign(k.h, { dexterity: 100, skill: 1 }); Object.assign(k.chest, chest); assert.equal(k.locks.action(), false); }
    g.chest = null; assert.equal(g.locks.action(), false);
});

test("a door: the plugin does not know its lock, only the magic opens it", () => {
    const g = game(); Object.assign(g.chest, { container: false, door: true }); Object.assign(g.vars, { force: 1, rune: 1 });
    Object.assign(g.h, { weaponState: 2, dexterity: 100, skill: 1 }); assert.equal(g.locks.action(), false);
    g.h.weaponState = 0; assert.equal(g.locks.action(), false);
    Object.assign(g.h, { weaponState: 6, handItem: "ITRU_UNLOCK" }); assert.equal(g.locks.action(), true);
});

test("the chests are in the focus only with what opens them in the hands", () => {
    const g = game(), at = state => { Object.assign(g.h, state); g.locks.tick(300, true); };
    at({ weaponState: 2 }); assert.deepEqual(g.shown, []);
    g.vars.force = 1; at({ weaponState: 2 }); at({ weaponState: 2 }); at({ weaponState: 0 });
    at({ weaponState: 6, handItem: "ITRU_FIREBOLT" }); at({ weaponState: 6, handItem: "ITSC_UNLOCK" }); g.locks.tick(300, false);
    assert.deepEqual(g.shown, [true, false, true, false]);
});

test("scripts without it, a key that the player has set, a key that nobody has asked for", () => {
    const none = game({ scripts: false }); Object.assign(none.h, { weaponState: 2, dexterity: 100, skill: 1 }); none.vars.force = 1;
    none.locks.tick(300, true); assert.deepEqual([none.locks.action(), none.shown], [false, []]);
    const own = game({ setting: k => k === "KEY_BREAKCHEST_STR" ? "U" : undefined }); own.vars.force = 1; own.h.weaponState = 3;
    own.locks.action(); assert.deepEqual(own.pressed[0][0], [0x16]);
    const deaf = game({ asks: false }); deaf.vars.force = 1; deaf.h.weaponState = 3; assert.equal(deaf.locks.action(), false, "the game does its work");
    assert.equal(deaf.called, Y); deaf.late = true; assert.equal(deaf.locks.action(), true, "the scripts are called without the plugin");
});

test("the functions of the scripts give the old value back; none without the variables", () => {
    const make = text => { const sc = new Script([], () => 0, new Uint8Array(0)), c = createCompiler(sc); assert.ok(c.compile([{ name: "GAME.D", text }], { merge: "error" }).ok); return [sc, c]; };
    assert.equal(lockScript(make("var int RX_ForcePickLock;")[0]), "");
    const [sc, c] = make("const int SPL_UnlockChest = 3; var int RX_ForcePickLock; var int PLAYER_TALENT_RUNES[5]; func void HandleEvent(var int key) { }; func void SET() { RX_ForcePickLock = 1; PLAYER_TALENT_RUNES[3] = 7; }; func int GET() { return RX_ForcePickLock * 10 + PLAYER_TALENT_RUNES[3]; };");
    const r = c.compile([{ name: "UNION.D", text: lockScript(sc) }], { merge: "error" }); assert.ok(r.ok, r.error);
    assert.equal(lockScript(sc), "", "only once");
    const m = machine(sc); m.call("SET");
    assert.equal(m.call("UNION_LOCK_FORCE", 0), 1); assert.equal(m.call("GET"), 7);
    assert.equal(m.call("UNION_LOCK_RUNE", 0), 7); assert.equal(m.call("GET"), 0);
    m.call("UNION_LOCK_FORCE", 1); m.call("UNION_LOCK_RUNE", 7); assert.equal(m.call("GET"), 17);
});
