// The pages of the options with long names (a new game of New Balance: "Natychmiastowa regeneracja mikstur (Rekomendowane 'Nie')"). The game gives
// the name of an option the left half of the screen and cuts the rest. When a name has no room there, the page is drawn here: the controls at the
// right edge, the name has all the room before them and takes two lines when it has to. The other pages stay as the game draws them.
"use strict";

const FONT = "FONT_OLD_20_WHITE.TGA", ALL = 8192;
const NORMAL = 0xFFDDD6C6, CHOSEN = 0xFFFFE08A, OFF = 0xFF808080, GOLD = 0xF2D1A857, GOLD_SOFT = 0x8CD1A857, PLATE = 0xD1050810, PLATE_ON = 0xEB574014,
    KNOB = 0xFFFFEB9E, KNOB_OFF = 0xFF575C6B, LINE = 0x4799A3B3;
const LEFT = 0.10 * ALL, X = 0.69 * ALL, WIDTH = 0.22 * ALL, RIGHT = 0.916 * ALL;
const ROOM = 0.375 * ALL;               // of a name, as the game draws it
const MOST = 0.56, LEAST = 0.27;        // the height of the letters, of a row: at the most, and in two lines at the least
const SMALLER = 0.84;                   // the letters beside the ones of the game

/// `size()`, `textSize(text, font)` of the object `screen` of the game
function createMenuPage({ size, textSize }) {
    const measure = text => textSize(text, FONT);

    /// a name in one line, smaller when that is enough, or in two
    function lines(label, wide, high, scale) {
        const m = measure(label), k = wide / (m.width * scale);
        if (k >= 0.74) return { scale: scale * Math.min(1, k), lines: [label] };
        const words = label.split(" ");
        for (let part = Math.min(0.45, scale * m.height / high); ; part -= 0.02) {
            const s = high * Math.max(part, LEAST) / m.height, fits = t => measure(t).width * s <= wide;
            let n = words.length;
            while (n > 1 && !fits(words.slice(0, n).join(" "))) --n;
            const two = [words.slice(0, n).join(" "), words.slice(n).join(" ")].filter(t => t !== "");
            if (part > LEAST && !(two.every(fits) && part * two.length <= 0.92)) continue;
            // still too long: as small as it has to be
            return { scale: s * Math.min(1, wide / (Math.max(...two.map(t => measure(t).width)) * s)), lines: two };
        }
    }

    /// {title, rows: [{type, label, text, names, value, y, height, selected, enabled}], texts, hint} of menu:paint -> {items, control}, null: the game draws it
    function draw({ rows, texts = [], hint = "" }) {
        const { width, height } = size();
        if (!(width > 0 && height > 0)) return null;
        // how big the game makes a name: its scale of the menu beside the one of screen.draw, and never higher than 0.8 of the row
        const game = 0.95 * Math.min(width / 1000, height / 540) / Math.min(width / 800, height / 600);
        const tooLong = r => { const m = measure(r.label); return m.width * Math.min(game, r.height * 0.8 / m.height) > ROOM; };
        if (!rows.some(r => r.type !== "button" && tooLong(r))) return null;

        const items = [], px = ALL / width, py = ALL / height, thin = Math.max(1, Math.round(height / 540));
        const fill = (x, y, w, h, color) => items.push({ fill: true, x, y, width: w + px * 0.05, height: h + py * 0.05, color });
        const text = (t, x, middle, scale, color) => items.push({ text: t, font: FONT, x, y: middle - measure(t).height * scale / 2, scale, color });
        const widthOf = (t, scale) => measure(t).width * scale;
        const box = (x, y, w, h, border, body, t = thin) => {
            const a = t * px, b = t * py;
            fill(x, y, w, h, body);
            fill(x, y, w, b, border); fill(x, y + h - b, w, b, border); fill(x, y, a, h, border); fill(x + w - a, y, a, h, border);
        };
        const middleText = (t, middle, high) => { const m = measure(t), s = Math.min(high / m.height, 0.9 * ALL / m.width); text(t, (ALL - m.width * s) / 2, middle, s, NORMAL); };

        // the letters of a row, and the control of a choice. A switch is as wide as its names want; with long ones it is a box with arrows, as
        // the lists are. All the boxes of a page are alike, so their middle is the same for the finger
        const letters = r => Math.min(game * SMALLER, r.height * MOST / measure("Ag").height);
        const choice = r => {
            const names = r.names ? r.names.split("|") : [], widest = Math.max(0, ...names.map(n => widthOf(n, letters(r)))), half = Math.max(0.0525 * ALL, widest + 130);
            return { isSwitch: names.length === 2 && half * 2 <= 0.17 * ALL, half, widest };
        };
        const lists = rows.filter(r => r.type === "choice").map(choice).filter(c => !c.isSwitch);
        const list = Math.max(0.13 * ALL, Math.min(0.28 * ALL, Math.max(0, ...lists.map(c => c.widest)) + 900));

        for (const r of rows) {
            const middle = r.y + r.height / 2, color = !r.enabled ? OFF : r.selected ? CHOSEN : NORMAL;
            const scale = letters(r);
            if (r.type === "button") {
                const w = widthOf(r.label, scale), x = (ALL - w) / 2;
                text(r.label, x, middle, scale, color);
                if (r.selected && r.enabled) for (const at of [x - 700, x + w + 200]) fill(at, middle - thin * py / 2, 500, thin * py, GOLD);
                continue;
            }
            const { isSwitch, half } = choice(r), wide = isSwitch ? half * 2 : list, from = r.type === "choice" ? RIGHT - wide : X;

            const name = lines(r.label, from - 200 - LEFT, r.height, scale), step = measure("Ag").height * name.scale;
            name.lines.forEach((t, i) => text(t, LEFT, middle + (i - (name.lines.length - 1) / 2) * step, name.scale, color));

            if (r.type === "slider") {
                const v = Math.max(0, Math.min(1, r.value)), h = Math.max(5 * py, r.height * 0.13), k = r.height * 0.42;
                fill(X, middle - h / 2 - py, WIDTH, h + 2 * py, PLATE);
                fill(X, middle - h / 2, WIDTH * v, h, GOLD);
                fill(X + WIDTH * v - k * px / py / 6, middle - k / 2, k * px / py / 3, k, KNOB);
            } else if (r.type === "key") {
                const s = Math.min(scale, WIDTH / Math.max(1, measure(r.text).width));
                text(r.text, X, middle, s, color);
            } else if (isSwitch) {
                // a plate with a block that slides: the block covers one half, the name of the value is in the other one
                const on = r.value > 0, h = r.height * 0.56, a = 3 * thin * px, b = 3 * thin * py;
                box(from, middle - h / 2, wide, h, on ? GOLD : GOLD_SOFT, on ? PLATE_ON : PLATE);
                fill(on ? from + half : from + a, middle - h / 2 + b, half - a, h - 2 * b, on ? KNOB : KNOB_OFF);
                text(r.text, (on ? from : from + half) + (half - widthOf(r.text, scale)) / 2, middle, scale, color);
            } else {
                const h = r.height * 0.62, s = Math.min(scale, (wide - 500) / Math.max(1, measure(r.text).width));
                box(from, middle - h / 2, wide, h, GOLD_SOFT, PLATE);
                text(r.text, from + (wide - widthOf(r.text, s)) / 2, middle, s, color);
                text("<", from + 90, middle, scale, color);
                text(">", from + wide - 90 - widthOf(">", scale), middle, scale, color);
            }
            fill(LEFT, r.y + r.height - py / 2, RIGHT - LEFT, thin * py / 2, LINE);
        }

        // what the page says beside its options: under the title when the rows take the whole screen, else under the rows. And the chosen one
        if (rows.length >= 8) { if (texts.length > 0) middleText(texts[0], 0.180 * ALL, 210); }
        else {
            let y = rows[rows.length - 1].y + rows[rows.length - 1].height + 330;
            for (const t of texts) { if (y > 0.885 * ALL) break; middleText(t, y, 250); y += 340; }
        }
        if (hint !== "") middleText(hint, 0.917 * ALL, 240);
        // a tap on a choice: on its left half the value before, a switch changes anyway
        return { items, control: { x: X, width: WIDTH, middle: RIGHT - list / 2 } };
    }

    return { draw };
}

module.exports = { createMenuPage };
