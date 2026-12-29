// The numbers of the bars, the bar over the name and the cross of the aim (mods/union/lib/bars.js).
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { createBars } = require(path.join(__dirname, "..", "..", "mods", "union", "lib", "bars.js"));

const W = 1280, H = 720, X = 8192 / W, Y = 8192 / H;
// a letter is 8 x 16 pixels
const screen = { size: () => ({ width: W, height: H, gap: null }), textSize: (t, font, k = 1) => ({ width: Math.floor(8 * k) * t.length * X, height: Math.floor(16 * k) * Y }) };
const symbols = { NAME_BONUS_HP: "Life:", NAME_BONUS_HP_PERC: "Life in %:", NAME_BONUS_MANA: "Mana:", NAME_BONUS_HP_FULL: "" };
const make = (more = {}) => { const given = [], b = createBars({ screen, symbol: n => n in symbols ? { value: null, text: symbols[n] } : null, ...more }); return { b, given, hud: b.hud({ configure: o => given.push(o), refreshLabels: () => 7 }) }; };
const rect = (x, y, w, h) => ({ x: x * X, y: y * Y, width: w * X, height: h * Y });
const bar = (id, x, y, w, h, value, max) => ({ id, ...rect(x, y, w, h), inner: rect(x + 10, y + 5, w - 20, h - 10), value, max });
const picture = (layout, bars, more = {}) => ({ layout, bars, selected: null, freeGap: true, textScale: 1, numbers: false, items: [], ...more });
// what is drawn, in whole pixels as the game cuts them
const px = i => ({ x: Math.floor(i.x / X), y: Math.floor(i.y / Y), ...(i.width === undefined ? {} : { w: Math.floor(i.width / X), h: Math.floor(i.height / Y) }) });
const words = items => items.filter(i => i.text !== undefined && i.color === 0xFFFFFFFF);
const two = () => [bar("health", 340, 600, 200, 30, 40, 100), bar("mana", 740, 600, 200, 30, 5, 20)];

test("nothing is drawn until a plugin asks for it, the options go on to the game", () => {
    const { b, hud, given } = make();
    let e = picture("screen", two()); b.bars(e);
    assert.deepEqual([e.items, e.numbers], [[], false]);
    hud.configure({ active: true, barValues: 0, labels: true });
    e = picture("screen", two()); b.bars(e);
    assert.deepEqual([e.items, e.numbers, given, hud.refreshLabels()], [[], false, [{ active: true, barValues: 0, labels: true }], 7]);
});

test("the numbers over the bars, beside them and in them", () => {
    const { b, hud } = make();
    const at = (mode, layout, more) => { hud.configure({ barValues: mode }); const e = picture(layout, two(), more); b.bars(e); assert.equal(e.numbers, true); return words(e.items).map(i => [i.text, px(i).x, px(i).y]); };
    // 6 letters of 8 pixels: 48 wide, the line is 4 pixels over the bar
    assert.deepEqual(at(1, "screen"), [["40/100", 416, 580], ["5/20", 824, 580]]);
    assert.deepEqual(at(3, "screen"), [["40/100", 416, 607], ["5/20", 824, 607]]);
    // the touch interface: bigger letters, 2 pixels over the bar; beside only with a place
    assert.deepEqual(at(1, "touch"), [["40/100", 410, 578], ["5/20", 820, 578]]);
    assert.deepEqual(at(2, "touch"), [["40/100", 544, 605], ["5/20", 696, 605]]);
    assert.deepEqual(at(2, "touch", { freeGap: false }), at(1, "touch"));
});

test("a number in a low bar gets smaller", () => {
    const { b, hud } = make();
    hud.configure({ barValues: 3 });
    const e = picture("screen", [bar("health", 10, 690, 200, 12, 40, 100)]); b.bars(e);
    assert.ok(Math.abs(e.items[0].scale - 9 / 16) < 1e-9);
});

test("the names of the bars, the breath", () => {
    const { b, hud } = make();
    hud.configure({ barValues: 3, barNames: ["Zdrowie", "Mana", "Powietrze"] });
    const e = picture("touch", [two()[0], bar("breath", 740, 600, 200, 30, 12, 30)]); b.bars(e);
    assert.deepEqual(words(e.items).map(i => i.text), ["Zdrowie: 40/100", "Powietrze: 12/30"]);
});

