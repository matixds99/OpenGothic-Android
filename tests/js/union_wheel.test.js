// The quick wheel (mods/union/lib/wheel.js): nine things of the bag, chosen by the player, used with one tap; the picture, the finger, the scripts.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createWheel, wheelScript, PLACES } = require("../../mods/union/lib/wheel.js");
const { Script, createCompiler, T, F } = require("../../mods/union/lib/compiler.js");
const { machine } = require("./daedalus_machine.js");

const thing = (instance, more) => ({ instance, name: instance.toLowerCase(), description: "", count: 1, category: 1, flags: 0, useFunction: "", gold: false, equipped: false, ...more });
const POTION = 1 << 7, RUNE = 1 << 9, RING = 1 << 11, NF = 1 << 1;

function game({ models = true, functions = true } = {}) {
    const g = { said: [], used: [], calls: [], kept: undefined, on: true, playing: 0, takes: true,
        things: [thing("ITPO_HEALTH", { count: 5, category: POTION, useFunction: "USE_HEALTH", description: "Esencja  leczenia" }), thing("ITRU_FIRE", { category: RUNE }), thing("ITMW_SWORD", { category: NF }),
            thing("ITRI_RING", { flags: RING, equipped: true }), thing("ITMI_GOLD", { gold: true, useFunction: "X" }), thing("ITMI_ORE"), thing("ITRW_ARROW", { category: 8, count: 90, useFunction: "X" }), thing("ITWR_MAP", { useFunction: "USE_MAP" })] };
    const find = n => g.things.find(i => i.instance === n);
    g.hero = { valid: true, dead: false, unconscious: false, talking: false, casting: false, compatibilityState: { mob: "", swimming: false, diving: false }, animation: () => [["S_1", 0, 0, g.playing]],
        itemCount: n => find(n) ? find(n).count : 0,
        useItem(n) {
            const i = find(n), stood = (g.playing & 31) === 0;
            g.used.push(n);
            if (!i) return false;
            if (i.category & (RUNE | NF)) { if (g.takes) i.equipped = true; return true; }
            g.playing = 0x8000;                 // the game stops one that runs, and only one that stands takes it
            if (stood && g.takes) { --i.count; g.wheel.used(); }
            return true;
        } };
    g.wheel = createWheel({
        screen: { models, size: () => ({ width: 2400, height: 1080 }), hasImage: () => true, textSize: x => ({ width: x.length * 60, height: 230 }) }, hero: () => g.hero, bag: () => g.things.map(i => ({ ...i })),
        indexOf: n => find(n) ? g.things.indexOf(find(n)) : null, language: () => "pl", say: x => g.said.push(x), wanted: () => g.on,
        call: (name, i) => { if (!functions) return undefined; g.calls.push([name, i]); return name === "UNION_ITEM_LOOK" ? `3|10|20|30|${g.things[i].instance}.3DS` : 1; },
        keep: { get: () => g.kept, set: list => { g.kept = JSON.parse(JSON.stringify(list)); } }
    });
    g.tick = (dt = 16) => g.wheel.tick(dt, true);
    /// a tap on the middle of the plate or of the slot with this text or picture
    g.tapAt = (x, y) => { g.wheel.touch({ x, y, phase: "down" }); g.wheel.touch({ x, y, phase: "up" }); };
    g.tap = text => { const e = g.tick().find(p => p.text === text); assert.ok(e, `${text} is on the screen`); g.tapAt(e.x + 5, e.y + 5); };
    g.place = n => { const a = 2 * Math.PI * n / PLACES - Math.PI / 2; return [4096 + Math.cos(a) * 3700 * 1080 / 2400, 4096 + Math.sin(a) * 3050]; };
    g.tapPlace = n => { g.tick(); g.tapAt(...g.place(n)); };
    g.tapModel = n => { const e = g.tick().find(p => p.model === `${n}.3DS`); assert.ok(e, `${n} is on the screen`); g.tapAt(e.x + e.width / 2, e.y + e.height / 2); };
    g.texts = () => g.tick().filter(p => p.text !== undefined).map(p => p.text);
    return g;
}

test("the button is there only when the player has turned the wheel on", () => {
    const g = game();
    g.on = false; g.tick();
    assert.deepEqual([g.wheel.buttons(false), g.wheel.buttons(true)], [[], []]);
    g.on = true; g.tick();
    assert.deepEqual(g.wheel.buttons(false), [{ slot: 6, id: "wheel", text: "KOŁO", on: false }]);
    g.hero.dead = true;
    assert.deepEqual(g.wheel.buttons(false), []);
    assert.equal(g.wheel.buttons(true).length, 1, "the editor of the buttons shows it always");
    assert.deepEqual(g.tick(), [], "nothing is drawn while it is closed");
});

