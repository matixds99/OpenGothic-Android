// The bars of the hero where the player wants them, with their texts (mods/union/lib/barplace.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createBarPlaces } = require("../../mods/union/lib/barplace.js");

const GAP = { x: 3400, y: 6900, width: 1300, height: 280 };
function make(o = {}) {
    const s = { kept: {}, given: [], stamina: { value: 120, max: 120, image: "BAR_STAMINA.TGA" }, state: {}, hero: { valid: true, health: 400, maxHealth: 500, mana: 50, maxMana: 200 }, texts: true, off: false, able: true, scale: 1, closed: 0, ...o };
    Object.defineProperty(s.hero, "compatibilityState", { get: () => s.state });
    s.b = createBarPlaces({
        screen: { size: () => ({ width: 2400, height: 1080, gap: GAP }), textSize: t => ({ width: t.length * 50, height: 200 }), hasImage: () => true }, hero: () => s.hero, language: () => "pl",
        keep: { get: () => s.kept, set: a => { s.kept = JSON.parse(JSON.stringify(a)); } }, stamina: { first: () => s.stamina, place: () => ({ x: 3600, y: 6200, width: 900, height: 220 }) },
        caption: b => s.texts ? `${b.id}: ${b.value}/${b.max}` : "", more: e => { if (s.more) s.more(e); }, scale: () => s.scale, off: () => s.off, able: () => s.able, close: s.old ? null : () => { ++s.closed; }
    });
    s.hud = s.b.hud({ configure: c => s.given.push(c), other: 7 });
    s.tick = (free = true) => s.b.tick(16, free);
    s.finger = (a, b = a) => { s.b.touch({ ...a, phase: "down" }); s.b.touch({ ...b, phase: "move" }); s.b.touch({ ...b, phase: "up" }); return s.tick(); };
    s.word = (list, t) => list.filter(p => p.text !== undefined && p.text.startsWith(t)).at(-1);
    s.bar = (list, image) => { const i = list.findIndex(p => p.image === image); return i < 0 ? null : list[i - 1]; };
    s.mode = t => { s.b.toggle(true); s.press(t); };
    s.tap = r => s.finger({ x: r.x + 5, y: r.y + 5 });
    s.sign = (sign, n = 0) => { const at = s.tick().filter(p => p.text === sign && p.color !== 0xD9000000)[n]; return s.finger({ x: at.x + 2, y: at.y + 2 }); };
    s.press = t => { const w = s.word(s.tick(), t); return s.finger({ x: w.x + 5, y: w.y + 5 }); };
    return s;
}

test("nothing has been moved: the game draws its bars, a plugin says itself whether they are there", () => {
    const s = make();
    assert.deepEqual([s.tick(), s.given, s.hud.other], [[], [], 7]);
    s.hud.configure({ barValues: 1 }); s.hud.configure({ hideBars: false }); s.hud.configure({ hideBars: true, labels: 1 });
    assert.deepEqual(s.given, [{ barValues: 1 }, { hideBars: false }, { hideBars: true, labels: 1 }]);
    assert.equal(s.b.stamina.own(), null);
});

