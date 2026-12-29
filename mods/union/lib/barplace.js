// The bars of the hero where the player wants them: the life, the mana (the air under water) and the stamina, each with its text. The plugin of New
// Balance has a window for it (Shift+V: the numbers choose what is moved, the arrows move it); here a finger does it. While nothing has been moved the
// game draws its bars itself, as before. After that it leaves them out (hud.configure: hideBars) and they are drawn here.
"use strict";

const ALL = 8192, FONT = "FONT_OLD_10_WHITE.TGA", BIG = "FONT_OLD_20_WHITE.TGA", PLATE = "DLG_CONVERSATION.TGA", BACK = "BAR_BACK.TGA";
const WHITE = 0xFFFFFFFF, GOLD = 0xFFFFD070, GREY = 0xFFB0B0B0, SHADOW = 0xD9000000, DARK = 0xB0000000, LIT = 0xD0504020;
const BARS = ["health", "mana", "stamina"], IMAGES = { health: "BAR_HEALTH.TGA", mana: "BAR_MANA.TGA", breath: "BAR_MISC.TGA" };
const EDGE = 0.05, INNER = 0.75;        // of a bar: the frame at its ends, how high the color is in it
const WIDTH = 3.2 / 3.6;                // the game: a bar is this much of the free place between the two
const LETTERS = 1.3;                    // the game writes the numbers of the touch interface so much bigger
const SMALLEST = { width: 500, height: 60, letters: 90 }, LARGEST = { width: 6000, height: 900, letters: 700 };
const STEP = 1.1, SLIP = 50, NEAR = 45; // a button of the size; a finger that only taps; how near another edge catches
const LONG = 1.4;                       // the text of the stamina may be longer than its bar, there is nothing beside it
const DIVE = 100;                       // ms: is the hero under water
// of the shorter side of the screen, which is 8192
const FINGER = 330, CORNER = 420, BUTTON = 700, LINE = 26;

const TEXTS = {
    pl: { label: "Ustawienie pasków", hint: "przesuń palcem życie, manę, wytrzymałość i ich podpisy; na klawiaturze L-Shift + V", asked: "wróć do gry: ustawianie otworzy się samo",
        title: "USTAWIENIE PASKÓW", help: "Przesuń palcem pasek albo podpis. Złoty róg zmienia rozmiar.", done: "GOTOWE", normal: "DOMYŚLNE" },
    en: { label: "Place of the bars", hint: "move the life, the mana, the stamina and their texts with a finger; on a keyboard L-Shift + V", asked: "go back to the game: it opens there",
        title: "THE BARS", help: "Move a bar or its text with a finger. The golden corner changes the size.", done: "DONE", normal: "DEFAULT" }
};

const clamp = (v, from, to) => Math.max(from, Math.min(Math.max(from, to), v));
const isPlace = p => p !== null && typeof p === "object" && [p.x, p.y, p.height].every(Number.isFinite);

