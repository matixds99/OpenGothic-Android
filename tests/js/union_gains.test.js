// "+2 Siła" after a potion or a book (mods/union/lib/gains.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createGains } = require("../../mods/union/lib/gains.js");

function make(language = "pl") {
    const said = [], watches = {}, s = { said, watches, own: { stamina: 120, intellect: 10 }, hero: { serial: 1, strength: 40, dexterity: 30, maxMana: 100, maxHealth: 200, mana: 5, health: 50 } };
    s.gains = createGains({ hero: () => s.hero, more: () => ({ ...s.own }), watch: (n, fn) => { watches[n] = fn; return true; }, say: t => said.push(t), language: () => language });
    s.ticks = n => { for (let i = 0; i < n; ++i) s.gains.tick(16); };
    s.ticks(1);
    return s;
}

test("what a thing gives for good is said once", () => {
    const s = make();
    s.hero.strength += 2; s.gains.used(); s.ticks(100);
    assert.deepEqual(s.said, ["+2 Siła"]);
    s.hero.maxMana += 2; s.hero.mana += 50; s.gains.used(); s.ticks(5);
    s.own.intellect += 3; s.ticks(100);
    assert.deepEqual(s.said, ["+2 Siła", "+2 Mana", "+3 Inteligencja"], "a plugin may be a little late");
    s.hero.health += 50; s.gains.used(); s.ticks(100);
    assert.equal(s.said.length, 3, "a potion that only heals has its own numbers");
});

test("two things at once, and the English names", () => {
    const s = make("en");
    s.hero.dexterity += 1; s.gains.used(); s.ticks(3);
    s.hero.dexterity += 1; s.gains.used(); s.ticks(100);
    assert.deepEqual(s.said, ["+1 Dexterity", "+1 Dexterity"]);
});

test("nothing without a use, after a loss, for another hero, or when the scripts say it themselves", () => {
    const s = make();
    s.hero.strength += 10; s.ticks(100);
    s.hero.strength -= 10; s.gains.used(); s.ticks(100);
    s.watches.PrintScreen(["Siła + 5", -1, -1, "FONT", 2]); s.hero.strength += 5; s.gains.used(); s.ticks(100);
    s.hero = { ...s.hero, serial: 2, strength: 99 }; s.gains.used(); s.ticks(100);
    assert.deepEqual(s.said, []);
    s.watches.Print(["Zdrowie odnowione: 15"]); s.hero.strength += 5; s.gains.used(); s.ticks(5);
    assert.deepEqual(s.said, ["+5 Siła"], "another number is another thing");
    s.gains.newGame(); s.hero = null; s.ticks(2); s.gains.used();
});

test("the log shows the experience and the learning points that the hero gets", () => {
    const log = [], h = { serial: 1, strength: 1, dexterity: 1, maxMana: 1, maxHealth: 1, experience: 100, learningPoints: 5 };
    const gains = createGains({ hero: () => h, more: () => ({}), watch: () => true, say() { }, language: () => "pl", log: t => log.push(t) }), ticks = () => { for (let i = 0; i < 30; ++i) gains.tick(16); };
    ticks();
    h.experience += 2500; h.learningPoints += 3; ticks();
    h.learningPoints -= 5; ticks();
    h.serial = 2; h.experience += 100; ticks();
    assert.deepEqual(log, ["the hero gets 2500 experience (2600) and 3 learning points (8)"]);
});