test("the window: the bars are at the places of the game with their texts over them, a finger moves one", () => {
    const s = make();
    s.b.toggle(true);
    assert.deepEqual([s.b.isOpen(), s.given], [true, [{ hideBars: true }]]);
    const list = s.tick(), life = s.bar(list, "BAR_HEALTH.TGA"), mana = s.bar(list, "BAR_MANA.TGA"), text = s.word(list, "health");
    assert.ok(Math.abs(life.x + life.width - GAP.x) < 1 && life.y === GAP.y && mana.x === GAP.x + GAP.width && life.width === mana.width);
    assert.ok(text.y + 200 * text.scale <= life.y && Math.abs(text.x + text.text.length * 25 * text.scale - life.x - life.width / 2) < 1, "over its middle, as in the plugin");
    assert.equal(s.word(list, "mana").scale, text.scale, "the same letters");
    s.finger({ x: life.x + 100, y: life.y + 100 }, { x: 500, y: 1000 });
    assert.deepEqual(s.kept, {}, "nothing moves before the player has said what he changes");
    s.press("POŁOŻENIE PASKA");
    const after = s.finger({ x: life.x + 100, y: life.y + 100 }, { x: 500, y: 1000 }), now = s.bar(after, "BAR_HEALTH.TGA");
    assert.deepEqual([Math.round(now.x), now.y, now.width], [400, 900, life.width]);
    assert.ok(s.word(after, "health").y < 900, "the text goes with it");
    assert.deepEqual(s.kept, { health: { x: 400, y: 900 }, scale: 1 }, "its size is not touched");
    s.press("GOTOWE");
    assert.equal(s.b.isOpen(), false);
    const game = s.tick();
    assert.deepEqual([s.bar(game, "BAR_HEALTH.TGA").x, s.bar(game, "BAR_MANA.TGA").x], [400, GAP.x + GAP.width], "the other one stays, drawn by the mod too");
    assert.equal(s.bar(game, "BAR_STAMINA.TGA"), null, "the stamina has its own part");
    assert.equal(game.some(p => p.text === "GOTOWE"), false);
    s.hud.configure({ hideBars: false, barValues: 1 });
    assert.deepEqual(s.given.at(-1), { hideBars: true, barValues: 1 }, "a plugin cannot bring the old ones back");
});

test("the four buttons: each one changes only its own thing", () => {
    const s = make(), of = image => s.bar(s.tick(), image);
    s.mode("POŁOŻENIE PASKA");
    let t = s.word(s.tick(), "stamina");
    s.finger({ x: t.x + 20, y: t.y + 5 }, { x: 900, y: 900 });
    const bar = of("BAR_STAMINA.TGA");
    assert.equal(s.kept["stamina text"], undefined, "a text does not move with the button of the bars");
    s.press("POŁOŻENIE PODPISU");
    const mana = of("BAR_MANA.TGA");
    s.finger({ x: mana.x + mana.width - 5, y: mana.y + mana.height - 5 }, { x: 900, y: 900 });
    assert.equal(s.kept.mana, undefined, "and a bar not with the one of the texts");
    assert.deepEqual(of("BAR_STAMINA.TGA"), bar);
    s.press("ROZMIAR PASKA");
    const before = JSON.stringify(s.kept), life = of("BAR_HEALTH.TGA");
    s.finger({ x: life.x + 5, y: life.y + 5 }, { x: 900, y: 900 });
    assert.equal(JSON.stringify(s.kept), before, "a finger moves nothing while the size is changed");
    s.press("ROZMIAR PASKA");
    assert.equal(s.tick().some(p => p.text === "SZEROKOŚĆ"), false, "a second tap lets it go");
});

test("a text has a place of its own: its middle stays while the numbers change", () => {
    const s = make();
    s.mode("POŁOŻENIE PODPISU");
    const t = s.word(s.tick(), "mana");
    s.finger({ x: t.x + 20, y: t.y + 20 }, { x: 1020, y: 1020 });
    const kept = s.kept["mana text"], bar = s.bar(s.tick(), "BAR_MANA.TGA");
    assert.deepEqual([bar.x, bar.y, kept.y, kept.height, s.kept.mana], [GAP.x + GAP.width, GAP.y, 1000, undefined, undefined]);
    s.hero.mana = 5;
    const now = s.word(s.tick(), "mana");
    assert.ok(Math.abs(now.x + now.text.length * 25 * now.scale - kept.x) < 1);
    s.texts = false;
    assert.equal(s.word(s.tick(), "mana"), undefined, "the texts are off in the options");
});

