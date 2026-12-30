// What the plugins keep with the characters goes into the savegame: mods/union/lib/remembered.js calls Archive and Unarchive of the class of the plugin
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createRemembered, difference, together } = require("../../mods/union/lib/remembered.js");

const OWN = 0x20000000, NAME = { vars: 0x500, points: 0x510 };
const archive = { vtable: 0x100, npc: [0x9000, 0x9001], others: [0x9002, 0x9003] };

/// a plugin whose characters have ten numbers and one more. `slots`: the functions of the archiver, `loads` how often it was told that it is a savegame
function game(own = true) {
    const words = new Map(), defined = new Map(), fields = new Map(), kept = {}, log = [], now = { name: "A.ZEN", number: 1, loads: [] };
    let next = OWN, room = Infinity;
    for (let i = 0; i < 70; ++i) words.set(archive.vtable + i * 4, 0x7000 + i);
    const slot = i => defined.get(0x7000 + i);
    words.set(0x300 + 4, own ? 0x8000 : archive.npc[0]); words.set(0x300 + 8, own ? 0x8001 : archive.npc[1]);
    const union = {
        version: 6, u32: (a, v) => v === undefined ? words.get(a) || 0 : words.set(a, v | 0), u8() { }, u16() { }, str: a => Object.keys(NAME).find(k => NAME[k] === a) || "",
        ints: (a, n) => Array.from({ length: n }, (_, i) => words.get(a + i * 4) || 0), alloc: () => 0x10, define: (a, how, fn) => defined.set(a, fn),
        call(f, ptr, ar) {
            const f0 = fields.get(ptr);
            if (f === 0x8000) { slot(12)(ar, NAME.vars, f0, 40); slot(4)(ar, NAME.points, words.get(f0 + 40)); }
            else if (f === 0x8001) { slot(41)(ar, NAME.vars, f0, 40); slot(24)(ar, NAME.points, f0 + 40); now.loads.push([ptr, slot(64)()]); }
            else throw new Error("no such function");
            return 0;
        }
    };
    const make = () => { const p = next, f = p + 0x100; next += 0x1000; words.set(p, 0x300); fields.set(p, f); for (let i = 0; i < 11; ++i) words.set(f + i * 4, i === 3 ? 7 : 0); return p; };
    const people = new Map(), all = [];
    const objects = { newborn: () => own ? make() : 0, everyone: () => [...people].map(([c, p]) => [p, c]), isPainted: () => true, objectOf: c => people.get(c) };
    const savegame = { get: (k, d) => k in kept ? JSON.parse(kept[k]) : d, set(k, v) { const t = JSON.stringify(v); if (t.length > room) return false; kept[k] = t; return true; }, game: () => ({ number: now.number, loaded: true }) };
    const r = createRemembered({ union, archive, objects, savegame, everyone: () => all, worldName: () => now.name, textOf: () => "", setText() { }, log: t => log.push(t) });
    r.define();
    return {
        r, now, log, kept, limit: n => { room = n; }, all,
        meet(c) { if (!people.has(c)) { const p = make(); people.set(c, p); r.born(p, c); } return people.get(c); },
        number: (c, i, v) => v === undefined ? words.get(fields.get(people.get(c)) + i * 4) : words.set(fields.get(people.get(c)) + i * 4, v),
        /// another game or another world: the characters are new ones
        go(name, list, another = true) { now.name = name; if (another) ++now.number; people.clear(); all.length = 0; all.push(...list); }
    };
}
let serial = 0;
const npc = (instance, x, more = {}) => ({ serial: ++serial, valid: true, instance, x, y: 0, z: 0, dead: false, ...more });

test("numbers that are not as in a new character", () => {
    assert.equal(difference([0, 5, -7, 7], [0, 5, 0, 0]), "2:-7 3:7");
    assert.equal(difference([1, 0], [1, 0]), "");
    assert.deepEqual(together("2:-7 3:0", [0, 5, 0, 7], 4), [0, 5, -7, 0]);
    assert.deepEqual(together("", undefined, 2), [0, 0]);
    assert.deepEqual(together("9:1 x:y", undefined, 2), [0, 0]);
});

