// How the characters fight with the plugins: the next move and the blows of it (the places oCNpc::FindNextFightAction and
// oCNpc::FightAttackMelee, mods/union/lib/hooks.js), and a character that tries its mob again and again
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { createHooks } = require("../../mods/union/lib/hooks.js");
const SITES = require("../../mods/union/lib/sites.js");

const NEXT = "oCNpc::FindNextFightAction", MELEE = "oCNpc::FightAttackMelee", START = "oCMobInter::StartInteraction", CAN = "oCMobInter::CanInteractWith";
const wolf = more => ({ id: 2, serial: 2, valid: true, name: "Wolf", x: 0, y: 0, z: 100, ...more });
const hero = () => ({ id: 1, serial: 1, valid: true, isPlayer: true, name: "Hero", x: 0, y: 0, z: 0 });

/// `work(name, args, original, post)`: the hook of the plugin; `post` a message of the fight (lib/objects.js makes the names of them)
function game(gothic, work) {
    const S = SITES[gothic], at = new Map([NEXT, MELEE, START, CAN].map(n => [S.functions[n][0], n])), answers = new Map(), places = new Map(), words = new Map(), asked = [];
    let list = null, next = 0x1000;
    const union = { version: 6, isPatched: a => at.has(a), u32: (a, v) => v === undefined ? words.get(a) || 0 : words.set(a, v >>> 0), i32: a => words.get(a) | 0, u16: () => 0, free() { },
        alloc: n => { const p = next; next += n + 16; return p; }, define: (a, how, fn) => answers.set(a, fn),
        call: (a, ptr, ...rest) => { asked.push(at.get(a)); return work(at.get(a), rest, (...now) => answers.get(a)(ptr, ...(now.length ? now : rest)), m => list.push(m)) | 0; } };
    const npcObject = c => 0x100000 + c.id * 0x1000;
    const objects = { npcObject, paint: npcObject, repaint() { }, collectOf() { }, character: () => undefined, hasHero: () => true, player: () => null, hit: () => null,
        posting: (ptr, to, fn) => { list = to; try { return fn(); } finally { list = null; } } };
    const hooks = createHooks({ union, gothic, objects, views: { hasWindow: () => false }, makeText() { }, textOf: () => "", answers: new Map(), watch: () => true,
        wrap: (name, fn) => { places.set(name, fn); return true; }, guarded: (place, value, fn) => fn(), log() { } });
    hooks.define(); hooks.refresh();
    return { asked, ask: (name, self, args, original) => places.get(name)(self, args, original) };
}
const steps = v => Array.from({ length: 6 }, (_, i) => v >>> i * 4 & 15);

for (const gothic of ["G2", "G1"]) {
    test(`the next move: the one of the hook, ${gothic}`, () => {
        const g = game(gothic, (n, a, original) => { const move = original(); return move === 17 ? 6 : move; });
        assert.equal(g.ask(NEXT, wolf(), [hero()], () => 17), 6);
        assert.equal(g.ask(NEXT, wolf(), [hero()], () => 9), 9);
        assert.equal(g.ask(NEXT, wolf(), [hero()], () => 17), 6, "asked every time");
        assert.equal(g.ask(NEXT, hero(), [wolf()], () => 17), undefined, "not for the hero");
    });

    test(`the blows: of the game with another move, of the hook, or none, ${gothic}`, () => {
        let given = null;
        const original = a => { given = a[1]; return 0; };
        const ask = work => { given = null; return game(gothic, (n, a, o, post) => work(a, o, post)).ask(MELEE, wolf(), [hero(), 9], original); };
        assert.equal(ask((a, o) => o(5)), 0);
        assert.equal(given, 5);
        assert.equal(game(gothic, (n, a, o) => o()).ask(MELEE, wolf(), [hero(), 19], () => 11), 11, "the mod has steps for the original (lib/fightmoves.js)");
        assert.deepEqual(steps(ask((a, o, post) => { ["left", "right", "forward", "wait"].forEach(post); return 0; })), [5, 6, 4, 11, 0, 0]);
        assert.equal(given, null, "the game does not make its own");
        assert.deepEqual(steps(ask((a, o, post) => { ["strafeR", "run", "parade", "back"].forEach(post); return 0; })), [8, 15, 4, 9, 3, 0]);
        assert.deepEqual(steps(ask((a, o, post) => { for (let i = 0; i < 9; ++i) post("left"); return 0; })), [5, 5, 5, 5, 5, 5]);
        assert.deepEqual(steps(ask(() => 0)), [10, 0, 0, 0, 0, 0], "it wants no blow now");
    });
}

test("the steps are the ones of the game", () => {
    const h = fs.readFileSync(path.join(__dirname, "../../common/game/fightalgo.h"), "utf8");
    for (const [name, v] of Object.entries({ JUMPBACK: 3, ATTACK: 4, ATTACKL: 5, ATTACKR: 6, STRAFEL: 7, STRAFER: 8, BLOCK: 9, WAIT: 10, WAITLONG: 11, STRAFE_E: 15, MAX: 6 }))
        assert.match(h, new RegExp(`MV_${name}\\s*= ${v}\\b`));
});

test("a character that does not get to its mob: the hooks once in a second, the hero always", () => {
    const g = game("G2", (n, a, original) => original()), mob = ["BED", "BED", 0, 1, "", "", "", "", "Bed", "", "", "oCMobBed"];
    let tries = 0;
    for (let i = 0; i < 20; ++i) {
        if (g.ask(CAN, wolf(), mob, () => 1) !== 1) assert.fail("the answer stays");
        if (g.ask(START, wolf(), mob, () => { ++tries; return 0; }) === undefined) ++tries;
    }
    assert.equal(tries, 20, "the game tries it every time");
    assert.deepEqual(g.asked, [CAN, START]);
    g.ask(START, wolf({ serial: 3, id: 3 }), mob, () => 0);
    for (let i = 0; i < 3; ++i) g.ask(START, hero(), mob, () => 0);
    assert.equal(g.asked.length, 6);
});