test("the size of the bars: all of them or the one that was tapped, the width and the height, the place and the letters stay", () => {
    const s = make(), of = image => s.bar(s.tick(), image);
    s.mode("ROZMIAR PASKA");
    const life = of("BAR_HEALTH.TGA"), text = s.word(s.tick(), "health").scale;
    s.sign("+");
    const wide = of("BAR_HEALTH.TGA");
    assert.deepEqual([wide.width, wide.height], [Math.round(life.width * 1.05), Math.round(life.height)]);
    assert.ok(Math.abs(wide.x + wide.width / 2 - life.x - life.width / 2) < 2, "around its middle");
    assert.deepEqual([Object.keys(s.kept).sort(), s.word(s.tick(), "health").scale], [["health", "mana", "scale", "stamina"], text]);
    s.tap(of("BAR_STAMINA.TGA"));
    s.sign("+", 1);
    assert.deepEqual([s.kept.stamina.height, s.kept.health.height, s.kept.stamina.x], [231, GAP.height, undefined]);
    for (let i = 0; i < 80; ++i) { s.sign("-"); s.sign("-", 1); }
    assert.deepEqual([s.kept.stamina.width, s.kept.stamina.height], [500, 60]);
    for (let i = 0; i < 80; ++i) { s.sign("+"); s.sign("+", 1); }
    assert.deepEqual([s.kept.stamina.width, s.kept.stamina.height, s.kept.health.width], [6000, 900, wide.width]);
    assert.deepEqual([s.b.stamina.own().width, s.b.stamina.own().x >= 0], [6000, true]);
    // a button that is held goes on by itself, one step back undoes all of it
    const was = JSON.stringify(s.kept), minus = s.tick().find(p => p.text === "-"), at = { x: minus.x + 2, y: minus.y + 2 };
    s.b.touch({ ...at, phase: "down" });
    for (let i = 0; i < 60; ++i) s.tick();
    s.b.touch({ ...at, phase: "up" }); s.tick();
    assert.ok(s.kept.stamina.width < 6000 / 1.3);
    s.press("COFNIJ");
    assert.equal(JSON.stringify(s.kept), was);
});

test("the size of the texts: it stays over its bar, one with a place stays around its middle", () => {
    const s = make();
    s.mode("ROZMIAR PODPISU");
    const t = s.word(s.tick(), "health");
    s.tap(t); s.sign("+");
    const now = s.word(s.tick(), "health"), bar = s.bar(s.tick(), "BAR_HEALTH.TGA");
    assert.ok(Math.abs(now.scale / t.scale / 1.05 - 1) < 0.01 && now.y + 200 * now.scale <= bar.y);
    assert.deepEqual([Object.keys(s.kept), bar.y], [["health text", "scale"], GAP.y]);
    s.finger({ x: 100, y: 100 }); s.sign("-");
    assert.deepEqual(Object.keys(s.kept).sort(), ["health text", "mana text", "scale", "stamina text"], "all of them after a tap beside");
});

test("a step back, and the default of what is changed now or of all", () => {
    const s = make(), of = image => s.bar(s.tick(), image);
    s.mode("POŁOŻENIE PASKA");
    let p = of("BAR_HEALTH.TGA");
    s.finger({ x: p.x + 5, y: p.y + 5 }, { x: -900, y: 9000 });
    assert.deepEqual([s.kept.health.x, s.kept.health.y], [0, 8192 - GAP.height], "it stays on the screen");
    s.press("COFNIJ");
    assert.deepEqual([s.kept, of("BAR_HEALTH.TGA").y], [{}, GAP.y]);
    s.press("COFNIJ");
    p = of("BAR_STAMINA.TGA");
    s.finger({ x: p.x + 5, y: p.y + 5 }, { x: 1005, y: GAP.y + 10 });
    assert.equal(s.kept.stamina.y, GAP.y, "the edge of the life catches it");
    s.press("ROZMIAR PASKA"); s.sign("+"); s.press("DOMYŚLNE");
    assert.deepEqual([Object.keys(s.kept).sort(), s.kept.stamina.width, s.kept.stamina.y], [["scale", "stamina"], undefined, GAP.y], "the places stay");
    s.press("COFNIJ");
    assert.equal(s.kept.stamina.width, 945);
    s.press("POŁOŻENIE PASKA"); s.press("DOMYŚLNE");
    assert.deepEqual([s.kept.stamina.x, s.kept.stamina.width], [undefined, 945], "the sizes stay");
    s.press("POŁOŻENIE PASKA"); s.press("WSZYSTKO DOMYŚLNE");
    assert.deepEqual([s.kept, s.b.stamina.own()], [{}, null]);
    s.b.close();
    assert.deepEqual([s.tick(), s.given.at(-1)], [[], { hideBars: false }]);
});

