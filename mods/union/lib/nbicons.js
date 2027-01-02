// The icons of the window "NB" (lib/nbwindow.js): this mod has no pictures of its own, so they are drawn of plates of one color. A shape says for a
// place of a square of 56 x 56 whether it belongs to it; the strips of it are found once.
"use strict";

const SIDE = 56, ROWS = 88, FINE = 0.5;
/// a thick line
const stroke = (x0, y0, x1, y1, wide) => (x, y) => {
    const dx = x1 - x0, dy = y1 - y0, at = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - x0 - at * dx, y - y0 - at * dy) <= wide / 2;
};
const disc = (cx, cy, r) => (x, y) => Math.hypot(x - cx, y - cy) <= r;
const ring = (cx, cy, r, wide) => (x, y) => Math.abs(Math.hypot(x - cx, y - cy) - r) <= wide / 2;
const box = (x0, y0, x1, y1) => (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
const any = (...all) => (x, y) => all.some(f => f(x, y));
const both = (...all) => (x, y) => all.every(f => f(x, y));
const not = f => (x, y) => !f(x, y);
/// a corner at (x, y), its sides go to the two other places
const triangle = (ax, ay, bx, by, cx, cy) => (x, y) => {
    const s = (px, py, qx, qy) => (x - qx) * (py - qy) - (px - qx) * (y - qy), d = [s(ax, ay, bx, by), s(bx, by, cx, cy), s(cx, cy, ax, ay)];
    return d.every(v => v >= 0) || d.every(v => v <= 0);
};

/// a limb, a neck, a tail: [x, y, half of its thickness] from joint to joint
const limb = (...joints) => {
    const parts = joints.slice(1).map(([x1, y1, r1], i) => {
        const [x0, y0, r0] = joints[i], dx = x1 - x0, dy = y1 - y0, all = dx * dx + dy * dy;
        return (x, y) => { const at = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / all)); return Math.hypot(x - x0 - at * dx, y - y0 - at * dy) <= r0 + (r1 - r0) * at; };
    });
    return any(...parts);
};
/// any shape with straight sides
const polygon = (...p) => (x, y) => {
    let inside = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) inside = !inside;
    return inside;
};
const mirrored = f => (x, y) => f(x, y) || f(SIDE - x, y);
const without = (f, ...holes) => both(f, not(any(...holes)));
const flame = (x, y, s) => any(disc(x, y, 3.2 * s), polygon([x - 3.1 * s, y - 0.8 * s], [x + 1.2 * s, y - 9 * s], [x + 3.1 * s, y - 0.6 * s]));

const sword = (x, y, s) => any(polygon([x - 2.6 * s, y + 24 * s], [x - 2.6 * s, y + 4 * s], [x, y - 1 * s], [x + 2.6 * s, y + 4 * s], [x + 2.6 * s, y + 24 * s]), box(x - 8 * s, y + 25 * s, x + 8 * s, y + 28.4 * s), box(x - 1.5 * s, y + 28 * s, x + 1.5 * s, y + 36 * s), disc(x, y + 37.5 * s, 2.5 * s));
/// turned around the middle
const turned = (f, degrees) => { const c = Math.cos(degrees * Math.PI / 180), d = Math.sin(degrees * Math.PI / 180); return (x, y) => f(28 + (x - 28) * c + (y - 28) * d, 28 - (x - 28) * d + (y - 28) * c); };
/// a style of fighting: the more stars, the better
const style = n => any(sword(28, 1, 1.02), ...Array.from({ length: 4 }, (_, i) => i <= n ? disc(11.5 + i * 11, 50.5, 4) : ring(11.5 + i * 11, 50.5, 3.3, 1.4)));
const frameOf = (a, b) => without(polygon(...a), polygon(...b));

