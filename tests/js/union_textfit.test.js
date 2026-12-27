// The labels and the messages of the plugins with the larger letters of the game (mods/union/lib/textfit.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { labels, lines } = require("../../mods/union/lib/textfit.js");

const WINDOW = { x: 2348, y: 212, width: 3496, height: 7768 }, SCREEN = { x: 0, y: 0, width: 8192, height: 8192 };
const END = 3646, VALUE = 5000;
/// a label that ends at the column END, as the statistics of New Balance put it, and its value
const row = (text, width, y) => [{ text, x: END - width, y, scale: 1, until: 0, own: { x: END - width, y, width, height: 200 } }, { text: "0", x: VALUE, y, scale: 1, until: 0 }];
const heading = { text: "- Postac -", x: 3096, y: 100, scale: 1, until: 0, own: { x: 3096, y: 100, width: 2000, height: 200 } };

test("labels that fit stay where the plugin has put them", () => {
    const texts = [heading, ...row("Glory:", 900, 500), ...row("Level:", 1200, 800)];
    assert.equal(labels(texts, WINDOW), texts);
    const wide = [...row("A long one:", 3600, 500), ...row("Level:", 1200, 800)];
    assert.equal(labels(wide, SCREEN), wide, "only a window has a frame");
});

test("long labels: the column moves to its values, only the too long ones are much smaller; headings and values stay", () => {
    const texts = [heading, ...row("Level:", 1200, 500), ...row("Odpornosc na trucizne (poziom):", 5000, 800)];
    // a value that the plugin has measured too, with its color after it ("5  green")
    texts[2].own = { x: VALUE, y: 500, width: 100, height: 200 };
    texts.push({ text: "green", x: 5400, y: 500, scale: 1, until: 0 });
    const [head, short, v1, long, v2] = labels(texts, WINDOW);
    assert.equal(head, heading);
    assert.deepEqual([v1, v2], [texts[2], texts[4]]);
    const end = t => t.x + t.own.width * t.scale;
    assert.ok(Math.abs(end(short) - end(long)) < 1, "both end at the same place");
    assert.ok(end(short) > END && end(short) <= VALUE - 200);
    assert.ok(long.x >= 1219, "not on the frame");
    assert.equal(short.scale, 0.8);
    assert.ok(long.scale < 0.8 && long.scale >= 0.5);
    assert.ok(long.y > 800 && long.y < 900, "in the middle of its line");
});

test("messages one under another do not lie on each other", () => {
    const at = (text, y, more = {}) => ({ text, x: 200, y, font: "F20", until: 9, ...more });
    const texts = [at("Wodny Krag", 2640), at("Nowy wpis w dzienniku!", 2400), at("+50", 3200, { font: "F10" }), at("a window", 2500, { until: 0 }), at("far", 2500, { x: 6000 })];
    const moved = lines(texts, SCREEN, () => 340);
    assert.deepEqual(moved.map(t => t.y), [2740, 2400, 3200, 2500, 2500]);
    assert.equal(lines(texts, SCREEN, () => 200), texts, "small letters");
    assert.equal(lines(texts, WINDOW, () => 340), texts);
    const same = [at("a", 2400), at("b", 2400)];
    assert.equal(lines(same, SCREEN, () => 340), same, "the plugin writes one over the other itself");
});