test("a bar that lies on a button: a tap is for the button, a finger that moves takes the bar", () => {
    const s = make();
    s.mode("POŁOŻENIE PASKA");
    const p = s.bar(s.tick(), "BAR_STAMINA.TGA"), done = s.word(s.tick(), "GOTOWE");
    s.finger({ x: p.x + 5, y: p.y + 5 }, { x: done.x - 100, y: done.y - 40 });
    const at = { x: done.x + 5, y: done.y + 5 };
    s.finger(at, { x: at.x, y: at.y + 1500 });
    assert.ok(s.b.isOpen() && s.kept.stamina.y > done.y + 1000);
    s.press("COFNIJ"); s.finger(at);
    assert.equal(s.b.isOpen(), false);
});

test("under water the air is in the place of the mana, more of a spell lies on the life", () => {
    const seen = [], s = make({ kept: { health: { x: 100, y: 100, width: 2000, height: 300 } }, state: { diving: true, diveElapsedMs: 10000, diveLimitMs: 30000 }, more: e => { seen.push([e.bars[0].id, e.bars[0].inner.x]); } });
    const list = s.tick(), air = list.findIndex(p => p.image === "BAR_MISC.TGA");
    assert.equal(s.bar(list, "BAR_MANA.TGA"), null);
    assert.ok(Math.abs(list[air].width / (list[air - 1].width * 0.9) - 2 / 3) < 0.001);
    assert.equal(s.word(list, "breath").text, "breath: 20/30");
    assert.deepEqual(seen.map(e => e[0]), ["health", "breath"]);
    assert.equal(seen[0][1], 200);
});

test("the row of the options: an app that can close the menu does it, else the window opens when the game goes on", () => {
    const s = make(), row = s.b.row("pl");
    assert.equal(row[0], "Ustawienie pasków");
    s.b.ask();
    assert.deepEqual([s.closed, s.tick(false).length, s.b.isOpen()], [1, 0, false]);
    s.tick();
    assert.equal(s.b.isOpen(), true);
    const old = make({ old: true });
    old.b.ask();
    assert.notEqual(old.b.row("pl")[1], row[1], "it says what to do");
    old.tick();
    assert.deepEqual([old.b.isOpen(), old.b.row("pl")[1]], [true, row[1]]);
    s.hero.dead = true; s.tick();
    assert.equal(s.b.isOpen(), false);
    assert.equal(s.b.toggle(true) && s.b.isOpen(), false);
});

test("strange things that were kept, the plugin is off, no bars at all", () => {
    for (const kept of [null, 5, { health: "x" }, { health: { x: 1 } }, { mana: { x: NaN, y: 1, height: 1 } }]) { const s = make({ kept }); assert.deepEqual([s.tick(), s.given], [[], []]); }
    const kept = { health: { x: 100, y: 100, width: 2000, height: 300 } }, s = make({ kept });
    assert.equal(s.tick().length > 0, true);
    s.off = true;
    assert.deepEqual(s.tick(), []);
    s.off = false; s.able = false;
    assert.deepEqual([s.tick(), s.given.at(-1)], [[], { hideBars: false }], "without the plugin the game has its bars again");
    s.able = true; s.hero.talking = true;
    assert.deepEqual(s.tick(), []);
    s.b.touch({ x: 1, y: 1, phase: "down" });
    assert.equal(s.b.close(), false);
});
