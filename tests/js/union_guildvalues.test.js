// The guilds that the scripts say nothing about (mods/union/lib/guildvalues.js): the function runs in the machine of daedalus_machine.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createGuildValues } = require("../../mods/union/lib/guildvalues.js");
const { Script, createCompiler } = require("../../mods/union/lib/compiler.js");
const { machine } = require("./daedalus_machine.js");

const FIELDS = ["WATER_DEPTH_KNEE", "WATER_DEPTH_CHEST", "JUMPUP_HEIGHT", "STEP_HEIGHT", "JUMPLOW_HEIGHT", "JUMPMID_HEIGHT", "SLIDE_ANGLE", "SLIDE_ANGLE2", "TURN_SPEED",
    "FALLDOWN_HEIGHT", "FIGHT_RANGE_BASE"];
/// a game: the people, the wolf (27) without a jump, and nothing for the other guilds
function gameOf(fields = FIELDS, size = 66) {
    const sc = new Script([], () => 0, new Uint8Array(0)), c = createCompiler(sc), has = f => fields.includes(f);
    const row = (g, values) => g >= size ? "" : Object.entries(values).filter(([f]) => has(f)).map(([f, v]) => `${f}[${g}] = ${v};`).join(" ");
    const r = c.compile([{ name: "GAME.D", text: `class C_GILVALUES { ${fields.map(f => `var int ${f}[${size}];`).join(" ")} };
        instance Gil_Values(C_GILVALUES) {
            ${row(1, { TURN_SPEED: 240, SLIDE_ANGLE: 51, WATER_DEPTH_CHEST: 140, WATER_DEPTH_KNEE: 65, STEP_HEIGHT: 60, FALLDOWN_HEIGHT: 500 })}
            ${row(27, { TURN_SPEED: 200, SLIDE_ANGLE: 45, WATER_DEPTH_CHEST: 80 })} };` }], { merge: "error" });
    assert.ok(r.ok, r.error);
    return { sc, compile: t => { const o = c.compile([{ name: "UNION.D", text: t }], { merge: "error" }); assert.ok(o.ok, o.error); } };
}

test("a guild without a row turns and walks as in the original, the others stay as they are", () => {
    const g = gameOf(), logs = [];
    let m = null, calls = 0;
    const v = createGuildValues({ call: n => { ++calls; return m.call(n); }, log: t => logs.push(t) });
    g.compile(v.script(g.sc));
    m = machine(g.sc);
    const values = m.create("GIL_VALUES"), wolf = FIELDS.map(f => (values[`C_GILVALUES.${f}`] || [])[27]), man = FIELDS.map(f => (values[`C_GILVALUES.${f}`] || [])[1]);
    const of = (f, guild) => (values[`C_GILVALUES.${f}`] || [])[guild];
    v.tick("", 1);
    assert.equal(of("TURN_SPEED", 63), undefined, "no world yet");
    v.tick("OLDWORLD.ZEN", 1);
    assert.deepEqual(["TURN_SPEED", "SLIDE_ANGLE", "STEP_HEIGHT", "WATER_DEPTH_KNEE", "WATER_DEPTH_CHEST", "FALLDOWN_HEIGHT", "JUMPUP_HEIGHT"].map(f => of(f, 63)), [150, 50, 75, 50, 151, 500, 200]);
    assert.deepEqual([of("TURN_SPEED", 16), of("TURN_SPEED", 65)], [150, 150]);
    // the original keeps its 0 there
    assert.deepEqual([of("FIGHT_RANGE_BASE", 63), of("SLIDE_ANGLE2", 63)], [undefined, undefined]);
    // the last guild of the engine that is human
    assert.deepEqual([of("TURN_SPEED", 15), of("SLIDE_ANGLE", 15), of("STEP_HEIGHT", 15)], [240, 51, 60]);
    // a row that is there is not filled up: a wolf does not jump
    assert.deepEqual(FIELDS.map(f => of(f, 27)), wolf);
    assert.deepEqual(FIELDS.map(f => of(f, 1)), man);
    assert.equal(of("TURN_SPEED", 0), undefined, "the engine has done the guilds under 15");
    assert.deepEqual(logs, ["50 guilds have no values in these scripts: they walk and turn with those of the original engine"]);
    v.tick("OLDWORLD.ZEN", 1);
    assert.equal(calls, 1, "once for a world");
    // a savegame is loaded: the values are made again
    const again = m.create("GIL_VALUES");
    v.tick("OLDWORLD.ZEN", 2);
    assert.equal(logs.length, 1);
    assert.equal(again["C_GILVALUES.TURN_SPEED"][63], 150);
});

test("a field that these scripts do not have is left out, scripts without the values are left alone", () => {
    const g = gameOf(["TURN_SPEED", "SLIDE_ANGLE", "WATER_DEPTH_CHEST"]), logs = [];
    const v = createGuildValues({ call: () => undefined, log: t => logs.push(t) });
    const text = v.script(g.sc);
    assert.ok(!text.includes("STEP_HEIGHT") && text.includes("Gil_Values.TURN_SPEED[63] = 150;"));
    g.compile(text);
    assert.equal(v.script(gameOf(["TURN_SPEED", "SLIDE_ANGLE"]).sc), "");
    assert.equal(v.script(gameOf(FIELDS, 10).sc), "");
    assert.equal(v.script(new Script([], () => 0, new Uint8Array(0))), "");
    v.tick("OLDWORLD.ZEN", 1);
    assert.deepEqual(logs, []);
});

test("nothing to do, or no such function in the scripts: nothing is said", () => {
    for (const r of [0, undefined, null]) {
        const logs = [], v = createGuildValues({ call: () => r, log: t => logs.push(t) });
        v.tick("OLDWORLD.ZEN", 1);
        assert.deepEqual(logs, []);
    }
});
