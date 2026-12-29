// The bar of the experience in the window of the bars (mods/union/lib/xpbar.js with lib/barplace.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createBarPlaces } = require("../../mods/union/lib/barplace.js");
const { createXpBar, placeOfSetting } = require("../../mods/union/lib/xpbar.js");

const GAP = { x: 3400, y: 6900, width: 1300, height: 280 }, BLACK = 0xFF000000;
function make({ set = {}, kept = {}, able = true } = {}) {
    const s = { set, kept, able, plugin: true }, size = () => ({ width: 2400, height: 1080, gap: GAP }), textSize = t => ({ width: t.length * 25, height: 200 });
    s.hero = { valid: true, health: 400, maxHealth: 500, mana: 50, maxMana: 200, level: 31, experience: 260079, experienceNext: 272000, learningPoints: 11 };
    s.b = createBarPlaces({
        screen: { size, textSize, hasImage: () => true }, hero: () => s.hero, keep: { get: () => s.kept, set: a => { s.kept = JSON.parse(JSON.stringify(a)); s.x.apply(); } },
        stamina: { first: () => null, place: () => ({ x: 3600, y: 6200, width: 900, height: 220 }) }, scale: () => 1, able: () => s.able,
        xp: { place: () => s.plugin ? s.x.place() : null, parts: () => s.plugin ? s.x.parts() : null }
    });
    s.x = createXpBar({ display: { size, textSize }, player: () => s.hero, chosen: (section, key) => s.set[key], seen() { }, own: s.b.own });
    s.edit = () => s.b.tick(16, true);
    s.finger = (a, b = a) => { s.b.touch({ ...a, phase: "down" }); s.b.touch({ ...b, phase: "move" }); s.b.touch({ ...b, phase: "up" }); return s.edit(); };
    s.word = (list, t) => list.filter(p => p.text !== undefined && p.text.startsWith(t) && p.color !== BLACK && p.color !== 0xD9000000).at(-1);
    s.press = t => { const w = s.word(s.edit(), t); return s.finger({ x: w.x + 5, y: w.y + 5 }); };
    s.bar = list => list.find(p => p.image === "BAR_BACK_XP.TGA");
    s.now = () => { const l = s.x.tick(16); return { bar: s.bar(l), xp: s.word(l, String(s.hero.experience - 256000)), level: s.word(l, "LVL"), points: s.word(l, "LP") }; };
    s.move = (r, dx, dy) => s.finger({ x: r.x + 20, y: r.y + 20 }, { x: r.x + 20 + dx, y: r.y + 20 + dy });
    s.b.toggle(true);
    return s;
}

test("a finger moves the bar of the experience: its texts go with it, the bars of the game stay", () => {
    const s = make(), was = s.now();
    assert.ok(was.xp && was.level && was.points);
    s.press("POŁOŻENIE PASKA");
    s.move(was.bar, -2000, -5000);
    const now = s.now();
    for (const k of ["bar", "xp", "level", "points"]) assert.ok(Math.abs(now[k].x - was[k].x + 2000) < 2 && Math.abs(now[k].y - was[k].y + 5000) < 2, k);
    assert.deepEqual(Object.keys(s.kept).sort(), ["scale", "xp"]);
    assert.deepEqual([now.bar.width, now.bar.height], [was.bar.width, was.bar.height]);
    s.b.close();
    assert.deepEqual(s.b.tick(16, true), [], "the game goes on drawing the life and the mana itself");
    const top = make({ kept: { xp: { x: 1000, y: 0 } } }).now();
    assert.ok(top.xp.y >= top.bar.height, "at the top of the screen the text is under the bar");
});

