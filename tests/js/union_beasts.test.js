// The weapons of the monsters: the wolf of New Balance that did not answer a blow (mods/union/lib/beasts.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createBeasts } = require("../../mods/union/lib/beasts.js");
const { createHooks } = require("../../mods/union/lib/hooks.js");
const SITES = require("../../mods/union/lib/sites.js");

/// a character with the queue of its AI, as Npc of the game: setPuppet(true) empties it, setWeapon works for a puppet only
function character(o) {
    const c = { id: 7, serial: 7, valid: true, guild: 32, isPlayer: false, dead: false, puppet: false, weaponState: 1, weaponItem: "", queue: [], state: "", held: [],
        setPuppet(on) { if (on && !c.puppet) c.queue.length = 0; c.puppet = on; },
        setWeapon(state, item) { if (c.puppet) { c.weaponState = state; c.held.push([state, item]); } }, ...o };
    return c;
}
const make = (o = {}) => { const now = { t: 5000 }, log = []; return { now, log, beasts: createBeasts({ symbol: n => n === "GIL_SEPERATOR_HUM" ? { index: 1, value: 21 } : null, log: t => log.push(t), clock: () => now.t, ...o }) }; };

test("the first state of an animal: AI_RemoveWeapon and then AI_StartState", () => {
    const { beasts, log } = make(), wolf = character();
    // what the script does (ZS_MM_AllScheduler), the mod sees AI_RemoveWeapon after it has run
    wolf.queue.push("AI_RemoveWeapon"); beasts.ordered(wolf);
    wolf.queue.push("AI_StartState ZS_MM_RTN_REST");
    // the game: AI_RemoveWeapon goes back to the top while there is a weapon
    for (let i = 0; i < 10 && wolf.queue.length > 0; ++i) {
        const act = wolf.queue.shift();
        if (act === "AI_RemoveWeapon") { if (wolf.weaponState !== 0) wolf.queue.unshift(act); } else wolf.state = act.split(" ")[1];
    }
    assert.equal(wolf.state, "ZS_MM_RTN_REST");
    assert.equal(wolf.puppet, false);
    assert.equal(log.length, 1);
    beasts.ordered(character({ id: 8, serial: 8 }));
    assert.equal(log.length, 1, "told once");
});

test("the others keep their queue: a man, the hero, a dead one, a monster with a club, one without a weapon", () => {
    const { beasts } = make();
    for (const o of [{ guild: 5 }, { guild: 21 }, { isPlayer: true }, { dead: true }, { weaponState: 2 }, { weaponState: 0 }, { valid: false }, { puppet: true }]) {
        const c = character({ queue: ["AI_RemoveWeapon"], ...o });
        assert.equal(beasts.ordered(c), false, JSON.stringify(o));
        assert.deepEqual(c.held, []);
    }
    assert.equal(beasts.ordered(null), false);
    // an app without the functions, and scripts without the constant
    assert.equal(beasts.ordered({ id: 1, valid: true, guild: 32, weaponState: 1 }), false);
    assert.equal(make({ symbol: () => null }).beasts.ordered(character({ guild: 17 })), true);
});

test("a club: the animations of the game have a second, then it is away or in the hand", () => {
    const { beasts, now } = make(), gobbo = character({ weaponState: 2, weaponItem: "ITMW_1H_BAU_MACE" });
    assert.equal(beasts.removeFailed(gobbo), false);
    now.t += 500; assert.equal(beasts.removeFailed(gobbo), false);
    now.t += 600; assert.equal(beasts.removeFailed(gobbo), true);
    assert.equal(gobbo.weaponState, 0);
    for (let i = 0; i < 11; ++i) { assert.equal(beasts.drawFailed(gobbo), i === 10, String(i)); now.t += 100; }
    assert.deepEqual(gobbo.held.at(-1), [2, "ITMW_1H_BAU_MACE"]);
    // with a break it begins again
    const other = character({ id: 9, serial: 9, weaponState: 0 });
    beasts.drawFailed(other); now.t += 5000;
    assert.equal(beasts.drawFailed(other), false);
    now.t += 900; assert.equal(beasts.drawFailed(other), false);
    now.t += 200; assert.equal(beasts.drawFailed(other), true);
    assert.equal(other.weaponState, 1, "the fists");
});

test("a save with a monster that stands already: the place of oCNpc::EV_RemoveWeapon", () => {
    const at = SITES.G2.functions["oCNpc::EV_RemoveWeapon"][0], places = new Map(), { beasts } = make();
    const union = { version: 6, isPatched: a => a === at, alloc: () => 0x5000, free() { }, u32: () => 0, i32: () => 0, str: () => "", ints: () => [], define() { }, call: () => 0 };
    const hooks = createHooks({ beasts, union, gothic: "G2", objects: { player: () => null }, views: { hasWindow: () => false }, makeText() { }, answers: new Map(), watch: () => true,
        wrap: (name, fn) => { places.set(name, fn); return true; }, guarded: () => undefined, log() { } });
    hooks.define(); hooks.refresh();
    const place = places.get("oCNpc::EV_RemoveWeapon"), wolf = character(), man = character({ guild: 3 });
    assert.equal(place(wolf, [3, null, "", 0, 0], () => 0), 1);
    assert.equal(wolf.weaponState, 0);
    assert.equal(place(man, [3, null, "", 0, 0], () => 0), undefined);
    assert.equal(man.weaponState, 1);
    // the game could do it itself
    const orc = character({ guild: 62, weaponState: 1 });
    assert.equal(place(orc, [3, null, "", 0, 0], () => 1), undefined);
    assert.deepEqual(orc.held, []);
});

test("the log tells the fights of the monsters, not too often", () => {
    const { beasts, now, log } = make(), wolf = character({ name: "Wilk", state: "ZS_MM_ATTACK", health: 30, target: { name: "Ja" } });
    beasts.fights("attacks", wolf); beasts.fights("attacks", wolf); beasts.fights("has a target", wolf, { name: "Diego" }); beasts.fights("attacks", character({ guild: 3 })); beasts.fights("attacks", null);
    assert.deepEqual(log, ["[monster] Wilk attacks: ZS_MM_ATTACK, target Ja, weapon state 1, health 30", "[monster] Wilk has a target: ZS_MM_ATTACK, target Diego, weapon state 1, health 30"]);
    now.t += 20000; beasts.fights("attacks", wolf);
    assert.equal(log.length, 3);
    for (let i = 0; i < 100; ++i) beasts.fights("attacks", character({ id: 100 + i, serial: 100 + i }));
    assert.equal(log.length, 60);
});