test("a boss has its values back after a savegame, also when the hero meets it later", () => {
    const g = game(), boss = npc("BOSS", 100), wolf = npc("WOLF", 0), hero = npc("PC_HERO", 0, { isPlayer: true });
    g.all.push(boss, wolf, hero);
    for (const c of g.all) g.meet(c);
    g.number(boss, 5, 12); g.number(boss, 3, 0); g.number(boss, 10, 44); g.number(hero, 1, 9);
    g.r.keep();
    // the wolf has nothing of its own
    assert.deepEqual(JSON.parse(g.kept["people A.ZEN"]), [["BOSS", 100, 0, 0, { vars: "3:0 5:c", points: 44 }, 0]]);
    const boss2 = npc("boss", 100), hero2 = npc("PC_HERO", 0, { isPlayer: true });
    g.go("a.zen", [npc("WOLF", 0), boss2, hero2]);
    g.meet(hero2);
    g.r.enter();
    assert.equal(g.number(hero2, 1), 9);
    // it is far, a second savegame does not lose it
    g.r.keep();
    g.meet(boss2);
    assert.deepEqual([g.number(boss2, 5), g.number(boss2, 3), g.number(boss2, 10)], [12, 0, 44]);
    const boss3 = npc("BOSS", 100);
    g.go("A.ZEN", [boss3, npc("PC_HERO", 0, { isPlayer: true })]);
    g.r.enter(); g.meet(boss3);
    assert.equal(g.number(boss3, 5), 12);
    // then the plugin does what it does after a savegame, once
    g.now.loads.length = 0; g.r.frame(); g.r.frame();
    assert.deepEqual(g.now.loads.map(l => l[1]), [1]);
});

test("what the scripts have written while the world was read stays", () => {
    const g = game(), boss = npc("BOSS", 0);
    g.all.push(boss); g.meet(boss); g.number(boss, 5, 12); g.number(boss, 6, 1); g.r.keep();
    const again = npc("BOSS", 0), name = g.now.name;
    g.go("", [again]); g.meet(again); g.number(again, 6, 99);
    g.now.name = name; g.r.enter();
    assert.deepEqual([g.number(again, 5), g.number(again, 6), g.number(again, 3)], [12, 99, 7]);
});

test("two of a kind: each has its own, the nearest; a dead one is not a living one; a new creature gets nothing", () => {
    const g = game(), a = npc("WOLF", 0), b = npc("WOLF", 1000), c = npc("WOLF", 2000, { dead: true });
    for (const [i, w] of [a, b, c].entries()) { g.all.push(w); g.meet(w); g.number(w, 5, i + 1); }
    g.r.keep();
    const a2 = npc("WOLF", 10), b2 = npc("WOLF", 5000), c2 = npc("WOLF", 1000, { dead: true });
    g.go("A.ZEN", [c2, b2, a2]); g.r.enter();
    for (const w of [a2, b2, c2]) g.meet(w);
    assert.deepEqual([a2, b2, c2].map(w => g.number(w, 5)), [1, 2, 3]);
    const late = npc("WOLF", 10); g.meet(late);
    assert.equal(g.number(late, 5), 0);
});

test("each world has its own, a new game nothing", () => {
    const g = game(), boss = npc("BOSS", 0);
    g.all.push(boss); g.meet(boss); g.number(boss, 5, 12); g.r.keep();
    const other = npc("BOSS", 0);
    g.go("B.ZEN", [other], false); g.r.enter(); g.meet(other);
    assert.equal(g.number(other, 5), 0);
    g.r.keep();
    const back = npc("BOSS", 0);
    g.go("A.ZEN", [back], false); g.r.enter(); g.meet(back);
    assert.equal(g.number(back, 5), 12);
    for (const k of Object.keys(g.kept)) delete g.kept[k];
    const fresh = npc("BOSS", 0);
    g.go("A.ZEN", [fresh]); g.r.enter(); g.meet(fresh);
    assert.equal(g.number(fresh, 5), 0);
});

test("no room: the dead ones are left out first, the savegame is made anyway", () => {
    const g = game(), alive = npc("BOSS", 0), dead = npc("WOLF", 0, { dead: true });
    for (const c of [alive, dead]) { g.all.push(c); g.meet(c); g.number(c, 5, 12); }
    g.limit(60); g.r.keep();
    assert.deepEqual(JSON.parse(g.kept["people A.ZEN"]).map(r => r[0]), ["BOSS"]);
    assert.ok(g.log.some(t => /no room/.test(t)));
});

test("a plugin without a class of its own, or an older program: nothing is kept", () => {
    const g = game(false), wolf = npc("WOLF", 0);
    g.all.push(wolf); g.meet(wolf); g.r.enter(); g.r.keep();
    assert.deepEqual(JSON.parse(g.kept["people A.ZEN"]), []);
    const old = createRemembered({ union: { version: 4 }, archive, objects: {}, savegame: {}, everyone: () => [], worldName: () => "A", textOf() { }, setText() { } });
    old.define(); old.born(1, wolf); old.enter(); old.keep(); old.frame();
    assert.equal(old.works(), false);
});