test("the three texts have places and letters of their own", () => {
    const s = make(), was = s.now();
    s.press("POŁOŻENIE PODPISU");
    s.move(was.level, -1500, -3000);
    let now = s.now();
    assert.ok(Math.abs(now.level.x - was.level.x + 1500) < 2 && Math.abs(now.level.y - was.level.y + 3000) < 2);
    assert.deepEqual([now.bar, now.xp, now.points], [was.bar, was.xp, was.points]);
    s.hero.level = 100;
    const wide = s.now().level;
    assert.ok(Math.abs(wide.x + wide.text.length * 12.5 * wide.scale - now.level.x - now.level.text.length * 12.5 * now.level.scale) < 2, "kept by its middle");
    s.hero.level = 31;
    s.press("ROZMIAR PODPISU"); s.finger({ x: was.points.x + 5, y: was.points.y + 5 }); s.press("+");
    now = s.now();
    assert.ok(Math.abs(now.points.scale / was.points.scale - 1.05) < 0.01 && now.xp.scale === was.xp.scale);
    s.finger({ x: 60, y: 60 }); s.press("+");
    now = s.now();
    assert.ok(Math.abs(now.xp.scale / was.xp.scale - 1.05) < 0.01, "all of them after a tap beside");
    assert.ok(Math.abs(now.xp.y + 200 * now.xp.scale - was.xp.y - 200 * was.xp.scale) < 2, "it stays over its bar");
    s.press("ROZMIAR PODPISU"); s.press("WSZYSTKO DOMYŚLNE");
    assert.deepEqual([s.kept, s.now()], [{}, was]);
});

test("the size of the bar, a step back", () => {
    const s = make(), was = s.now();
    s.press("ROZMIAR PASKA");
    s.finger({ x: was.bar.x + 20, y: was.bar.y + 20 });
    const wider = s.edit().find(p => p.text === "+");
    s.finger({ x: wider.x + 5, y: wider.y + 5 });
    const now = s.now();
    assert.ok(Math.abs(now.bar.width / was.bar.width - 1.05) < 0.01 && Math.abs(now.bar.x + now.bar.width / 2 - was.bar.x - was.bar.width / 2) < 2);
    assert.deepEqual([Object.keys(s.kept).sort(), now.xp.scale], [["scale", "xp"], was.xp.scale]);
    s.press("COFNIJ");
    assert.deepEqual([s.kept, s.now()], [{}, was]);
});

test("a level that the settings have put beside the bar stays there", () => {
    const s = make({ set: { xpPosY: 4000 } }), was = s.now();
    s.press("POŁOŻENIE PASKA");
    s.move(was.bar, 0, -3000);
    const now = s.now();
    assert.ok(Math.abs(now.bar.y - 1000) < 2);
    assert.deepEqual([now.level, now.points], [was.level, was.points]);
});

test("the setting that was changed last counts", () => {
    assert.deepEqual([placeOfSetting("union_xp_bar.xpPosY"), placeOfSetting("UNION_XP_BAR.LEVELTEXT"), placeOfSetting("OTHER.XPPOSX"), placeOfSetting("X")], [[["xp"], ["x", "y"]], null, null, null]);
    const s = make({ kept: { xp: { x: 1000, y: 1000, width: 2000, height: 300 }, "xp text": { x: 500, y: 500, height: 300 }, mana: { x: 1, y: 2 } } });
    s.b.forget(...placeOfSetting("UNION_XP_BAR.XPPOSX"));
    s.b.forget(...placeOfSetting("UNION_XP_BAR.TEXTSIZEPERCENT"));
    assert.deepEqual([s.kept.xp, s.kept["xp text"], s.kept.mana], [{ width: 2000, height: 300 }, { x: 500, y: 500 }, { x: 1, y: 2 }]);
    s.b.forget(...placeOfSetting("UNION_XP_BAR.XPSIZEY"));
    assert.equal(s.kept.xp, undefined);
});

test("without the plugin, or while it is hidden, the window has no bar of the experience", () => {
    const s = make({ kept: { xp: { x: 1000, y: 1000 } } });
    s.plugin = false;
    assert.equal(s.bar(s.edit()), undefined);
    s.press("POŁOŻENIE PASKA"); s.press("DOMYŚLNE");
    assert.deepEqual(s.kept, {});
    s.plugin = true; s.set.enableHideMode = 1; s.x.key();
    assert.equal(s.bar(s.edit()), undefined);
    const other = make({ kept: { xp: { x: 1000, y: 1000 } }, able: false });
    assert.equal(other.now().bar.y, GAP.y);
});