/// `keep`: {get(): {health: {x, y, width, height}, "health text": {x, y, height}, ..., scale}, set(all)}, 0..8192 is the whole screen. `caption({id, value, max})`: the
/// text at a bar, "" without one. `more(e)`: what else lies on the bars, as hud:bars has it. `scale()`: of the letters of the game, null: not known yet.
/// `able()`: the plugin with this window runs, else the bars are the ones of the game. `stamina`: lib/statusbars.js. `off()`: the player wants no bars. `close()`: the menu of the game goes away, null: this app cannot do it
function createBarPlaces({ screen, hero, keep, stamina, caption = () => "", more = () => { }, scale = () => null, off = () => false, able = () => true, close = null, language = () => "pl", log = () => { } }) {
    const t = key => (TEXTS[language()] || TEXTS.en)[key];
    let all = null, forward = null, asked = false, given = false, open = false, chosen = "", drag = null, asks = false, shape = [], since = Infinity, dives = null;

    const places = () => { if (all === null) { const kept = keep.get(); all = kept !== null && typeof kept === "object" ? { ...kept } : {}; } return all; };
    const own = id => able() && isPlace(places()[id]) ? places()[id] : null;
    /// the bars that the game would draw itself: one of the two has gone from its place
    const mine = () => ["health", "mana", "health text", "mana text"].some(id => own(id) !== null);
    function tell() {
        const hide = asked || open || mine();
        if (forward !== null && hide !== given) { given = hide; forward({ hideBars: hide }); }
    }

    // --- where they are
    function normal(id) {
        const { gap } = screen.size();
        if (id === "stamina") return stamina.place();
        if (!gap) return { x: id === "health" ? 100 : ALL - 1500, y: 7800, width: 1400, height: 200 };
        const width = gap.width * WIDTH;
        return { x: id === "health" ? gap.x - width : gap.x + gap.width, y: gap.y, width, height: gap.height };
    }
    const placeOf = id => own(id) || normal(id);

    const size = (text, high) => { const s = screen.textSize(text, FONT), k = high / Math.max(1, s.height); return { width: s.width * k, height: high, scale: k }; };
    /// the letters of the game, in 0..8192
    function letters() {
        const { width, height } = screen.size(), k = scale() || places().scale || Math.min(width / 1280, height / 720);
        return screen.textSize("0", FONT).height * k * LETTERS;
    }
    /// the place of a text: its own one, else over the middle of its bar as the plugin has it (under a bar at the top of the screen)
    function textPlace(id, text, bar, now = {}) {
        const kept = own(`${id} text`);
        if (kept !== null) { const s = size(text, kept.height); return { x: kept.x - s.width / 2, y: kept.y, ...s }; }
        let s = size(text, letters());
        const shrink = (width, room) => { if (width > room) s = size(text, s.height * room / width); };
        shrink(s.width, bar.width * (id === "stamina" ? LONG : 1));
        // the life and the mana have the same letters while their bars are alike, as the game has it
        const other = id === "health" ? "mana" : id === "mana" ? "health" : "", next = now[other] === undefined || own(`${other} text`) !== null ? null : placeOf(other);
        if (next !== null && Math.abs(next.width - bar.width) < 2) shrink(size(caption(now[other]), s.height).width, next.width);
        const x = clamp(bar.x + (bar.width - s.width) / 2, 0, ALL - s.width), above = bar.y - s.height * 1.05;
        return { x, y: above >= 0 ? above : bar.y + bar.height * 1.05, ...s };
    }

    // --- the picture
    const inside = p => ({ x: p.x + p.width * EDGE, y: p.y + p.height * (1 - INNER) / 2, width: p.width * (1 - 2 * EDGE), height: p.height * INNER });
    function barOf(out, id, bar) {
        const p = placeOf(id), i = inside(p), part = bar.max > 0 ? clamp(bar.value / bar.max, 0, 1) : 0;
        out.push({ image: BACK, ...p, color: WHITE }, { image: bar.image, ...i, width: i.width * part, color: WHITE });
        if (id !== "stamina") more({ layout: "own", bars: [{ id: bar.id, value: bar.value, max: bar.max, ...p, inner: i }], items: out });
        return p;
    }
    function write(out, text, at, font = FONT, color = WHITE) {
        const { width, height } = screen.size(), k = Math.max(1, at.height / 230);
        out.push({ text, font, x: at.x + ALL / width * k, y: at.y + ALL / height * k, scale: at.scale, color: SHADOW }, { text, font, x: at.x, y: at.y, scale: at.scale, color });
    }
    function diving(h, dt) {
        if ((since += dt) >= DIVE) { since = 0; const s = h.compatibilityState; dives = s && s.diving && s.diveLimitMs > 0 ? { value: Math.max(0, Math.floor((s.diveLimitMs - s.diveElapsedMs) / 1000)), max: Math.floor(s.diveLimitMs / 1000) } : null; }
        return dives;
    }
    /// {id: {id, value, max, image}} of what can be drawn now
    function values(h, dt) {
        const air = diving(h, dt), out = { health: { id: "health", value: h.health, max: h.maxHealth, image: IMAGES.health }, mana: air !== null ? { id: "breath", ...air, image: IMAGES.breath } : { id: "mana", value: h.mana, max: h.maxMana, image: IMAGES.mana } };
        const s = stamina.first();
        if (s !== null) out.stamina = { id: "stamina", ...s };
        return out;
    }
    const ready = h => h !== null && h.valid !== false && !h.dead && !h.unconscious && !h.talking;

    function edit(h, dt) {
        const { width, height } = screen.size(), side = Math.min(width, height), kx = side / width, ky = side / height, now = values(h, dt), out = [];
        shape = [];
        const panel = [], area = (id, x, y, w, high) => shape.push({ id, x, y, width: w, height: high });
        const line = (text, x, y, w, high, color, font = BIG) => { const s = screen.textSize(text, font), k = Math.min(high / Math.max(1, s.height), w / Math.max(1, s.width)); write(panel, text, { x: x + (w - s.width * k) / 2, y: y + (high - s.height * k) / 2, height: s.height * k, scale: k }, font, color); };
        const button = (id, text, x, y, w, color) => {
            const high = BUTTON * ky, lit = drag !== null && drag.id === id;
            panel.push(screen.hasImage(PLATE) ? { image: PLATE, x, y, width: w, height: high, color: lit ? WHITE : 0xD0FFFFFF } : { fill: true, x, y, width: w, height: high, color: lit ? LIT : DARK });
            line(text, x + w * 0.06, y + high * 0.2, w * 0.88, high * 0.6, color);
            area(id, x, y, w, high);
        };
        const full = 7600 * kx, x = 4096 - full / 2, y = 4096 - 1250 * ky, wide = full / 6;
        line(t("title"), x, y, full, 480 * ky, GOLD);
        line(t("help"), x, y + 560 * ky, full, 330 * ky, WHITE, FONT);
        button("normal", t("normal"), x, y + 1050 * ky, wide * 2 - 60 * kx, WHITE);
        button("smaller", "-", x + wide * 2, y + 1050 * ky, wide - 60 * kx, chosen === "" ? GREY : WHITE);
        button("larger", "+", x + wide * 3, y + 1050 * ky, wide - 60 * kx, chosen === "" ? GREY : WHITE);
        button("done", t("done"), x + wide * 4, y + 1050 * ky, wide * 2, GOLD);
        out.push(...panel);

        const frame = (p, color) => {
            const lx = LINE * kx, ly = LINE * ky;
            for (const r of [[p.x - lx, p.y - ly, p.width + 2 * lx, ly], [p.x - lx, p.y + p.height, p.width + 2 * lx, ly], [p.x - lx, p.y, lx, p.height], [p.x + p.width, p.y, lx, p.height]]) out.push({ fill: true, x: r[0], y: r[1], width: r[2], height: r[3], color });
        };
        const things = [];
        for (const id of BARS) {
            if (now[id] === undefined) continue;
            const p = barOf(out, id, now[id]), text = caption(now[id]);
            things.push({ id, ...p });
            if (text === "") continue;
            const at = textPlace(id, text, p, now);
            write(out, text, at);
            things.push({ id: `${id} text`, x: at.x, y: at.y, width: at.width, height: at.height });
        }
        if (chosen !== "" && !things.some(r => r.id === chosen)) chosen = "";
        for (const r of things) frame(r, r.id === chosen ? GOLD : 0x80FFFFFF);
        const at = things.find(r => r.id === chosen);
        if (at !== undefined) {
            const w = CORNER * kx, high = CORNER * ky, c = corner(at, w, high);
            out.push({ fill: true, x: c.x, y: c.y, width: w, height: high, color: GOLD });
            shape.unshift({ id: "corner", ...c, width: w, height: high });
        }
        shape.push(...things);
        return out;
    }
    /// outside of its thing, so it hides nothing; on the other side of it at the edge of the screen
    const corner = (p, w, high) => ({ x: p.x + p.width + w <= ALL ? p.x + p.width : p.x - w, y: p.y + p.height + high <= ALL ? p.y + p.height : p.y - high });

    // --- the finger
    function under(x, y) {
        const { width, height } = screen.size(), side = Math.min(width, height), fx = FINGER * side / width, fy = FINGER * side / height;
        const far = r => Math.hypot(Math.max(r.x - x, 0, x - r.x - r.width) / fx, Math.max(r.y - y, 0, y - r.y - r.height) / fy);
        const isButton = r => ["normal", "smaller", "larger", "done"].includes(r.id);
        // what the finger is on, a bar before a button that it lies on; else the nearest one around the finger
        const on = shape.filter(r => far(r) === 0), exact = on.find(r => !isButton(r)) || on[0];
        if (exact !== undefined) return exact;
        return shape.filter(r => !isButton(r)).map(r => [far(r), r]).filter(([d]) => d < 1).sort((a, b) => a[0] - b[0]).map(([, r]) => r)[0];
    }
    const thing = id => shape.find(r => r.id === id);
    const isText = id => id.endsWith(" text");
    /// the edges and the middle of the others and of the screen catch the one that comes near: so the bars get in one line
    function caught(id, r) {
        const others = shape.filter(o => o.id !== id && (BARS.includes(o.id) || isText(o.id)));
        const near = (from, size, axis, long) => {
            let best = 0, most = NEAR;
            for (const [a, b] of [...others.flatMap(o => [[from, o[axis]], [from + size, o[axis] + o[long]], [from + size / 2, o[axis] + o[long] / 2]]), [from + size / 2, 4096]]) if (Math.abs(b - a) < most) { most = Math.abs(b - a); best = b - a; }
            return best;
        };
        return { x: r.x + near(r.x, r.width, "x", "width"), y: r.y + near(r.y, r.height, "y", "height") };
    }
    function put(id, r) {
        const x = clamp(r.x, 0, ALL - r.width), y = clamp(r.y, 0, ALL - r.height), n = Math.round;
        // a text is kept by its middle: the numbers in it get longer and shorter
        places()[id] = isText(id) ? { x: n(x + r.width / 2), y: n(y), height: n(r.height) } : { x: n(x), y: n(y), width: n(r.width), height: n(r.height) };
        if (scale()) places().scale = scale();
    }
    const save = () => { keep.set({ ...places() }); tell(); };

    /// `ax`, `ay`: what of it stays where it is, 0: the left or the upper edge, 1: the other one, 0.5: the middle
    function resize(r, id, width, height, ax, ay) {
        let w = clamp(width, SMALLEST.width, LARGEST.width), high = clamp(height, SMALLEST.height, LARGEST.height);
        if (isText(id)) { high = clamp(Math.max(r.height * width / Math.max(1, r.width), height), SMALLEST.letters, LARGEST.letters); w = r.width * high / Math.max(1, r.height); }
        put(id, { x: r.x + (r.width - w) * ax, y: r.y + (r.height - high) * ay, width: w, height: high });
    }
    function press(id) {
        if (id === "done") leave();
        else if (id === "normal") { all = {}; chosen = ""; save(); }
        else if (chosen !== "") {
            const r = thing(chosen), k = id === "larger" ? STEP : 1 / STEP;
            if (r === undefined) return;
            resize(r, chosen, r.width * k, r.height * k, 0.5, 0.5);
            save();
        }
    }
    function leave() {
        if (!open) return false;
        open = false; drag = null; chosen = ""; shape = [];
        tell();
        return true;
    }
    function enter() { open = true; asks = false; chosen = ""; drag = null; tell(); log("[bars] the player moves the bars"); }

    return {
        /// the same object of the game: what the plugins want with the bars is kept, but bars that have been moved stay away from their old place
        hud(hud) {
            if (hud === null) return null;
            forward = o => hud.configure(o);
            const out = { ...hud, configure(o) {
                if (o.hideBars !== undefined) asked = !!o.hideBars;
                given = asked || open || mine();
                hud.configure(given || o.hideBars !== undefined ? { ...o, hideBars: given } : o);
            } };
            return out;
        },
        /// `free`: a world is there and the game goes on, no other window has the screen
        tick(dt, free) {
            const h = hero();
            tell();
            if (!ready(h)) { if (open) leave(); return []; }
            if (asks && free && !open) enter();
            if (open) return edit(h, dt);
            if (off() || !mine()) return [];
            const now = values(h, dt), out = [], texts = [];
            for (const id of ["health", "mana"]) { const p = barOf(out, id, now[id]), text = caption(now[id]); if (text !== "") write(texts, text, textPlace(id, text, p, now)); }
            return [...out, ...texts];
        },
        /// for the bar of the stamina, which is drawn in lib/statusbars.js: its place and its text
        stamina: { own: () => own("stamina"), write(bar, place) { const out = [], text = caption({ id: "stamina", ...bar }); if (text !== "") write(out, text, textPlace("stamina", text, place)); return out; } },
        isOpen: () => open,
        close: leave,
        /// Shift+V of the plugin
        toggle(free) { if (open) leave(); else if (free && ready(hero())) enter(); return true; },
        /// the row in the options
        row: l => { const s = TEXTS[l] || TEXTS.en; return [s.label, asks ? s.asked : s.hint]; },
        ask() { asks = true; if (close !== null) close(); },
        touch({ x, y, phase }) {
            if (!open) return;
            if (phase === "down") {
                const r = under(x, y);
                if (r === undefined) { chosen = ""; drag = null; return; }
                const target = r.id === "corner" ? thing(chosen) : r;
                drag = { id: r.id, from: { x, y }, target: { ...target }, moved: false, corner: { ...r } };
                if (BARS.includes(r.id) || isText(r.id)) chosen = r.id;
                return;
            }
            if (drag === null) return;
            const { id, from, target } = drag, dx = x - from.x, dy = y - from.y;
            if (Math.hypot(dx, dy) > SLIP) drag.moved = true;
            if (id === "corner") {
                // the corner may be on the other side of its thing: away from it is larger there too
                const left = drag.corner.x < target.x, up = drag.corner.y < target.y;
                if (drag.moved) resize(target, target.id, target.width + (left ? -dx : dx), target.height + (up ? -dy : dy), left ? 1 : 0, up ? 1 : 0);
            } else if (BARS.includes(id) || isText(id)) { if (drag.moved) put(id, { ...target, ...caught(id, { ...target, x: target.x + dx, y: target.y + dy }) }); }
            if (phase !== "up") return;
            const last = drag;
            drag = null;
            if (last.id === "corner" || BARS.includes(last.id) || isText(last.id)) { if (last.moved) save(); }
            else { const r = under(x, y); if (r !== undefined && r.id === last.id) press(last.id); }
        },
        newGame() { leave(); dives = null; since = Infinity; }
    };
}

module.exports = { createBarPlaces };
