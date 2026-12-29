// The maps of the scripts (mods/union/lib/maps.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { placeOfMap } = require("../../mods/union/lib/maps.js");

const near = (a, b) => assert.ok(Math.abs(a - b) < 1, `${a} is not ${b}`);
const PHONE = { width: 2400, height: 1080 }, NONE = { left: 0, top: 0, right: 0, bottom: 0 };
/// width / height in pixels
const shape = (r, s) => r.width * s.width / (r.height * s.height);

test("a map has the shape of its land and is whole on the screen", () => {
    const land = { left: -28000, top: 50500, right: 95500, bottom: -42500 }, r = placeOfMap(land, PHONE);
    assert.ok(Math.abs(shape(r, PHONE) - 123500 / 93000) < 0.001);
    assert.deepEqual([r.y, r.height], [0, 8192]);
    near(r.x * 2 + r.width, 8192);
    const high = { width: 1080, height: 2400 }, h = placeOfMap(land, high);
    assert.deepEqual([h.x, h.width], [0, 8192]);
    assert.ok(h.height < 8192 && Math.abs(shape(h, high) - 123500 / 93000) < 0.001);
    near(h.y * 2 + h.height, 8192);
});

test("without the corners of the world it is as on the screen of the original", () => {
    for (const map of [NONE, { ...NONE, right: 5 }, { left: 0, top: 10, right: 90000, bottom: 0 }, { left: NaN, top: 1, right: 2, bottom: 3 }]) assert.ok(Math.abs(shape(placeOfMap(map, PHONE), PHONE) - 4 / 3) < 0.001);
    const old = placeOfMap(NONE, { width: 800, height: 600 });
    for (const [k, v] of Object.entries({ x: 0, y: 0, width: 8192, height: 8192 })) near(old[k], v);
    near(old.arrow * 600 / 8192, 16);
});
