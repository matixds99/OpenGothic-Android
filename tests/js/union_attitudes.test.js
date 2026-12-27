// The attitude of new characters (mods/union/lib/attitudes.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createAttitudes } = require("../../mods/union/lib/attitudes.js");

/// a world with a table of the guilds: bandits (9) and dementors (11) are hostile, the citizens (3) neutral, novices (5) friendly
function game(store = {}) {
    const TABLE = { 3: 2, 5: 3, 9: 0, 11: 0, 30: 0 }, all = new Map(), logs = [], calls = [];
    const hero = { id: 0xFFFFFFFF, isPlayer: true };
    const g = { all, logs, calls, store, hero };
    g.attitudes = createAttitudes({
        byId: id => all.get(id) || null, around: () => [...all.values()], hero: () => hero, humans: () => 21, log: t => logs.push(t),
        saved: { get: (k, d) => k in store ? store[k] : d, set: (k, v) => { store[k] = v; } },
        call(name, c) { assert.equal(name, "UNION_GUILD_ATTITUDE"); calls.push(c.id); c.perm = c.temp = -1; g.attitudes.set(c); return null; }
    });
    g.npc = (id, guild, perm = -1, temp = perm) => {
        const c = { id, guild, perm, temp, x: 0, y: 0, z: 0, dead: false, guildAttitude: () => TABLE[guild],
            permAttitude: () => c.perm !== -1 ? c.perm : TABLE[guild], attitude: () => c.temp !== -1 ? c.temp : c.permAttitude() };
        return c;
    };
    /// as the game does: the script of the instance, then the place in the world
    g.insert = (id, guild, says) => { const c = g.npc(id, guild); if (says !== undefined) { c.perm = says; g.attitudes.set(c); c.temp = says; g.attitudes.set(c); } c.x = 100 * id; all.set(id, c); return c; };
    g.order = (c, a) => { c.perm = c.temp = a; g.attitudes.set(c); };
    return g;
}

test("what the script of the instance says is dropped when the character is in the world, a later order is not", () => {
    const g = game(), boss = g.insert(1, 11, 2), calm = g.insert(2, 9, 2), wolf = g.insert(3, 30);
    assert.equal(boss.attitude(g.hero), 2);
    g.order(calm, 2);                       // the start of the world, before the first frame
    g.attitudes.frame();
    assert.deepEqual([boss, calm, wolf].map(c => c.attitude(g.hero)), [0, 2, 0]);
    g.order(boss, 2);                       // a quest
    g.attitudes.frame(); g.attitudes.frame();
    assert.equal(boss.attitude(g.hero), 2);
    assert.deepEqual(g.calls, [1]);
    // the next ones, one that has no place in the world, the hero, nobody
    const late = g.insert(4, 9, 3); g.insert(5, 9, 2); g.all.delete(5);
    for (const c of [{ ...g.hero, x: 0, y: 0, z: 0 }, null, undefined, 7]) g.attitudes.set(c);
    g.attitudes.frame();
    assert.equal(late.attitude(g.hero), 0);
    assert.deepEqual(g.calls, [1, 4]);
    assert.equal(g.logs.length, 1);
});

test("a savegame of an older version is put in order once for every world", () => {
    const g = game(), old = (id, guild, a) => { const c = g.npc(id, guild, a); c.x = 100; g.all.set(id, c); return c; };
    const bandits = [1, 2, 3, 4, 5, 6].map(id => old(id, 9, 2)), citizen = old(7, 3, 2), friend = old(8, 9, 3), fights = old(9, 9, 2), dead = old(10, 9, 2), beast = old(11, 30, 2);
    fights.temp = 0; dead.dead = true;
    g.attitudes.enter("NewWorld.zen");
    assert.deepEqual(g.calls, [1, 2, 3, 4, 5, 6]);
    assert.ok(bandits.every(c => c.attitude(g.hero) === 0));
    assert.deepEqual([citizen, friend, fights, dead, beast].map(c => c.perm), [2, 3, 2, 2, 2]);
    g.order(bandits[0], 2);
    g.attitudes.enter("NEWWORLD.ZEN");
    assert.equal(bandits[0].attitude(g.hero), 2);
    assert.deepEqual(g.store.attitudes, ["NEWWORLD.ZEN"]);
});

test("a game whose scripts do not do so keeps the few that a quest has made neutral", () => {
    const g = game();
    for (let i = 1; i <= 20; ++i) { const c = g.npc(i, 9, i <= 6 ? 2 : -1); c.x = 1; g.all.set(i, c); }
    g.attitudes.enter("OLDWORLD.ZEN");
    assert.deepEqual(g.calls, []);
    const few = game();
    for (let i = 1; i <= 4; ++i) { const c = few.npc(i, 9, 2); c.x = 1; few.all.set(i, c); }
    few.attitudes.enter("OLDWORLD.ZEN");
    assert.deepEqual(few.calls, []);
});
