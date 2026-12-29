// The numbers of the bars, the health over the name of the one in the focus, what the selected thing gives back and the middle of the screen
// while the hero aims with the camera. The game draws its bars and its name and tells where they are (hud:bars, hud:focus, focus.aiming), all
// the rest is drawn from here. A program before 0.9.113 does it itself with the same options: it does not tell the places.
"use strict";

const FONT = "FONT_OLD_10_WHITE.TGA", ALL = 8192;
const OFF = 0, BESIDE = 2, INSIDE = 3;                      // StatusBarValueMode of zUtilities: 0 off, 1 over the bar, 2 beside it, 3 in it
const WHITE = 0xFFFFFFFF, SHADOW = 0xD9000000, FAINT = 0x66FFFFFF;
const BARS = { health: [0, "BAR_HEALTH.TGA", "HP"], mana: [1, "BAR_MANA.TGA", "MANA"], breath: [2, "BAR_MISC.TGA", ""] };
const FOOD = 32, POTION = 128;                              // ITEM_KAT_*
const TOUCH_TEXT = 1.3;                                     // the numbers of the touch interface are bigger than the names

/// The game gives and takes 0..8192 of the screen, the drawing is counted in pixels
function createWriter(screen) {
    const view = { width: 1, height: 1 };
    const look = () => { const s = screen.size(); view.width = Math.max(1, s.width); view.height = Math.max(1, s.height); };
    const pixels = r => ({ x: Math.round(r.x * view.width / ALL), y: Math.round(r.y * view.height / ALL), w: Math.round(r.width * view.width / ALL), h: Math.round(r.height * view.height / ALL) });
    // a bit more: the game cuts the fraction off
    const place = (x, y) => ({ x: (x + 0.01) * ALL / view.width, y: (y + 0.01) * ALL / view.height });
    const area = (x, y, w, h) => ({ ...place(x, y), width: (w + 0.01) * ALL / view.width, height: (h + 0.01) * ALL / view.height });
    const sizeOf = (text, scale) => { const s = screen.textSize(text, FONT, scale); return { w: Math.round(s.width * view.width / ALL), h: Math.round(s.height * view.height / ALL) }; };
    const clamp = (v, from, to) => Math.max(from, Math.min(to, v));

    /// the text with its shadow (null: without one), `y` is the line under the letters
    function write(out, text, x, y, scale, color = WHITE, shadow = SHADOW) {
        const top = y - sizeOf(text, scale).h;
        if (shadow !== null) out.push({ text, font: FONT, scale, color: shadow, ...place(x + 1, top + 1) });
        out.push({ text, font: FONT, scale, color, ...place(x, top) });
    }

    /// the scale of a text that has to fit
    function fit(text, w, h, scale) {
        const s = sizeOf(text, scale);
        return scale * Math.min(1, w / Math.max(1, s.w), h / Math.max(1, s.h));
    }
    return { look, pixels, area, sizeOf, write, fit, clamp, view };
}

