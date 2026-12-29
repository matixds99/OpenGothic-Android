// The human guilds of the scripts (mods/union/lib/humans.js) and the places that the mod and the plugins share (lib/places.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createHumans } = require("../../mods/union/lib/humans.js");
const { createPlaces } = require("../../mods/union/lib/places.js");
const { Script, createCompiler } = require("../../mods/union/lib/compiler.js");

/// the scripts of a game with this border between the humans and the monsters
function scriptsOf(consts, members = "var int SLIDE_ANGLE[66]; var string BLOOD_TEXTURE[66]; var int TURN_SPEED[66];") {
    const sc = new Script([], () => 0, new Uint8Array(0)), c = createCompiler(sc);
    const text = `${consts} class C_GILVALUES { ${members} }; instance Gil_Values(C_GILVALUES) { SLIDE_ANGLE[1] = 65; };`;
    const r = c.compile([{ name: "GAME.D", text }], { merge: "error" });
    assert.ok(r.ok, r.error);
    return { sc, compile: t => c.compile([{ name: "UNION.D", text: t }], { merge: "error" }) };
}
const NB = "const int GIL_PUBLIC = 20; const int GIL_SEPERATOR_HUM = 21; const int GIL_SEPERATOR_ORC = 61;";
const ORIGINAL = "const int GIL_PUBLIC = 15; const int GIL_SEPERATOR_HUM = 16; const int GIL_SEPERATOR_ORC = 58;";

test("the guilds above 15 that are human in the scripts get the values of GIL_HUMAN", () => {
    const g = scriptsOf(NB), calls = [], logs = [];
    const h = createHumans({ call: n => { calls.push(n); return null; }, log: t => logs.push(t) });
    const text = h.script(g.sc);
    for (const guild of [15, 16, 17, 18, 19]) assert.ok(text.includes(`Gil_Values.SLIDE_ANGLE[${guild}] = Gil_Values.SLIDE_ANGLE[1];`), String(guild));
    assert.ok(text.includes("Gil_Values.BLOOD_TEXTURE[19] = Gil_Values.BLOOD_TEXTURE[1];"));
    assert.ok(!/\[(14|20|21)\]/.test(text));              // the engine has done 14, 20 are the portal rooms, 21 is no guild
    const r = g.compile(text);
    assert.ok(r.ok, r.error);
    h.enter(); h.enter();
    assert.deepEqual([calls, logs.length], [["UNION_HUMAN_GUILDS", "UNION_HUMAN_GUILDS"], 1]);
});

test("who is a human and who a monster: the engine is asked where it is right", () => {
    const h = createHumans({ call: () => null, log() { } });
    h.script(scriptsOf(NB).sc);
    const of = f => [0, 15, 16, 19, 20, 21, 22, 59, 61, 62].map(guild => h[f]({ guild }));
    assert.deepEqual(of("isHuman"), [undefined, undefined, 1, 1, 1, undefined, undefined, undefined, undefined, undefined]);
    assert.deepEqual(of("isMonster"), [undefined, undefined, 0, 0, 0, 0, 1, 1, 0, 0]);
    assert.equal(h.isHuman(null), undefined);
});

test("the mod is started again while a game runs: the border comes from the scripts that are there", () => {
    const calls = [], asked = [], numbers = { GIL_SEPERATOR_HUM: 21, GIL_SEPERATOR_ORC: 61 };
    const make = read => createHumans({ call: n => { calls.push(n); return null; }, log() { }, read });
    const h = make(n => { asked.push(n); return numbers[n]; });
    assert.equal(h.isMonster({ guild: 19 }), undefined);
    h.enter(); h.enter();
    assert.deepEqual([h.more(), h.isHuman({ guild: 19 }), h.isMonster({ guild: 19 }), h.isMonster({ guild: 22 })], [true, 1, 0, 1]);
    assert.equal(asked.length, 2, "once");
    assert.equal(h.script(scriptsOf(ORIGINAL).sc), "");       // a game is loaded after it: its scripts count
    assert.equal(h.more(), false);
    const without = make(() => null);
    without.enter();
    assert.deepEqual([without.more(), without.isMonster({ guild: 19 })], [false, undefined]);
    const loaded = make(() => { throw new Error("the scripts were shown"); });
    loaded.script(scriptsOf(NB).sc); loaded.enter();
    assert.equal(loaded.isMonster({ guild: 19 }), 0);
});

test("the scripts of the original are left alone, scripts without the values too", () => {
    const calls = [], h = createHumans({ call: n => { calls.push(n); return null; }, log() { } });
    assert.equal(h.script(scriptsOf(NB).sc) !== "", true);
    assert.equal(h.script(scriptsOf(ORIGINAL).sc), "");       // another game after it
    h.enter();
    assert.deepEqual([h.more(), calls, h.isHuman({ guild: 19 }), h.isMonster({ guild: 19 })], [false, [], undefined, undefined]);
    assert.equal(h.script(scriptsOf(NB, "var int SLIDE_ANGLE[10];").sc), "");       // no room for these guilds
    assert.equal(h.script(new Script([], () => 0, new Uint8Array(0))), "");
});

test("a place that the mod and the hooks of the plugins share", () => {
    const wrapped = new Map(), p = createPlaces({ list: () => [{ name: "oCNpc::IsHuman" }], wrap: (n, f) => { if (f === null) wrapped.delete(n); else wrapped.set(n, f); } });
    const NAME = "oCNpc::IsHuman", ask = (self, engine) => { const r = wrapped.get(NAME)(self, [], () => engine); return r === undefined ? engine : r; };
    assert.equal(p.hook("oCNpc::Unknown", () => 1), false);
    const hook = (self, args, original) => self.skip ? undefined : original() + 10;
    assert.ok(p.hook(NAME, hook));
    assert.equal(wrapped.get(NAME), hook);                      // nothing between the game and the hooks when the mod has nothing to say
    assert.ok(p.own(NAME, self => self.mine));
    assert.deepEqual([ask({ mine: 1 }, 0), ask({}, 0), ask({ skip: true, mine: 1 }, 0), ask({ skip: true }, 5)], [11, 10, 1, 5]);
    assert.ok(p.first(NAME, self => self.now));
    assert.equal(ask({ now: 7, mine: 1 }, 0), 7);
    p.first(NAME, null); p.hook(NAME, null);
    assert.deepEqual([ask({ mine: 1 }, 0), ask({}, 3)], [1, 3]);
    p.own(NAME, null);
    assert.equal(wrapped.size, 0);
    assert.equal(createPlaces(null).hook(NAME, hook), false);
});
