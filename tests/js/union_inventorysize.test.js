// The page "Rozmiar ekwipunku": the size of the windows of the inventory (mods/union/lib/inventorysize.js)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createInventorySize } = require("../../mods/union/lib/inventorysize.js");
const NORMAL = { columns: 3, rows: 6, slot: 1, info: 1, infoHeight: 1, text: 1 };

function page(kept = {}, answer = true) {
    const sizes = [], size = createInventorySize({ layout: s => { sizes.push(s); return answer; }, value: (section, key) => section === "Union" && kept[key] !== undefined ? kept[key] : null,
        set: values => { for (const [k, v] of Object.entries(values)) if (v === undefined) delete kept[k]; else kept[k] = v; } });
    return { size, sizes, kept, last: () => sizes[sizes.length - 1], row: id => size.view("pl").rows.find(r => r.id === id) };
}

test("without a choice the game has its own size", () => {
    const p = page();
    assert.equal(p.size.apply(), true);
    assert.deepEqual(p.last(), NORMAL);
    const v = p.size.view("pl");
    assert.equal(v.title, "Rozmiar ekwipunku");
    for (const r of v.rows.filter(r => r.type === "choice")) assert.ok(r.value >= 0 && r.items[r.value] === (r.id === "columns" ? "3" : r.id === "rows" ? "6" : "100%"), r.id);
    assert.equal(p.size.view("en").title, "Size of the inventory");
    assert.equal(p.size.view("de").title, "Size of the inventory");
});

test("a choice is kept and used at once, the button brings the normal size back", () => {
    const p = page();
    p.size.change("columns", p.row("columns").items.indexOf("5"));
    p.size.change("slot", p.row("slot").items.indexOf("80%"));
    assert.deepEqual(p.last(), { ...NORMAL, columns: 5, slot: 0.8 });
    assert.deepEqual(p.kept, { iInventoryColumns: 5, iInventorySlot: 80 });
    assert.equal(p.row("slot").items[p.row("slot").value], "80%");
    p.size.change("reset");
    assert.deepEqual(p.kept, {});
    assert.deepEqual(p.last(), NORMAL);
    const n = p.sizes.length;
    p.size.change("columns", 99); p.size.change("something", 1);
    assert.equal(p.sizes.length, n);
});

test("a wrong value in the settings, a program that cannot do it", () => {
    assert.deepEqual((p => { p.size.apply(); return p.last(); })(page({ iInventoryColumns: "40", iInventoryRows: "x", iInventorySlot: "83" })), { ...NORMAL, columns: 6, slot: 0.8 });
    assert.equal(page({}, false).size.apply(), false);
});
