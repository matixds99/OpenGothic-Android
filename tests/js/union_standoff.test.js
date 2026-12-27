// A character that hangs in a fight gets new orders (mods/union/lib/standoff.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createStandoff } = require("../../mods/union/lib/standoff.js");

function game() {
    const goblin = { serial: 2, id: 2, name: "Goblin", state: "ZS_MM_ATTACK", x: 100, y: 0, z: 0, health: 75, weaponState: 1, animation: () => [["S_FISTRUN", 10]] };
    const man = { serial: 1, id: 1, name: "Cavalorn", state: "ZS_ATTACK", x: 0, y: 0, z: 0, health: 400, weaponState: 2, target: goblin, anims: [["S_1HRUN", 0]], animation() { return this.anims; } };
    goblin.target = man;
    const g = { man, goblin, near: [man], now: 10000, calls: [], log: [], run(ms) { for (let t = 0; t < ms; t += 100) { g.now += 100; g.each && g.each(); g.s.frame(); } return g.calls.splice(0); } };
    g.s = createStandoff({ nearby: () => g.near, moveOf: () => ({ move: 1, steps: 0, at: g.now - 3000 }), reachOf: () => 165, script: (name, c) => g.calls.push([name, c.name]), log: t => g.log.push(t), clock: () => g.now });
    return g;
}

test("who stands in a fight for four seconds gets new orders, and the log tells what it was doing", () => {
    const g = game();
    assert.deepEqual(g.run(3500), []);
    assert.deepEqual(g.run(1500), [["UNION_NEW_ORDERS", "Cavalorn"]]);
    assert.match(g.log[0], /Cavalorn has stood for 4 s in ZS_ATTACK: target Goblin \(health 75\), 100 cm away .*reach 165, weapon state 2, animations S_1HRUN, last move run 3 s ago/);
    assert.deepEqual(g.run(3000), [], "not in every frame");
    assert.equal(g.run(1500).length, 1);
});

test("who moves, strikes, has another state or a dead target is left alone", () => {
    for (const [what, set] of [["walks", g => g.each = () => g.man.x += 10], ["strikes", g => { let n = 0; g.each = () => g.man.anims = [[++n % 20 < 5 ? "S_1HATTACK" : "S_1HRUN", 0]]; }], ["talks", g => g.man.state = "ZS_TALK"],
        ["the target is dead", g => g.goblin.dead = true], ["no target", g => g.man.target = null], ["dead", g => g.man.dead = true], ["the hero", g => g.man.isPlayer = true]]) {
        const g = game();
        set(g);
        assert.deepEqual(g.run(12000), [], what);
    }
});

test("a pause is not a stand", () => {
    const g = game();
    g.run(3000);
    g.now += 60000;
    assert.deepEqual(g.run(3000), []);
});
