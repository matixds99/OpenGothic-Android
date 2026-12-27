// The pages of the options with long names (mods/union/lib/menupage.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createMenuPage } = require("../../mods/union/lib/menupage.js");

const page = (width = 2576, height = 1185, letter = 100) => createMenuPage({ size: () => ({ width, height }), textSize: t => ({ width: t.length * letter, height: 400 }) });
const row = (label, more = {}, i = 0) => ({ type: "choice", label, names: "Nie|Tak", text: "Tak", value: 1, y: 1638 + i * 639, height: 639, selected: false, enabled: true, ...more });
const LONG = "Natychmiastowa regeneracja mikstur (Rekomendowane 'Nie')";
const textsOf = p => p.items.filter(i => i.text !== undefined);

test("a page whose names fit stays as the game draws it", () => {
    assert.equal(page().draw({ rows: [row("Napisy"), row("Muzyka", { type: "slider" })] }), null);
    assert.equal(page().draw({ rows: [row(LONG, { type: "button" })] }), null, "a button has the whole width");
    assert.equal(page(0, 0).draw({ rows: [row(LONG)] }), null, "no screen yet");
});

test("the whole name is there, before the control, and nothing leaves its row", () => {
    for (const [w, h, letter] of [[2576, 1185, 100], [1600, 1200, 160], [2576, 1185, 260], [1280, 720, 700]]) {
        const r = row(LONG), p = page(w, h, letter).draw({ rows: [r] }), all = textsOf(p), name = all.filter(i => i.x < 900);
        assert.equal(name.map(i => i.text).join(" "), LONG);
        assert.ok(name.length <= 2);
        const box = Math.min(...p.items.filter(i => i.fill && i.x > 1000).map(i => i.x));
        for (const i of name) assert.ok(i.x + i.text.length * letter * i.scale <= box, `${w} ${letter}`);
        for (const i of all) assert.ok(i.y >= r.y - 1 && i.y + 400 * i.scale <= r.y + r.height + 1);
        for (const i of p.items) assert.ok(i.x >= 0 && i.x + (i.width || 0) <= 8192);
    }
});

test("a switch, a list, a slider and a key", () => {
    const rows = [row(LONG), row("B", { value: 0, text: "Nie" }, 1), row("C", { names: "Mało|Średnio|Bardzo dużo", text: "Średnio" }, 2), row("D", { type: "slider", value: 0.5, names: "" }, 3), row("E", { type: "key", text: "LSHIFT", names: "" }, 4), row("Dalej", { type: "button", selected: true }, 5)];
    const p = page().draw({ rows, texts: ["Opis"], hint: "Wskazówka" }), at = t => textsOf(p).filter(i => i.text === t);
    assert.ok(at("Tak")[0].x < at("Nie")[0].x, "the block of a switch that is on is at the right, its name at the left");
    assert.equal(at("<").length, 1);
    assert.ok(at("<")[0].x < p.control.middle && at(">")[0].x > p.control.middle);
    assert.equal(at("LSHIFT")[0].x, p.control.x);
    const bar = p.items.find(i => i.fill && Math.abs(i.x - p.control.x) < 1 && Math.abs(i.width - p.control.width / 2) < 5);
    assert.ok(bar, "half of the slider is full");
    assert.ok(at("Dalej")[0].color !== at("E")[0].color);
    assert.ok(at("Opis")[0].y > rows[5].y + 639 && at("Wskazówka")[0].y > at("Opis")[0].y, "under the rows");
    const full = page().draw({ rows: Array.from({ length: 9 }, (_, i) => row(LONG, {}, i)), texts: ["Opis"] });
    assert.ok(textsOf(full).find(i => i.text === "Opis").y < 1638, "no room there: under the title");
});
