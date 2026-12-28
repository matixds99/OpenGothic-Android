// The window of the statistics of New Balance on a phone (mods/union/lib/views.js, statwindow.js): larger, with larger letters
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createViews } = require("../../mods/union/lib/views.js");
const { createStatWindow } = require("../../mods/union/lib/statwindow.js");

/// the views with the window of the plugin (39x85% of the screen) and a page in it; every letter of `display` is 60x250 of the screen
function screenOf(name = "ASTMENU.TGA", sizes = { letters: 1.2, fill: true }) {
    const words = new Map(), fns = new Map(), texts = new Map();
    let next = 0x1000;
    const u32 = (a, v) => v === undefined ? words.get(a) || 0 : void words.set(a, v >>> 0);
    const fields = ["x", "y", "width", "height", "pixelX", "pixelY", "pixelWidth", "pixelHeight", "tint", "fontTint", "alpha", "blend", "owner", "texture", "typeface", "flags"];
    const names = ["baseCreate", "inputCreate", "baseDestroy", "inputDestroy", "create", "init", "createAt", "initAt", "destroy", "remove", "nax", "nay", "anx", "any", "setTransparency", "setBlend", "setColor", "getColor", "setFlags",
        "clearFlags", "hasFlag", "insertBack", "blit", "blitText", "drawItems", "insertItem", "removeItem", "top", "setPos", "move", "setSize", "getPos", "getSize", "getPixelPos", "getPixelSize", "setFont", "getFontName", "setFontColor",
        "fontY", "fontSize", "print", "printCX", "printCY", "printCXY", "printwin", "printTimed", "printTimedCX", "printTimedCY", "printTimedCXY", "clear"];
    const view = { size: 256, vtable: 1, inputVtable: 2, color: 3, screen: 4, functions: Object.fromEntries(names.map(n => [n, n])), ...Object.fromEntries(fields.map((n, i) => [n, 8 + i * 4])) };
    const union = { version: 5, u32, i32: a => u32(a) | 0, alloc: n => { const a = next; next += n; return a; }, define: (a, how, fn) => fns.set(a, fn) };
    const display = { size: () => ({ width: 1000, height: 1000 }), textSize: t => ({ width: 60 * t.length, height: 250 }) };
    const views = createViews({ union, view, text: a => texts.get(a), makeText() { }, display });
    views.define();
    if (sizes !== null) views.enlarge(() => sizes);
    const zs = t => { const a = 0x90000 + texts.size; texts.set(a, t); return a; }, f = (n, ...a) => fns.get(n)(...a), make = (...a) => { const p = union.alloc(256); f("createAt", p, ...a); return p; };
    const frame = make(2496, 614, 2496 + 3199, 614 + 6963), page = make(0, 0, 8191, 8191), root = u32(view.screen);
    f("insertBack", frame, zs(name)); f("insertBack", page, zs("ASTBACKINFO1.TGA"));
    f("insertItem", root, frame, 0); f("insertItem", frame, page, 0);
    return { f, zs, frame, page, root, views, draw() { f("insertItem", frame, page, 0); f("drawItems", root); const all = views.end ? views.end() : []; return { boxes: views.drawn(), all }; } };
}

test("the window is as high as the screen, the page and the texts grow with it", () => {
    const s = screenOf();
    const w = s.f("fontSize", s.page, s.zs("Mana:"));
    assert.equal(w, Math.round(5 * 60 * 1.2 * 8192 / 3200), "the plugin measures the larger letters, so its columns end at their place");
    s.f("print", s.page, 4000 - w, 4096, s.zs("Mana:"));
    const { boxes, all } = s.draw(), t = all.find(i => i.text === "Mana:"), k = 8192 / 6964;
    for (const b of boxes) assert.deepEqual([b.x, b.y, b.width, b.height].map(Math.round), [4096 - 1600 * k, 0, 3200 * k, 8192].map(Math.round));
    assert.ok(Math.abs(t.scale - 1.2 * k) < 1e-9);
    // the end of the text is where the plugin wants it, its middle in the line
    assert.ok(Math.abs(t.x + 300 * t.scale - (4096 - 1600 * k + 4000 / 8192 * 3200 * k)) < 3);
    assert.ok(Math.abs(t.y + 125 * t.scale - (4096 + 125 * k)) < 3);
});

test("without the settings and in the other windows nothing changes", () => {
    for (const s of [screenOf("ASTMENU.TGA", null), screenOf("SNC_STATISTIC.TGA")]) {
        const page = s.frame, w = s.f("fontSize", page, s.zs("Mana:"));
        assert.equal(w, Math.round(300 * 8192 / 3200));
        s.f("print", page, 1000, 4096, s.zs("Mana:"));
        const { boxes, all } = s.draw(), t = all.find(i => i.text === "Mana:");
        assert.deepEqual([boxes[0].x, boxes[0].y, boxes[0].width, boxes[0].height], [2496, 614, 3200, 6964]);
        assert.equal(t.scale, undefined);
    }
});

test("the page of the options: the normal size, a choice, back to the normal one", () => {
    const kept = {}, asked = [], page = createStatWindow({ value: (s, k) => { asked.push(k); return kept[k] === undefined ? null : kept[k]; }, set: v => Object.assign(kept, v) });
    assert.deepEqual([page.sizes().fill, page.sizes().letters], [true, 1.2]);
    page.sizes(); page.sizes();
    assert.equal(asked.length, 2, "the settings are looked for once");
    page.change("letters", 3); page.change("fill", false);
    assert.deepEqual([page.sizes().fill, page.sizes().letters], [false, 1.3]);
    assert.deepEqual(page.view("pl").rows.map(r => [r.id, r.value]), [["fill", false], ["letters", 3], ["reset", undefined]]);
    page.change("reset");
    assert.deepEqual([page.sizes().fill, page.sizes().letters], [true, 1.2]);
});
