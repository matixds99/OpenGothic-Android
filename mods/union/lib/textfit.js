// The texts that a plugin puts into its windows, with the letters of this game: they grow with the screen, the ones of the original engine do
// not, so what fits there lies on the frame or on the next line here. Only places and sizes, the drawing is in views.js
"use strict";

const VIRTUAL = 8192, LEAST = 0.5;       // the units of a window; how small a text may be
// a column of labels before a column of values ("Level: 5"): where it begins at the left (the frame of a window has its pictures there), how far it
// may move to its values, the free place before them, the texts of one line, and how small all of them get for the longest one
const LABELS = 1220, MOVES = 900, BEFORE = 200, LINE = 40, TOGETHER = 0.8;

/// The labels before a column of values, which a plugin puts so that all of them end at the same place (it has asked for the width of each
/// one). With the larger letters of this game the long ones lie on the frame of the window: then the whole column moves to its values, and
/// is a little smaller; only the ones that are still too long are smaller than the others. Nothing changes when all of them begin inside
function labels(texts, p) {
    if (p.width >= VIRTUAL * 0.95) return texts;
    const beside = t => texts.filter(o => o !== t && Math.abs((o.own || o).y - t.own.y) < LINE);
    // the first text of its line, a value may have another one after it
    const group = texts.filter(t => t.own !== undefined && !beside(t).some(o => (o.own || o).x < t.own.x)).map(t => {
        const end = t.own.x + t.own.width, next = beside(t).filter(o => o.x > end).reduce((m, o) => Math.min(m, o.x), Infinity);
        return { t, end, next };
    }).filter(l => l.next !== Infinity && Math.abs(l.t.own.x + l.t.own.width / 2 - VIRTUAL / 2) > 8);
    if (group.length < 2 || group.every(l => l.t.own.x >= LABELS)) return texts;
    const move = Math.max(0, Math.min(MOVES, ...group.map(l => l.next - BEFORE - l.end)));
    const fits = l => Math.max(LEAST, Math.min(1, (l.end + move - LABELS) / Math.max(1, l.t.own.width)));
    const all = Math.max(TOGETHER, Math.min(...group.map(fits)));
    const moved = new Map(group.map(l => {
        const { own } = l.t, scale = Math.min(all, fits(l));
        return [l.t, { ...l.t, x: l.end + move - own.width * scale, y: own.y + own.height * (1 - scale) / 2, scale }];
    }));
    return texts.map(t => moved.get(t) || t);
}

/// The messages of a plugin one under another on the whole screen: it counts with the height of the letters of the original. With the larger
/// ones of this game the next line lies on the one before ("New log entry" and its topic): it goes down as much as it has to
function lines(texts, p, heightOf) {
    if (p.width < VIRTUAL * 0.95) return texts;
    const timed = texts.filter(t => t.until !== 0).sort((a, b) => a.y - b.y);
    if (timed.length < 2) return texts;
    const moved = new Map(), ends = [];
    for (const t of timed) {
        const height = heightOf(t) * VIRTUAL / Math.max(1, p.height);
        const above = ends.filter(e => Math.abs(e.x - t.x) < LINE && e.font === t.font && e.from < t.y).reduce((m, e) => Math.max(m, e.end), -Infinity);
        const y = above > t.y && above - t.y < height ? above : t.y;
        if (y !== t.y) moved.set(t, { ...t, y });
        ends.push({ x: t.x, font: t.font, from: t.y, end: y + height });
    }
    return moved.size === 0 ? texts : texts.map(t => moved.get(t) || t);
}

exports.labels = labels;
exports.lines = lines;