/// `symbol(name)` of the scripts: {value, text} or null. `aiming()`: the hero aims with the camera now
function createBars({ screen, symbol = () => null, aiming = () => false }) {
    const options = { active: false, barValues: OFF, barNames: ["", "", ""], focusBar: false, focusValues: -1, recovery: false };
    const aim = { freeAim: false, aimImage: "", aimSize: 1, aimColor: WHITE };
    const texts = new Map();
    const { look, pixels, area, sizeOf, write, fit, clamp, view } = screen === null ? {} : createWriter(screen);
    const take = (to, from) => { for (const k of Object.keys(to)) if (from[k] !== undefined) to[k] = from[k]; };

    const valueOf = b => { const name = options.barNames[BARS[b.id][0]]; return `${name ? `${name}: ` : ""}${b.value}/${b.max}`; };

    let lately = null;                                      // the size of the letters that the game had with its own bars
    /// for the bars that are drawn at a place of the player (lib/barplace.js): the text, "" when the numbers are off
    const caption = b => options.active && options.barValues !== OFF ? valueOf(b) : "";

    /// the number at a bar, as the mode says
    function number(out, text, r, mode, normal) {
        const scale = mode === INSIDE ? fit(text, Math.floor(r.w * 9 / 10), Math.max(1, Math.floor(r.h * 3 / 4)), normal) : normal;
        const s = sizeOf(text, scale);
        let x = r.x + Math.floor((r.w - s.w) / 2), y = r.y + Math.floor((r.h + s.h) / 2);
        if (mode === BESIDE && r.x + r.w < view.width * 3 / 8) x = r.x + r.w + Math.floor(s.h / 2);
        else if (mode === BESIDE && r.x > view.width * 5 / 8) x = r.x - s.w - Math.floor(s.h / 2);
        else if (mode !== INSIDE) y = r.y + r.h / 2 > view.height / 2 ? r.y - Math.floor(s.h / 4) : r.y + r.h + Math.floor(s.h * 5 / 4);
        write(out, text, clamp(x, 0, Math.max(0, view.width - s.w)), y, scale);
    }

    // --- the bars of the hero
    const textOf = name => { if (!texts.has(name)) { const s = symbol(name); texts.set(name, s && s.text || ""); } return texts.get(name); };

    /// how much of it a thing gives back: the texts of its description are the ones of the scripts of the game
    function restored(item, what, max) {
        if ((item.category & (FOOD | POTION)) === 0 || !item.usable || what === "") return 0;
        const lines = [[`NAME_BONUS_${what}`, v => v], [`NAME_BONUS_${what}_PERC`, v => Math.trunc(max * v / 100)], [`NAME_BONUS_${what}_FULL`, () => max]];
        let all = 0;
        for (const [name, count] of lines) {
            const text = textOf(name), line = text === "" ? undefined : item.texts.find(t => t.text === text);
            if (line !== undefined) all += count(line.value);
        }
        return all;
    }

    function recovery(out, bar, item) {
        const [, image, what] = BARS[bar.id], now = clamp(bar.value, 0, Math.max(0, bar.max));
        if (bar.max <= 0 || now >= bar.max) return;
        const more = Math.min(restored(item, what, bar.max), bar.max - now), r = pixels(bar.inner);
        if (more > 0) out.push({ image, color: FAINT, ...area(r.x + Math.floor(r.w * now / bar.max), r.y, Math.max(1, Math.floor(r.w * more / bar.max)), r.h) });
    }

    /// the bars over the hotbar of a phone: beside them only when there is a place for it between them
    function overHotbar(e, rects) {
        const [left, right] = rects, said = e.bars.map(valueOf);
        let scale = e.textScale * TOUCH_TEXT;
        said.forEach((t, i) => { scale = fit(t, rects[i].w, view.height, scale); });
        const sizes = said.map(t => sizeOf(t, scale)), room = Math.floor((right.x - left.x - left.w) / 2) - 4;
        if (options.barValues === BESIDE && e.freeGap && sizes.every(s => s.w <= room)) {
            const y = left.y + left.h - Math.floor((left.h - sizes[0].h) / 2);
            write(e.items, said[0], left.x + left.w + 4, y, scale);
            write(e.items, said[1], right.x - 4 - sizes[1].w, y, scale);
        }
        else said.forEach((t, i) => write(e.items, t, rects[i].x + Math.floor((rects[i].w - sizes[i].w) / 2), rects[i].y - 2, scale));
    }

    /// the open inventory of a phone: to the right of the bars
    function inBag(e, rects) {
        const said = e.bars.map(valueOf), row = rects[1].y - rects[0].y;
        let scale = e.textScale * TOUCH_TEXT;
        for (const t of said) scale = fit(t, view.width - rects[0].w - 18, row, scale);
        const h = sizeOf(said[0], scale).h;
        said.forEach((t, i) => write(e.items, t, rects[i].x + rects[i].w + 8, rects[i].y + Math.floor((rects[i].h + h) / 2), scale));
    }

    /// hud:bars
    function bars(e) {
        lately = e.textScale;
        if (!options.active || !e.bars.every(b => b.id in BARS)) return;
        look();
        if (options.recovery && e.selected) for (const b of e.bars) recovery(e.items, b, e.selected);
        if (options.barValues === OFF) return;
        const rects = e.bars.map(pixels);
        if (e.layout === "bag" && rects.length === 2) inBag(e, rects);
        else if (e.layout === "touch" && rects.length === 2 && options.barValues !== INSIDE) overHotbar(e, rects);
        else e.bars.forEach((b, i) => number(e.items, valueOf(b), rects[i], options.barValues, e.textScale));
        e.numbers = true;
    }

    // --- the one in the focus
    /// {image, text, color}: a picture with a text behind it, returns how wide it is
    function icon(out, i, x, y, size, scale) {
        let w = 0;
        if (i.image) { out.push({ image: i.image, color: (0xFF000000 | (i.color === undefined ? 0xFFFFFF : i.color)) >>> 0, ...area(x, y, size, size) }); w = size; }
        if (!i.text) return w;
        const s = sizeOf(i.text, scale);
        w += w > 0 ? Math.floor(size / 8) : 0;
        write(out, i.text, x + w, y + Math.floor((size + s.h) / 2), scale);
        return w + s.w;
    }

    /// what is at the bar of the health: the thin bar on its lower edge, the number and the icons
    function atBar(e, r, overName) {
        const out = e.items, values = options.focusValues >= 0 ? options.focusValues : options.barValues, scale = e.textScale;
        if (e.barPart > 0) {
            const h = Math.max(2, Math.floor(r.h / 4));
            out.push({ image: "BAR_MISC.TGA", ...area(r.x, r.y + r.h - Math.floor(h / 2), Math.max(1, Math.floor(r.w * Math.min(1, e.barPart))), h) });
        }
        const line = Math.max(1, sizeOf("0", scale).h), text = `${e.bar.value}/${e.bar.max}`;
        // the rows go up from a bar over a name and down from a bar at the top of the screen
        let edge = overName ? r.y - Math.floor(line / 4) : r.y + r.h + Math.floor(line / 4);
        if (options.active && values === INSIDE) number(out, text, r, values, scale);
        else if (options.active && values !== OFF) {
            write(out, text, r.x + Math.floor((r.w - sizeOf(text, scale).w) / 2), overName ? edge : edge + line, scale);
            edge += (overName ? -1 : 1) * Math.floor(line * 5 / 4);
        }
        if (options.active && values !== OFF) e.numbers = true;

        const icons = e.barIcons || [], gap = Math.floor(line / 3);
        const wide = i => (i.image ? line : 0) + (i.text ? Math.floor(line / 8) + sizeOf(i.text, scale).w : 0);
        if (icons.length === 1) {
            const w = wide(icons[0]), x = r.x + r.w + gap + w <= view.width ? r.x + r.w + gap : r.x - gap - w;
            icon(out, icons[0], x, r.y + Math.floor((r.h - line) / 2), line, scale);
        } else if (icons.length > 1) {
            const total = icons.reduce((sum, i) => sum + wide(i) + gap, -gap);
            let x = clamp(r.x + Math.floor((r.w - total) / 2), 0, Math.max(0, view.width - total));
            for (const i of icons) x += Math.max(icon(out, i, x, overName ? edge - line : edge, line, scale), 1) + gap;
        }
    }

    /// hud:focus, after everybody else: `nameIcons` behind the name, `barIcons` and `barPart` at the bar
    function focus(e) {
        if (!e.at) return;
        look();
        const at = pixels({ ...e.at, width: 0 }), h = at.h, above = options.active && options.focusBar && e.bar !== null;
        const values = !options.active ? OFF : options.focusValues >= 0 ? options.focusValues : options.barValues;
        if (above) {
            // the bar stands over the name, there has to be a place for it and for what is over it
            const r = pixels(e.bar), row = Math.floor(h * 5 / 4), icons = (e.barIcons || []).length;
            const over = r.h + Math.floor(h / 3) + h + (icons > 1 ? row : 0) + (values !== OFF ? row : 0);
            at.y = clamp(at.y, over, Math.max(over, view.height));
            r.x = clamp(at.x - Math.floor(r.w / 2), 0, Math.max(0, view.width - r.w));
            r.y = at.y - h - Math.floor(h / 3) - r.h;
            e.at.y = at.y * ALL / view.height;
            e.bar.x = r.x * ALL / view.width;
            e.bar.y = r.y * ALL / view.height;
            atBar(e, r, true);
        } else if (e.bar !== null) atBar(e, pixels(e.bar), false);

        if (!e.nameIcons || e.nameIcons.length === 0) return;
        const name = e.name || (e.npc ? e.npc.name : ""), size = Math.floor(h * 3 / 4), w = sizeOf(name, e.textScale).w;
        const y = Math.min(view.height, Math.max(h, at.y)) - Math.floor(h / 2) - Math.floor(size / 2);
        let x = at.x - Math.floor(w / 2) + w;
        for (const i of e.nameIcons) { x += Math.floor(h / 6); x += icon(e.items, i, x, y, size, e.textScale); }
    }

    /// The middle of the screen while the hero aims with the camera: the picture of the plugin, or a cross, in the color of the plugin (lib/aimwalk.js)
    function cross() {
        if (!aim.freeAim || !aiming()) return [];
        look();
        const size = Math.max(8, Math.floor(Math.min(view.width, view.height) / 20 * (aim.aimImage === "" ? 1 : aim.aimSize)));
        if (aim.aimImage !== "") return [{ image: aim.aimImage, ...(aim.aimColor === WHITE ? {} : { color: aim.aimColor }), ...area(Math.floor((view.width - size) / 2), Math.floor((view.height - size) / 2), size, size) }];
        const thin = Math.max(2, Math.floor(size / 10)), long = Math.floor(size * 2 / 3), x = Math.floor(view.width / 2), y = Math.floor(view.height / 2);
        const from = Math.floor(size / 3), half = Math.floor(thin / 2);
        const color = ((aim.aimColor & 0xFFFFFF) | 0xCC000000) >>> 0;
        return [{ fill: true, color, ...area(x - from, y - half, long, thin) }, { fill: true, color, ...area(x - half, y - from, thin, long) }];
    }

    return {
        bars, focus, cross, caption, scale: () => lately,
        newGame: () => texts.clear(),
        /// the same object of the game, but what is made here is kept here too. An older program needs all the options
        hud: hud => ({ ...hud, configure(o) { options.active = true; take(options, o); hud.configure(o); } }),
        /// the color of that picture: how far the string is drawn
        tint(color) { aim.aimColor = color; },
        rules: rules => rules === null ? null : { ...rules, configure(o) { take(aim, o); rules.configure(o); } }
    };
}

exports.createBars = createBars;
exports.createWriter = createWriter;