test("a thing comes from the bag to an empty place and is used from there", () => {
    const g = game();
    g.wheel.press();
    g.tapPlace(0);
    assert.deepEqual(g.texts().filter(t => /^[A-ZÓŁ]+$/.test(t)), ["MIKSTURY", "MAGIA", "BROŃ", "STRÓJ", "INNE", "WRÓĆ"].filter(t => /^[A-ZÓŁ]+$/.test(t)), "no tab without things");
    g.tapModel("ITPO_HEALTH");
    assert.deepEqual(g.kept[0], { item: "ITPO_HEALTH", name: "Esencja leczenia" });
    assert.equal(g.kept.length, PLACES);
    // the next one: only what can be used is there
    g.tapPlace(4); g.tap("INNE");
    const shown = g.tick().filter(p => p.model).map(p => p.model);
    assert.deepEqual(shown, ["ITWR_MAP.3DS"]);
    g.tap("WRÓĆ"); g.tap("GOTOWE");
    assert.equal(g.kept[4], null);
    g.tapPlace(0);
    assert.deepEqual([g.used, g.said, g.wheel.isOpen(), g.things[0].count], [["ITPO_HEALTH"], [], false, 4]);
    for (let i = 0; i < 100; ++i) g.tick();
    assert.deepEqual(g.used, ["ITPO_HEALTH"], "one tap is one potion");
});

test("a hero that runs stands first, and still drinks only one", () => {
    const g = game();
    g.kept = [{ item: "ITPO_HEALTH", name: "x" }]; g.playing = 3;
    g.wheel.press(); g.tapPlace(0);
    assert.equal(g.things[0].count, 5);
    for (let i = 0; i < 100; ++i) g.tick();
    assert.deepEqual([g.used.length, g.things[0].count, g.said], [2, 4, []]);
    // the scripts of a mod may say nothing about the use: a hero that stood has it, it is not asked again
    g.takes = false; g.wheel.press(); g.tapPlace(0);
    for (let i = 0; i < 100; ++i) g.tick();
    assert.equal(g.used.length, 3);
});

test("a spell comes into the hand, a weapon is put on, what is worn stays", () => {
    const g = game();
    g.kept = ["ITRU_FIRE", "ITMW_SWORD", "ITRI_RING"].map(item => ({ item, name: item }));
    const use = n => { g.wheel.press(); g.tapPlace(n); };
    use(0);
    assert.deepEqual([g.used, g.calls.pop()], [["ITRU_FIRE"], ["UNION_READY_SPELL", 1]]);
    use(0);
    assert.deepEqual([g.used, g.calls.pop()], [["ITRU_FIRE"], ["UNION_READY_SPELL", 1]], "it is among the ready ones already");
    use(1); use(1); use(2);
    assert.deepEqual([g.used, g.said], [["ITRU_FIRE", "ITMW_SWORD"], ["Już założone: itmw_sword", "Już założone: itri_ring"]]);
    // a spell that the hero cannot use: the game has said why
    g.things[1].equipped = false; g.takes = false; g.said.length = 0; g.calls.length = 0;
    use(0);
    assert.ok(!g.calls.some(c => c[0] === "UNION_READY_SPELL")); assert.deepEqual(g.said, []);
    for (let i = 0; i < 8; ++i) g.things.push(thing(`ITRU_${i}`, { category: RUNE, equipped: true }));
    use(0);
    assert.deepEqual(g.said, ["Wszystkie miejsca na czary są zajęte."]);
});

test("not at a mob, not in the water, not what he has no more", () => {
    const g = game();
    g.kept = [{ item: "ITPO_HEALTH", name: "Esencja" }, { item: "ITPO_GONE", name: "Eliksir" }];
    g.wheel.press();
    g.tapPlace(1);
    assert.deepEqual([g.said.pop(), g.wheel.isOpen()], ["Nie masz już: Eliksir", true]);
    for (const [k, v] of [["mob", "LAB"], ["swimming", true], ["diving", true]]) {
        const was = g.hero.compatibilityState[k];
        g.hero.compatibilityState[k] = v; g.tapPlace(0);
        assert.equal(g.said.pop(), "Teraz nie można.");
        g.hero.compatibilityState[k] = was;
    }
    assert.deepEqual(g.used, []);
    g.hero.talking = true;
    assert.deepEqual(g.tick(), []);
    assert.equal(g.wheel.isOpen(), false);
});

test("to change: another thing, two change their places, one is taken away", () => {
    const g = game();
    g.kept = [{ item: "ITPO_HEALTH", name: "a" }, { item: "ITRU_FIRE", name: "b" }];
    g.wheel.press();
    g.tap("ZMIEŃ"); g.tapPlace(0); g.tap("MAGIA"); g.tapModel("ITRU_FIRE");
    assert.deepEqual(g.kept.slice(0, 2).map(p => p.item), ["ITRU_FIRE", "ITPO_HEALTH"]);
    g.tapPlace(1); g.tap("USUŃ");
    assert.deepEqual([g.kept[1], g.used], [null, []]);
    g.tap("GOTOWE"); g.tapAt(100, 100);
    assert.equal(g.wheel.isOpen(), false, "a tap beside it closes the wheel");
});