const SHAPES = {
    // the arrows beside the window
    next: frameOf([[10, 2], [52, 28], [10, 54]], [[15, 11], [42.5, 28], [15, 45]]),
    previous: frameOf([[46, 2], [4, 28], [46, 54]], [[41, 11], [13.5, 28], [41, 45]]),
    // two swords, crossed
    weapon: any(turned(sword(28, 2, 1.28), 42), both(turned(sword(28, 2, 1.28), -42), not(turned(box(23, 0, 33, 33), 42)))),
    style0: style(0), style1: style(1), style2: style(2), style3: style(3),
    // a hammer and a torch would be two: a bag with its strap
    tools: without(any(both(ring(28, 15, 9, 4), box(0, 0, 56, 16)), polygon([12, 15], [44, 15], [51, 47], [47, 53], [9, 53], [5, 47])), limb([7, 31, 1.1], [22, 34, 1.1]), limb([34, 34, 1.1], [49, 31, 1.1]), both(box(22, 28, 34, 41), not(box(24.5, 30.5, 31.5, 38.5)))),
    // a scroll with lines
    recipes: without(any(box(13, 7, 43, 49), limb([9, 7, 4], [47, 7, 4]), limb([9, 49, 4], [47, 49, 4])), ...[17, 23, 29, 35, 41].map((y, i) => stroke(18, y, i === 4 ? 30 : 38, y, 2.4))),
    // a sun
    gods: any(disc(28, 28, 10), ...Array.from({ length: 8 }, (_, i) => turned(polygon([28, 1], [32, 13.5], [24, 13.5]), i * 45))),
    // a ball of light with its tail and sparks
    wisp: any(disc(33, 22, 10), both(ring(33, 22, 16, 2.6), not(polygon([33, 22], [0, 20], [0, 56], [36, 56]))), limb([23, 32, 3], [16, 40, 1.9], [7, 44, 0.7]), limb([29, 36, 2.4], [25, 45, 1.6], [17, 52, 0.6]), disc(10, 32, 1.9), disc(37, 47, 2.1), disc(31, 53, 1.3)),
    torch: any(flame(28, 21, 2.2), polygon([21, 27], [35, 27], [33, 34], [23, 34]), limb([28, 34, 2.8], [28, 53, 2.2])),
    lantern: any(both(ring(28, 11, 8, 3), box(0, 0, 56, 12)), polygon([20, 10], [36, 10], [40, 18], [16, 18]), without(box(15, 20, 41, 45), box(19, 24, 37, 42)), flame(28, 37, 1.35), box(13, 46, 43, 52)),
    sharp: any(turned(sword(28, 2, 1.1), 40), turned(box(7, 38, 45, 48), -12)),
    sleep: any(both(disc(28, 30, 50), box(4, 36, 52, 47)), limb([12, 32, 5], [18, 32, 5]), limb([5, 24, 1.8], [5, 52, 1.8]), stroke(51, 42, 51, 53, 3.6), polygon([22, 35], [24, 28], [50, 31], [52, 36]), stroke(31, 5, 39, 5, 2.4), stroke(39, 5, 31, 14, 2.4), stroke(31, 14, 39, 14, 2.4), stroke(43, 13, 49, 13, 2), stroke(49, 13, 43, 20, 2), stroke(43, 20, 49, 20, 2)),
    fish: any(stroke(4, 52, 44, 4, 3.2), stroke(44, 4, 44, 27, 1.4), both(disc(34, 39, 13), disc(34, 48, 15)), polygon([44, 42], [54, 34], [53, 51])),
    // one who stands up from the ground
    raise: any(polygon([28, 0], [37, 12], [31, 12], [31, 18], [25, 18], [25, 12], [19, 12]), disc(28, 26, 5.5), limb([28, 36, 5], [28, 44, 4]), limb([25, 35, 2.5], [14, 29, 2]), limb([31, 35, 2.5], [42, 29, 2]), both(disc(28, 62, 20), box(0, 0, 56, 53))),
    // a line that grows
    snc: any(stroke(5, 44, 20, 29, 6), stroke(20, 29, 31, 38, 6), stroke(31, 38, 46, 15, 6), triangle(52, 6, 36, 13, 50, 23)),
    // an arrow with its feathers
    ammo: any(stroke(9, 47, 42, 14, 4.5), triangle(53, 3, 33, 9, 47, 23), ...[0, 7, 14].flatMap(d => [stroke(14 + d, 42 - d, 4 + d, 40 - d, 3.6), stroke(14 + d, 42 - d, 16 + d, 52 - d, 3.6)])),
    // a big one and two behind him
    summons: any(disc(28, 15, 9), both(disc(28, 46, 18), box(0, 0, 56, 50)),
        both(any(disc(9, 24, 6), both(disc(9, 45, 11), box(0, 0, 56, 50)), disc(47, 24, 6), both(disc(47, 45, 11), box(0, 0, 56, 50))), not(disc(28, 46, 21)))),
    focus: any(ring(28, 28, 17, 5), stroke(28, 3, 28, 16, 5), stroke(28, 40, 28, 53, 5), stroke(3, 28, 16, 28, 5), stroke(40, 28, 53, 28, 5), disc(28, 28, 3.5)),
    // a bottle, not full
    potions: any(box(20, 3, 36, 8), both(any(ring(28, 36, 15, 4.5), both(box(21, 8, 35, 24), not(box(25, 8, 31, 24)))), not(box(25, 8, 31, 24))), both(disc(28, 36, 10.5), box(0, 33, 56, 56))),
    // a leaf
    // the shapes of a druid, named as their titles in the scripts (RX_STR_DRUID_*): what the scripts call HARPIE is a golem, SKELETON a lizard man
    RABBIT: without(any(limb([17, 39, 12], [25, 38, 11.5], [34, 32, 7.5]), disc(40, 24, 8), disc(46, 26.5, 4.5), limb([37, 19, 2.6], [32, 9, 3.6], [29, 2, 1.5]), limb([42, 18, 2.6], [42, 8, 3.6], [43, 1, 1.5]),
        limb([35, 36, 4.5], [37, 48, 2.6], [42, 50.5, 2.3]), limb([14, 50, 3.3], [30, 50.5, 2.6]), disc(5, 38, 4.5)), disc(42.5, 23, 1.6), limb([23, 44, 0.7], [27, 38, 0.7], [24, 32, 0.7])),
    KEILER: any(without(any(limb([10, 31, 7.5], [19, 29, 10.5], [30, 27, 13], [39, 32, 9.5]), limb([41, 33, 9], [48, 40, 5.5], [53, 43, 3.6]), polygon([33, 22], [36, 9], [45, 25]),
        ...[[8, 26], [13, 22], [18, 19], [23, 16.5], [28, 14.5]].map(([x, y]) => polygon([x - 3, y + 6], [x - 4, y - 4], [x + 4, y + 4])),
        limb([8, 36, 5], [7, 44, 3.4], [8, 51, 2.8]), limb([16, 38, 5], [17, 45, 3.4], [17, 51, 2.8]), limb([29, 38, 5], [29, 45, 3.4], [30, 51, 2.8]), limb([36, 39, 4.5], [37, 45, 3.2], [38, 51, 2.8]), limb([4, 28, 1.4], [1.5, 34, 1.3], [3, 38, 1.7])),
    disc(41, 30, 1.6), limb([47, 43, 2], [51, 38, 2.2], [51, 32, 2])), limb([47.5, 42.5, 1], [51, 38, 1.3], [51, 30, 0.4])),
    DRAGONSNAPPER: without(any(limb([1, 22, 0.6], [10, 27, 3], [20, 28, 7], [29, 24, 7.5], [36, 17, 5.5], [41, 11, 5]), limb([42, 10.5, 5], [50, 12.5, 3], [54, 13.5, 2]), limb([41, 14, 3], [47, 18.5, 1.8], [51, 19, 1.2]),
        polygon([46, 9], [51, 1], [51, 11]), polygon([38, 8], [31, 1], [42, 5]), ...[[33, 12], [28, 16.5], [22, 20], [15, 22]].map(([x, y]) => polygon([x - 4, y + 4], [x - 5, y - 5], [x + 3, y + 2])),
        limb([24, 31, 7], [32, 39, 3.6], [26, 46, 2.3], [30, 52, 2]), limb([29, 52, 2.1], [37, 52.5, 1.3]), limb([17, 31, 5], [20, 40, 3], [13, 46, 2], [16, 52, 1.9]), limb([15, 52, 2], [23, 52.5, 1.2]),
        limb([34, 25, 2.8], [41, 30, 1.8], [45, 28, 1.1])), disc(43, 9, 1.4), limb([45, 15.2, 0.6], [55, 16.6, 1])),
    FIREWARAN: without(any(limb([1, 49, 0.8], [8, 45, 2.6], [17, 40, 5.5], [28, 38, 7], [38, 36, 5.5], [44, 33, 4.8], [53, 35, 2.8]), limb([19, 42, 4], [13, 48, 2.6], [18, 52, 2]), limb([26, 43, 3.5], [24, 49, 2.3], [29, 52, 1.9]),
        limb([36, 41, 3.8], [42, 46, 2.5], [40, 52, 2], [45, 52.5, 1.5]), flame(13, 30, 0.9), flame(21, 25, 1.25), flame(30, 23, 1.4), flame(38, 24, 1)), disc(45.5, 31.5, 1.4), limb([47, 36.5, 0.5], [56, 37, 0.8])),
    SPIDER: without(mirrored(any(both(disc(28, 40, 12), box(0, 0, 28.1, 56)), both(disc(28, 25, 7.5), box(0, 0, 28.1, 56)), both(disc(28, 15, 6.5), box(0, 0, 28.1, 56)),
        limb([24, 11, 1.9], [17, 5, 1.6], [22, 1, 0.7]), limb([23, 24, 2.2], [12, 18, 1.9], [7, 6, 0.8]), limb([22, 27, 2], [9, 27, 1.8], [2, 19, 0.7]), limb([21, 32, 2], [8, 38, 1.8], [2, 48, 0.7]), limb([21, 37, 2], [12, 47, 1.7], [10, 55, 0.7]))),
    mirrored(disc(25, 14, 1.5)), limb([20, 36, 0.6], [28, 38.5, 0.6], [36, 36, 0.6]), limb([19, 42, 0.6], [28, 44.5, 0.6], [37, 42, 0.6])),
    GOBLIN_SHAMAN: any(without(any(disc(23, 18, 8.5), limb([23, 22, 5.5], [23, 25, 3.5]), polygon([17, 12], [1, 8], [15, 22]), polygon([29, 12], [43, 7], [31, 22]), limb([22, 31, 7], [22, 39, 7.5]), polygon([14, 36], [30, 36], [33, 47], [11, 47]),
        limb([17, 30, 3.5], [9, 37, 2.4], [8, 43, 2.6]), limb([28, 30, 3.5], [38, 33, 2.4], [45, 31, 2.8]), limb([18, 45, 3], [16, 52, 2.4], [12, 53, 1.8]), limb([27, 45, 3], [29, 52, 2.4], [33, 53, 1.8])),
    disc(20, 17, 1.8), disc(27, 17, 1.8), limb([19.5, 23, 0.7], [26.5, 23, 0.7])), stroke(46, 15, 46, 54, 2.6), disc(46, 9, 4.2),
    ...[0, 1, 2, 3, 4].map(i => { const a = Math.PI * (1 + i / 4), c = Math.cos(a), d = Math.sin(a); return stroke(46 + c * 6.3, 9 + d * 6.3, 46 + c * 8.3, 9 + d * 8.3, 1.6); })),
    HARPIE: without(any(polygon([22, 4], [33, 3], [36, 9], [34, 15], [22, 15], [20, 9]), polygon([13, 15], [43, 14], [46, 24], [39, 36], [18, 36], [10, 25]), polygon([10, 13], [2, 18], [1, 29], [9, 31], [12, 24]), polygon([46, 13], [54, 17], [55, 29], [47, 31], [44, 24]),
        polygon([1, 31], [9, 33], [11, 44], [6, 49], [0, 44]), polygon([55, 31], [47, 33], [45, 44], [50, 49], [56, 44]), polygon([18, 38], [27, 38], [26, 53], [13, 53], [14, 45]), polygon([30, 38], [39, 38], [42, 45], [43, 53], [30, 53])),
    disc(25, 9.5, 1.6), disc(31, 9.5, 1.6), limb([21, 16, 0.6], [25, 23, 0.7], [21, 28, 0.5]), limb([36, 36, 0.6], [32, 29, 0.7], [37, 23, 0.5])),
    DRAKE: without(any(limb([1, 50, 0.7], [5, 41, 2.4], [13, 36, 6], [24, 34, 8], [32, 31, 7.5], [38, 23, 5], [41, 15, 4.5]), limb([42, 13.5, 5], [49, 16, 3.4], [54, 17.5, 2.4]), polygon([39, 10], [29, 4], [43, 7]), polygon([42, 9], [36, 0], [47, 9]),
        polygon([30, 29], [26, 13], [13, 2], [14, 11], [5, 9], [9, 18], [1, 20], [11, 27], [18, 32]),
        limb([14, 38, 5.5], [10, 45, 3.2], [13, 52, 2.5], [17, 52.5, 1.9]), limb([20, 40, 4.5], [20, 46, 3], [22, 52, 2.4], [26, 52.5, 1.8]), limb([32, 36, 5], [33, 45, 3], [32, 52, 2.4], [37, 52.5, 1.8]), limb([37, 32, 4], [41, 42, 2.8], [41, 52, 2.2], [46, 52.5, 1.7])),
    disc(43.5, 12.5, 1.4), limb([46, 19.3, 0.5], [56, 20, 0.9]), limb([26, 27, 0.6], [20, 17, 0.6], [14, 9, 0.5]), limb([20, 29, 0.6], [13, 21, 0.6], [7, 14, 0.5])),
    SKELETON: any(without(any(limb([24, 11, 5], [32, 12, 3.6], [37, 13.5, 2.3]), limb([23, 13, 4.5], [20, 21, 5]), limb([19, 23, 7], [20, 33, 5.5]), polygon([21, 8], [13, 3], [18, 10]), polygon([19, 12], [10, 10], [17, 16]), polygon([16, 17], [7, 18], [14, 22]),
        limb([17, 34, 4.5], [8, 41, 2.8], [3, 49, 1.3], [1, 54, 0.5]), limb([22, 35, 5], [28, 43, 3], [25, 51, 2.3], [32, 53, 1.6]), limb([17, 36, 4.5], [17, 45, 2.9], [14, 52, 2.3], [21, 53.2, 1.6]), limb([23, 23, 3.6], [32, 28, 2.5], [39, 25, 2.6]),
        limb([14, 23, 3.4], [10, 31, 2.4], [15, 36, 2])), disc(26, 9.6, 1.4), limb([30, 15.3, 0.5], [39, 16, 0.8])), polygon([36.5, 27.5], [39, 29.5], [54, 8], [55, 1], [49, 5]), stroke(36, 22.5, 43.5, 28, 2.4)),
    druid: any(both(disc(41, 37, 32), disc(15, 11, 32), not(stroke(6, 50, 36, 18, 2.6))), stroke(6, 50, 16, 39, 4))
};

const found = new Map();
/// the strips of an icon: [[x, y, width, height]], each from 0 to 1
function iconOf(name) {
    if (found.has(name)) return found.get(name);
    const shape = SHAPES[name], rows = [], strips = [];
    for (let r = 0; r < ROWS; ++r) {
        const y = (r + 0.5) * SIDE / ROWS, runs = [];
        for (let x = FINE / 2, from = -1; x < SIDE + FINE; x += FINE) {
            const on = x < SIDE && shape(x, y);
            if (on && from < 0) from = x - FINE / 2;
            else if (!on && from >= 0) { runs.push([from / SIDE, (x - FINE / 2 - from) / SIDE]); from = -1; }
        }
        rows.push(runs);
    }
    // the same strip in the next row is one plate
    const open = new Map();
    for (let r = 0; r <= ROWS; ++r) {
        const now = new Map((rows[r] || []).map(run => [run.join(" "), run]));
        for (const [key, from] of open) if (!now.has(key)) { const [x, w] = key.split(" ").map(Number); strips.push([x, from / ROWS, w, (r - from) / ROWS]); open.delete(key); }
        for (const key of now.keys()) if (!open.has(key)) open.set(key, r);
    }
    found.set(name, strips);
    return strips;
}

module.exports = { iconOf };
