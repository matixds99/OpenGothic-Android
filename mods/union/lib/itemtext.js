// What Union_Adv_Inventory writes in the inventory: the comparison with the weapon that is worn, the columns of the history, the name at the
// slot. The game says where the places are (inventory:item, inventory:paint), see lib/inventory.js.
"use strict";

const NF = 2, FF = 4;                                       // ITEM_KAT_*: weapons in the hand, bows and crossbows
const BETTER = 0x73FF73, WORSE = 0xFF7359;
const PLATE = 0x9E030405, TIP = 0xB8000000;

/// The numbers of the thing beside the ones of the weapon of the same kind that the hero wears: `mark` and `color` of a row. The weapon, or null
function compare(e) {
    const worn = (e.category & NF) !== 0 ? e.melee : (e.category & FF) !== 0 ? e.ranged : null;
    if (!worn || worn.instance === e.instance) return null;
    e.rows.slice(0, -1).forEach(row => {                     // the last row is the price
        const same = row.text === "" ? undefined : worn.rows.slice(0, -1).find(r => r.text === row.text);
        const more = same === undefined ? 0 : row.value - same.value;
        if (more === 0) return;
        // a larger number is not better when the weapon asks for it
        const asked = row.value !== e.damage && e.conditions.some(c => c > 0 && c === row.value);
        row.mark = more > 0 ? ` (+${more})` : ` (${more})`;
        row.color = (more > 0) !== asked ? BETTER : WORSE;
    });
    return worn;
}

const LETTERS = Object.fromEntries("ąa ćc ęe łl ńn óo śs źz żz äa öo üu ßs áa ée íi úu ýy čc ďd ěe ňn řr šs ťt ůu žz".split(" ").map(p => [p[0], p[1]]));
/// The letters that a keyboard of a phone has: "Żółta" is found by "zolta"
const plain = text => [...text.toLowerCase()].map(c => LETTERS[c] || c).join("");

const solid = color => (0xFF000000 | color) >>> 0;

/// `columns`: [[{text, color}]], in the place of the description
function drawColumns({ look, pixels, area, sizeOf, write, fit }, e, columns) {
    const rows = Math.max(0, ...columns.map(c => c.length));
    if (rows === 0) return;
    look();
    const r = pixels(e.info), letters = sizeOf("0", e.textScale).h;
    const pad = Math.max(4, Math.floor(r.h / 24)), wide = Math.floor((r.w - pad) / columns.length);
    // as many rows as fit with letters that can still be read
    const least = Math.max(8, Math.floor(letters * 2 / 3)), show = Math.min(rows, Math.max(1, Math.floor((r.h - 2 * pad) / Math.floor(least * 5 / 4))));
    const row = Math.min(Math.floor((r.h - 2 * pad) / show), Math.floor(letters * 5 / 4));
    e.items.push({ fill: true, color: PLATE, ...area(r.x, r.y, r.w, r.h) });
    columns.forEach((c, at) => c.slice(0, show).forEach((l, i) => {
        if (l.text === "") return;
        write(e.items, l.text, r.x + pad + at * wide, r.y + pad + (i + 1) * row - Math.floor(row / 5), fit(l.text, wide - pad, Math.floor(row * 4 / 5), e.textScale), solid(l.color), null);
    }));
}

/// the name of the thing under its slot
function drawTip({ look, pixels, area, sizeOf, write, fit, clamp, view }, e, color) {
    look();
    const r = pixels(e.slot), scale = fit(e.name, r.w * 3, r.h, e.textScale), s = sizeOf(e.name, scale), pad = Math.max(2, Math.floor(s.h / 4));
    const w = s.w + 2 * pad, h = s.h + 2 * pad, x = clamp(r.x + Math.floor((r.w - w) / 2), 0, Math.max(0, view.width - w));
    const y = r.y + r.h + h > view.height ? r.y - h : r.y + r.h;
    e.items.push({ fill: true, color: TIP, ...area(x, y, w, h) });
    write(e.items, e.name, x + pad, y + pad + s.h, scale, solid(color), null);
}

exports.compare = compare;
exports.plain = plain;
exports.drawColumns = drawColumns;
exports.drawTip = drawTip;