test("the finger that opened the wheel does nothing, one that goes on takes the place where it comes up", () => {
    const g = game();
    g.kept = [null, { item: "ITPO_HEALTH", name: "a" }, { item: "ITMW_SWORD", name: "b" }];
    g.wheel.press(); g.tick();
    const [x, y] = g.place(1), [x2, y2] = g.place(2);
    g.wheel.touch({ x, y, phase: "move" }); g.wheel.touch({ x, y, phase: "up" });
    assert.deepEqual([g.used, g.wheel.isOpen()], [[], true]);
    g.wheel.touch({ x, y, phase: "down" }); g.wheel.touch({ x: x2, y: y2, phase: "move" });
    assert.ok(g.texts().includes("b"), "the name in the middle");
    g.wheel.touch({ x: x2, y: y2, phase: "up" });
    assert.deepEqual(g.used, ["ITMW_SWORD"]);
});

test("everything is on the screen, names instead of pictures when the app or the scripts have none, pages of a full bag", () => {
    for (const how of [{}, { models: false }, { functions: false }]) {
        const g = game(how);
        g.kept = [{ item: "ITPO_HEALTH", name: "Esencja" }];
        for (let i = 0; i < 40; ++i) g.things.push(thing(`ITPO_${i}`, { category: POTION, useFunction: "X" }));
        g.wheel.press();
        const check = () => { for (const p of g.tick()) if (p.width !== undefined) assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.width <= 8192 && p.y + p.height <= 8192, JSON.stringify(p)); };
        check();
        assert.equal(g.tick().some(p => p.model === "ITPO_HEALTH.3DS"), !("models" in how) && !("functions" in how));
        if (how.models === false) assert.ok(g.texts().includes("Esencja") && g.texts().includes("x5"));
        g.tapPlace(1); check();
        assert.ok(g.texts().includes("1 / 3")); g.tap(">"); g.tap(">");
        assert.ok(g.texts().includes("3 / 3") && !g.texts().includes(">")); g.tap("<");
        assert.ok(g.texts().includes("2 / 3"));
    }
});

const external = (name, result, ...args) => [[name, T.FUNC, F.CONST | F.EXTERNAL | (result === T.VOID ? 0 : F.RETURN), args.length, -1, 0, result], ...args.map((t, i) => [`${name}.PAR${i}`, t, 0, 1, -1, -1, T.VOID])];
test("the functions of the scripts: how a thing looks, a spell for the hand", () => {
    const sc = new Script([...external("CONCATSTRINGS", T.STRING, T.STRING, T.STRING), ...external("INTTOSTRING", T.STRING, T.INT), ...external("NPC_GETINVITEM", T.INT, T.INSTANCE, T.INT), ...external("AI_READYSPELL", T.VOID, T.INSTANCE, T.INT, T.INT)], () => 0, new Uint8Array(0));
    assert.equal(wheelScript(sc), "", "no items, no functions");
    const c = createCompiler(sc);
    let r = c.compile([{ name: "GAME.D", text: `class C_NPC { var int id; };
        class C_ITEM { var string visual; var int material; var int spell; var int inv_rotx; var int inv_roty; var int inv_rotz; };
        instance ItRu_Fire(C_ITEM) { visual = "ItRu_Fire.3DS"; material = 3; spell = 17; inv_rotx = -45; inv_rotz = 90; }; var C_ITEM item; var C_NPC hero;` }], { merge: "error" });
    assert.ok(r.ok, r.error);
    r = c.compile([{ name: "UNION.D", text: wheelScript(sc) }], { merge: "error" });
    assert.ok(r.ok, r.error);
    assert.equal(wheelScript(sc), "", "only once");
    const cast = [], rune = sc.find("ITRU_FIRE").index; let has = true;
    const m = machine(sc, { CONCATSTRINGS: (a, b) => (a || "") + (b || ""), INTTOSTRING: n => String(n | 0), AI_READYSPELL: (who, spell, mana) => { cast.push([spell, mana]); },
        NPC_GETINVITEM(who, index) { if (!has) return -1; m.setInstance("ITEM", m.create(sc.sym(index).name)); return index; } });
    assert.equal(m.call("UNION_ITEM_LOOK", rune), "3|-45|0|90|ItRu_Fire.3DS");
    assert.deepEqual([m.call("UNION_READY_SPELL", rune), cast], [1, [[17, 1]]]);
    has = false;
    assert.deepEqual([m.call("UNION_ITEM_LOOK", rune), m.call("UNION_READY_SPELL", rune), cast.length], ["", 0, 1]);
});