test("what the selected thing gives back", () => {
    const { b, hud } = make();
    hud.configure({ recovery: true });
    const thing = (texts, more = {}) => ({ category: 128, usable: true, texts, ...more });
    const more = (selected, health = 40) => { const e = picture("bag", [bar("health", 10, 10, 220, 30, health, 100), bar("mana", 10, 50, 220, 30, 5, 20)], { selected }); b.bars(e); assert.equal(e.numbers, false); return e.items.map(i => [i.image, px(i).x, px(i).w]); };
    assert.deepEqual(more(thing([{ text: "Life:", value: 20 }])), [["BAR_HEALTH.TGA", 100, 40]]);
    assert.deepEqual(more(thing([{ text: "Life in %:", value: 90 }])), [["BAR_HEALTH.TGA", 100, 120]]);         // not more than all of it
    assert.deepEqual(more(thing([{ text: "Life:", value: 20 }, { text: "Mana:", value: 5 }]), 100), [["BAR_MANA.TGA", 70, 50]]);
    assert.deepEqual([more(thing([{ text: "", value: 20 }])), more(thing([{ text: "Life:", value: 20 }], { category: 2 })), more(thing([{ text: "Life:", value: 20 }], { usable: false })), more(null)], [[], [], [], []]);
});

const focus = (more = {}) => ({ kind: "npc", npc: { name: "Diego" }, at: { x: 640 * X, y: 300 * Y, height: 16 * Y }, bar: bar("health", 540, 10, 200, 30, 50, 80), textScale: 1, numbers: false, items: [], ...more });

test("the health stands over the name and stays on the screen", () => {
    const { b, hud } = make();
    hud.configure({ barValues: 1, focusBar: true });
    const e = focus(); b.focus(e);
    // the name is 16 high, its third is between it and the bar
    assert.deepEqual([px({ ...e.bar, x: e.bar.x + 0.01, y: e.bar.y + 0.01 }).y, e.numbers, words(e.items).map(i => i.text)], [249, true, ["50/80"]]);
    const top = focus({ at: { x: 5 * X, y: 3 * Y, height: 16 * Y } }); b.focus(top);
    assert.deepEqual([Math.round(top.bar.x / X), Math.round(top.at.y / Y), Math.round(top.bar.y / Y)], [0, 71, 20]);
    const thing = focus({ kind: "item", bar: null }); b.focus(thing);
    assert.deepEqual([thing.items, thing.at.y], [[], 300 * Y]);
});

test("the icons at the bar and behind the name, the thin bar", () => {
    const { b, hud } = make();
    let e = focus({ barPart: 0.5, barIcons: [{ image: "A.TGA", color: 0x112233, text: "7" }], nameIcons: [{ image: "LABEL_MONEY.TGA", color: 0xF1C40F }] }); b.focus(e);
    assert.deepEqual(e.items.filter(i => i.image).map(i => [i.image, px(i).x, px(i).y, px(i).w, px(i).h]), [["BAR_MISC.TGA", 540, 37, 100, 7], ["A.TGA", 745, 17, 16, 16], ["LABEL_MONEY.TGA", 662, 286, 12, 12]]);
    assert.deepEqual([e.items.find(i => i.image === "A.TGA").color, e.numbers, words(e.items).map(i => i.text)], [0xFF112233, false, ["7"]]);
    hud.configure({ focusValues: 0, barValues: 3 });
    e = focus({ barIcons: [{ image: "A.TGA" }, { image: "B.TGA" }] }); b.focus(e);
    assert.deepEqual(e.items.map(i => [i.image, px(i).x, px(i).y]), [["A.TGA", 621, 44], ["B.TGA", 642, 44]]);
});

test("an older program tells no places and draws it itself", () => {
    const { b, hud } = make();
    hud.configure({ barValues: 1, focusBar: true });
    const e = { kind: "npc", npc: { name: "Diego" }, nameIcons: [{ image: "X.TGA" }] }; b.focus(e);
    assert.deepEqual(e, { kind: "npc", npc: { name: "Diego" }, nameIcons: [{ image: "X.TGA" }] });
});

test("the middle of the screen of the one who aims", () => {
    let aims = false;
    const { b } = make({ aiming: () => aims }), given = [], rules = b.rules({ configure: o => given.push(o) });
    rules.configure({ freeAim: true, aimImage: "DOT.TGA", aimSize: 2 });
    assert.deepEqual([b.cross(), given.length], [[], 1]);
    aims = true;
    assert.deepEqual(b.cross().map(i => [i.image, ...Object.values(px(i))]), [["DOT.TGA", 604, 324, 72, 72]]);
    assert.ok(!("color" in b.cross()[0]));
    b.tint(0xFFFF0000); assert.equal(b.cross()[0].color, 0xFFFF0000);           // how far the string is drawn
    rules.configure({ aimImage: "" });
    assert.deepEqual(b.cross().map(i => [i.fill, ...Object.values(px(i))]), [[true, 628, 359, 24, 3], [true, 639, 348, 3, 24]]);
    assert.deepEqual(b.cross().map(i => i.color), [0xCCFF0000, 0xCCFF0000]);
    b.tint(0xFFFFFFFF); assert.equal(b.cross()[0].color, 0xCCFFFFFF);
    rules.configure({ freeAim: false });
    assert.deepEqual([b.cross(), b.rules(null)], [[], null]);
});
