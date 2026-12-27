// The name of a hero without one (mods/union/lib/heroname.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createHeroName } = require("../../mods/union/lib/heroname.js");
const { callScript } = require("../../mods/union/lib/scriptcalls.js");
const { Script, createCompiler } = require("../../mods/union/lib/compiler.js");

test("a hero without a name is \"player\", one with a name keeps it", () => {
    const calls = [], logs = [];
    let h = null, gives = null, works = true;
    const n = createHeroName({ hero: () => h, log: t => logs.push(t), call(name, c, text) { calls.push(name); if (works) c.name = text; return gives; } });
    n.frame();
    h = { name: "" }; n.frame(); n.frame();
    assert.equal(h.name, "player");
    assert.deepEqual([calls, logs.length], [["UNION_HERO_NAME"], 1]);
    h.name = "Wolf"; n.frame(); h.name = " "; n.frame();            // an animal, and himself again
    assert.equal(h.name, "player");
    h = { name: "Ja" }; n.enter(); n.frame();
    assert.equal(h.name, "Ja");
    // scripts without the function, a name that does not stay: once in a world
    for (const [g, w] of [[undefined, false], [null, false]]) {
        gives = g; works = w; calls.length = 0; h = { name: "" }; n.enter();
        for (let i = 0; i < 5; ++i) n.frame();
        assert.equal(calls.length, 1);
    }
});

test("the function for the scripts is there when a character has a name", () => {
    const build = members => {
        const sc = new Script([], () => 0, new Uint8Array(0)), c = createCompiler(sc);
        assert.ok(c.compile([{ name: "GAME.D", text: `class C_NPC { var int id; ${members} };` }], { merge: "error" }).ok);
        const text = callScript(sc), r = text === "" ? { ok: true } : c.compile([{ name: "UNION.D", text }], { merge: "error" });
        assert.ok(r.ok, r.error);
        return text;
    };
    assert.match(build("var string name[5];"), /func void UNION_HERO_NAME\(var C_NPC a, var string text\) \{ a\.name = text; \};/);
    assert.equal(build(""), "");
});
