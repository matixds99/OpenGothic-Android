// The bars of the hero where the player wants them: the life, the mana (the air under water), the stamina and the experience, each with its texts. The plugin of New
// Balance has a window for it (Shift+V: the numbers choose what is moved, the arrows move it); here a finger does it, and as there the player says
// first what he changes: the place or the size, of the bars or of the texts. Nothing else can be changed by mistake then. While nothing has been moved
// the game draws its bars itself, as before. After that it leaves them out (hud.configure: hideBars) and they are drawn here.
"use strict";

const ALL = 8192, FONT = "FONT_OLD_10_WHITE.TGA", BIG = "FONT_OLD_20_WHITE.TGA", PLATE = "DLG_CONVERSATION.TGA", BACK = "BAR_BACK.TGA";
const WHITE = 0xFFFFFFFF, GOLD = 0xFFFFD070, GREY = 0xFFB0B0B0, SHADOW = 0xD9000000, DARK = 0xB0000000, LIT = 0xD0504020;
const BARS = ["health", "mana", "stamina"], BOXES = [...BARS, "xp"], IMAGES = { health: "BAR_HEALTH.TGA", mana: "BAR_MANA.TGA", breath: "BAR_MISC.TGA" };
const EDGE = 0.05, INNER = 0.75;        // of a bar: the frame at its ends, how high the color is in it
const WIDTH = 3.2 / 3.6;                // the game: a bar is this much of the free place between the two
const LETTERS = 1.3;                    // the game writes the numbers of the touch interface so much bigger
const SMALLEST = { width: 500, height: 60, letters: 90 }, LARGEST = { width: 6000, height: 900, letters: 700 };
const STEP = 1.05, SLIP = 50, NEAR = 45; // a step of the size; a finger that only taps; how near another edge catches
const HOLD = 400, AGAIN = 90;           // ms: a button of the size that is held goes on by itself
const LONG = 1.4;                       // the text of the stamina may be longer than its bar, there is nothing beside it
const DIVE = 100;                       // ms: is the hero under water
// of the shorter side of the screen, which is 8192
const FINGER = 330, BUTTON = 640, LINE = 26, WIDE = 11400;

const TEXTS = {
    pl: { label: "Ustawienie pasków", hint: "przesuń palcem życie, manę, wytrzymałość, doświadczenie i ich podpisy; na klawiaturze L-Shift + V", asked: "wróć do gry: ustawianie otworzy się samo",
        title: "USTAWIENIE PASKÓW", done: "GOTOWE", undo: "COFNIJ", normal: "DOMYŚLNE", all: "WSZYSTKO DOMYŚLNE", wide: "SZEROKOŚĆ", high: "WYSOKOŚĆ", letters: "LITERY",
        modes: { "bar place": "POŁOŻENIE PASKA", "text place": "POŁOŻENIE PODPISU", "bar size": "ROZMIAR PASKA", "text size": "ROZMIAR PODPISU" },
        help: { "": "Najpierw wybierz, co chcesz zmienić.", "bar place": "Przesuń pasek palcem. Rozmiar i podpisy się nie zmienią.", "text place": "Przesuń podpis palcem. Paski się nie zmienią.",
            "bar size": "Przyciski zmieniają wszystkie paski. Stuknij pasek, żeby zmieniać tylko ten.", "text size": "Przyciski zmieniają wszystkie podpisy. Stuknij podpis, żeby zmieniać tylko ten." } },
    en: { label: "Place of the bars", hint: "move the life, the mana, the stamina, the experience and their texts with a finger; on a keyboard L-Shift + V", asked: "go back to the game: it opens there",
        title: "THE BARS", done: "DONE", undo: "UNDO", normal: "DEFAULT", all: "ALL DEFAULT", wide: "WIDTH", high: "HEIGHT", letters: "LETTERS",
        modes: { "bar place": "PLACE OF A BAR", "text place": "PLACE OF A TEXT", "bar size": "SIZE OF THE BARS", "text size": "SIZE OF THE TEXTS" },
        help: { "": "Choose first what you want to change.", "bar place": "Move a bar with a finger. The sizes and the texts stay.", "text place": "Move a text with a finger. The bars stay.",
            "bar size": "The buttons change all bars. Tap a bar to change only this one.", "text size": "The buttons change all texts. Tap a text to change only this one." } }
};

const clamp = (v, from, to) => Math.max(from, Math.min(Math.max(from, to), v));
const MODES = ["bar place", "text place", "bar size", "text size"], has = (p, ...keys) => keys.every(k => Number.isFinite(p[k]));
const isText = id => id.endsWith(" text");
/// what of a thing the player has set: its place, its size or both; null: nothing
function setOf(p, text) {
    if (p === null || typeof p !== "object") return null;
    const place = has(p, "x", "y") ? { x: p.x, y: p.y } : {}, size = text ? has(p, "height") ? { height: p.height } : {} : has(p, "width", "height") ? { width: p.width, height: p.height } : {};
    const all = { ...place, ...size };
    return Object.keys(all).length > 0 ? all : null;
}

/// `keep`: {get(): {health: {x, y, width, height}, "health text": {x: its middle, y, height}, ..., scale}, x and y or the size may be missing, set(all)}, 0..8192 is the whole screen. `caption({id, value, max})`: the
/// text at a bar, "" without one. `more(e)`: what else lies on the bars, as hud:bars has it. `scale()`: of the letters of the game, null: not known yet.
/// `xp`: the bar of the experience (lib/xpbar.js), which draws itself: `place()` without a finger, `parts()`: {items, things: "xp" and its texts} or null.
/// `able()`: the plugin with this window runs, else the bars are the ones of the game. `stamina`: lib/statusbars.js. `off()`: the player wants no bars. `close()`: the menu of the game goes away, null: this app cannot do it
function createBarPlaces({ screen, hero, keep, stamina, xp = { place: () => null, parts: () => null }, caption = () => "", more = () => { }, scale = () => null, off = () => false, able = () => true, close = null, language = () => "pl", log = () => { } }) {
    const t = key => (TEXTS[language()] || TEXTS.en)[key];
    let all = null, forward = null, asked = false, given = false, open = false, mode = "", chosen = "", drag = null, steps = [], asks = false, shape = [], since = Infinity, dives = null;

    const places = () => { if (all === null) { const kept = keep.get(); all = kept !== null && typeof kept === "object" ? { ...kept } : {}; } return all; };
    const own = id => able() ? setOf(places()[id], isText(id)) : null;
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
        if (id === "xp") return xp.place() || { x: 3546, y: 7000, width: 1100, height: 150 };
        if (!gap) return { x: id === "health" ? 100 : ALL - 1500, y: 7800, width: 1400, height: 200 };
        const width = gap.width * WIDTH;
        return { x: id === "health" ? gap.x - width : gap.x + gap.width, y: gap.y, width, height: gap.height };
    }
    /// a bar with a size of its own and without a place stays around the middle of the old one
    function placeOf(id) {
        const n = normal(id), kept = own(id);
        if (kept === null) return n;
        const width = kept.width || n.width, height = kept.height || n.height;
        return { x: kept.x === undefined ? clamp(n.x + (n.width - width) / 2, 0, ALL - width) : kept.x, y: kept.y === undefined ? clamp(n.y + (n.height - height) / 2, 0, ALL - height) : kept.y, width, height };
    }

    const size = (text, high) => { const s = screen.textSize(text, FONT), k = high / Math.max(1, s.height); return { width: s.width * k, height: high, scale: k }; };
    /// the letters of the game, in 0..8192
    function letters() {
        const { width, height } = screen.size(), k = scale() || places().scale || Math.min(width / 1280, height / 720);
        return screen.textSize("0", FONT).height * k * LETTERS;
    }
    /// The place of a text: its own one, else over the middle of its bar as the plugin has it (under a bar at the top of the screen). The size of the bar does
    /// not change the letters: they fit into the bar of the game
    function textPlace(id, text, bar, now = {}) {
        const kept = own(`${id} text`) || {}, room = normal(id).width;
        let high = kept.height;
        if (high === undefined) {
            high = letters();
            const fit = (words, most) => { const w = size(words, high).width; if (w > most) high *= most / w; };
            fit(text, room * (id === "stamina" ? LONG : 1));
            // the life and the mana have the same letters, as the game has it
            const other = id === "health" ? "mana" : id === "mana" ? "health" : "";
            if (now[other] !== undefined) fit(caption(now[other]), room);
        }
        const s = size(text, high);
        if (kept.x !== undefined) return { x: clamp(kept.x - s.width / 2, 0, ALL - s.width), y: kept.y, ...s };
        const above = bar.y - s.height * 1.05;
        return { x: clamp(bar.x + (bar.width - s.width) / 2, 0, ALL - s.width), y: above >= 0 ? above : bar.y + bar.height * 1.05, ...s };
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
        const full = Math.min(ALL * 0.96, WIDE * kx), x = 4096 - full / 2, gap = 60 * kx, row = n => (2450 + n * (BUTTON + 80)) * ky, sized = mode.endsWith("size");
        line(t("title"), x, 1450 * ky, full, 420 * ky, GOLD);
        line(t("help")[mode], x, 1980 * ky, full, 320 * ky, WHITE, FONT);
        const cells = (n, list) => { const w = list.reduce((sum, c) => sum + c[2], 0); let at = x; for (const [id, text, part, color] of list) { const wide = full * part / w; if (id === "") line(text, at, row(n) + BUTTON * 0.2 * ky, wide - gap, BUTTON * 0.6 * ky, WHITE); else button(id, text, at, row(n), wide - gap, color); at += wide; } };
        cells(0, MODES.map(m => [`mode ${m}`, t("modes")[m], 1, m === mode ? GOLD : WHITE]));
        if (mode === "bar size") cells(1, [["", t("wide"), 2], ["wide -", "-", 1, WHITE], ["wide +", "+", 1, WHITE], ["", t("high"), 2], ["high -", "-", 1, WHITE], ["high +", "+", 1, WHITE]]);
        if (mode === "text size") cells(1, [["", t("letters"), 2], ["high -", "-", 1, WHITE], ["high +", "+", 1, WHITE]]);
        // always in the same place: never where another button has just been
        cells(2, [["undo", t("undo"), 1, steps.length > 0 ? WHITE : GREY], ["normal", mode === "" ? t("all") : t("normal"), 1, WHITE], ["done", t("done"), 1, GOLD]]);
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
        const experience = xp.parts();
        if (experience !== null) { out.push(...experience.items); things.push(...experience.things); }
        if (!things.some(r => r.id === chosen && isActive(r.id))) chosen = "";
        // only what can be changed now has a frame, gold: what the finger or the buttons change
        for (const r of things) if (isActive(r.id)) frame(r, r.id === chosen || sized && chosen === "" ? GOLD : 0x80FFFFFF);
        shape.push(...things);
        if (drag !== null && isSize(drag.id) && (drag.held += dt) >= HOLD) { drag.held -= AGAIN; grow(drag.id); drag.done = true; }
        return out;
    }
    const isActive = id => mode !== "" && isText(id) === mode.startsWith("text");
    const isThing = id => BOXES.includes(id) || isText(id), isSize = id => /^(wide|high) [-+]$/.test(id);

    // --- the finger
    function under(x, y) {
        const { width, height } = screen.size(), side = Math.min(width, height), fx = FINGER * side / width, fy = FINGER * side / height;
        const far = r => Math.hypot(Math.max(r.x - x, 0, x - r.x - r.width) / fx, Math.max(r.y - y, 0, y - r.y - r.height) / fy);
        const things = shape.filter(r => isThing(r.id) && isActive(r.id));
        const button = shape.find(r => !isThing(r.id) && far(r) === 0) || null;
        // what the finger is on; else the nearest one around the finger, but not from a button
        const near = things.map(r => [far(r), r]).filter(([d]) => d === 0 || d < 1 && button === null).sort((a, b) => a[0] - b[0]).map(([, r]) => r)[0] || null;
        return { button, near };
    }
    const thing = id => shape.find(r => r.id === id);
    /// the edges and the middle of the others of its kind (of its bar for a text) and of the screen catch the one that comes near: so the bars get in one line
    function caught(id, r) {
        const others = shape.filter(o => o.id !== id && (isThing(o.id) && isText(o.id) === isText(id) || `${o.id} text` === id || o.id === "xp" && id.startsWith("xp ")));
        const near = (from, size, axis, long) => {
            let best = 0, most = NEAR;
            for (const [a, b] of [...others.flatMap(o => [[from, o[axis]], [from + size, o[axis] + o[long]], [from + size / 2, o[axis] + o[long] / 2]]), [from + size / 2, 4096]]) if (Math.abs(b - a) < most) { most = Math.abs(b - a); best = b - a; }
            return best;
        };
        return { x: r.x + near(r.x, r.width, "x", "width"), y: r.y + near(r.y, r.height, "y", "height") };
    }
    /// a text is kept by its middle: the numbers in it get longer and shorter
    function put(id, r) {
        const x = clamp(r.x, 0, ALL - r.width), y = clamp(r.y, 0, ALL - r.height);
        places()[id] = { ...own(id), x: Math.round(isText(id) ? x + r.width / 2 : x), y: Math.round(y) };
    }
    const save = () => { if (scale() && Object.keys(places()).some(k => k !== "scale")) places().scale = scale(); keep.set({ ...places() }); tell(); };
    /// before a change: COFNIJ goes back to it
    const step = () => { steps.push(JSON.stringify(places())); if (steps.length > 50) steps.shift(); };

    /// a step of the size: the chosen one, else all of them. What has a place of its own stays around its middle
    function grow(id) {
        const k = id.endsWith("+") ? STEP : 1 / STEP, n = Math.round;
        for (const r of shape.filter(o => isThing(o.id) && isActive(o.id) && (chosen === "" || o.id === chosen))) {
            const kept = own(r.id) || {}, text = isText(r.id), least = text ? SMALLEST.letters : SMALLEST.height, most = text ? LARGEST.letters : LARGEST.height;
            const height = id.startsWith("high") ? clamp(r.height * k, least, most) : r.height, width = text ? r.width * height / r.height : id.startsWith("wide") ? clamp(r.width * k, SMALLEST.width, LARGEST.width) : r.width;
            const next = { ...kept, ...(text ? {} : { width: n(width) }), height: n(height) };
            if (kept.x !== undefined) { if (!text) next.x = n(clamp(r.x + (r.width - width) / 2, 0, ALL - width)); next.y = n(clamp(r.y + (r.height - height) / 2, 0, ALL - height)); }
            places()[r.id] = next;
            Object.assign(r, placeAfter(r, width, height));
        }
        save();
    }
    /// the picture is made again in the next frame, a second step may come before
    const placeAfter = (r, width, height) => ({ x: r.x + (r.width - width) / 2, y: r.y + (r.height - height) / 2, width, height });

    /// the default of what is changed now, or of all: a place and a size go back one without the other
    function normalAgain() {
        for (const id of Object.keys(places())) {
            if (mode !== "" && (id === "scale" || !isActive(id))) continue;
            const kept = mode === "" || id === "scale" ? null : own(id), now = kept === null || isText(id) ? null : placeOf(id), n = now === null ? null : normal(id);
            if (kept !== null && mode.endsWith("place")) { delete kept.x; delete kept.y; }
            else if (kept !== null) { delete kept.width; delete kept.height; if (now !== null && kept.x !== undefined) { kept.x = Math.round(clamp(now.x + (now.width - n.width) / 2, 0, ALL - n.width)); kept.y = Math.round(clamp(now.y + (now.height - n.height) / 2, 0, ALL - n.height)); } }
            if (kept !== null && Object.keys(kept).length > 0) places()[id] = kept; else delete places()[id];
        }
        if (Object.keys(places()).every(k => k === "scale")) all = {};
    }
    function press(id) {
        if (id === "done") leave();
        else if (id.startsWith("mode ")) { const m = id.slice(5); mode = m === mode ? "" : m; chosen = ""; }
        else if (id === "undo") { if (steps.length > 0) { all = JSON.parse(steps.pop()); chosen = ""; save(); } }
        else if (id === "normal") { step(); normalAgain(); chosen = ""; save(); if (steps.at(-1) === JSON.stringify(places())) steps.pop(); }
        else if (isSize(id)) grow(id);
    }
    function leave() {
        if (!open) return false;
        if (drag !== null && drag.moved && isThing(drag.id)) save();
        open = false; drag = null; mode = chosen = ""; shape = []; steps = [];
        tell();
        return true;
    }
    function enter() { open = true; asks = false; mode = chosen = ""; drag = null; steps = []; tell(); log("[bars] the player moves the bars"); }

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
        stamina: { own: () => own("stamina") === null ? null : placeOf("stamina"), write(bar, place) { const out = [], text = caption({ id: "stamina", ...bar }); if (text !== "") write(out, text, textPlace("stamina", text, place)); return out; } },
        /// for the bar of the experience: what the player has given it or one of its texts
        own,
        /// a setting has just said the same with a number: it counts from now on
        forget(ids, keys) {
            const some = ids.filter(id => own(id) !== null && keys.some(k => k in own(id)));
            for (const id of some) { const kept = own(id); for (const k of keys) delete kept[k]; if (Object.keys(kept).length > 0) places()[id] = kept; else delete places()[id]; }
            if (some.length > 0) save();
        },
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
                const { button, near } = under(x, y), moves = near !== null && mode.endsWith("place");
                // a bar may lie on a button: a tap is for the button, a finger that moves takes the bar
                drag = { id: moves ? near.id : button !== null ? button.id : near !== null ? near.id : "", button: button === null ? "" : button.id, from: { x, y }, target: near === null ? null : { ...near }, moved: false, held: 0, done: false };
                if (isSize(drag.id)) step();
                return;
            }
            if (drag === null) return;
            const { id, from, target } = drag, dx = x - from.x, dy = y - from.y, moves = isThing(id) && mode.endsWith("place");
            if (!drag.moved && Math.hypot(dx, dy) > SLIP) { drag.moved = true; if (moves) { chosen = id; step(); } }
            if (moves && drag.moved) put(id, { ...target, ...caught(id, { ...target, x: target.x + dx, y: target.y + dy }) });
            if (isSize(id) && drag.held > 0) { const now = under(x, y).button; if (now === null || now.id !== id) drag.held = -Infinity; }
            if (phase !== "up") return;
            const last = drag, now = under(x, y);
            drag = null;
            if (moves && last.moved) { save(); return; }
            if (last.button !== "") {
                if (now.button !== null && now.button.id === last.button && !last.done) press(last.button);
                else if (isSize(last.id) && !last.done) steps.pop();
            }
            else if (mode.endsWith("size") && !last.moved) chosen = last.id === chosen ? "" : last.id;
        },
        newGame() { leave(); dives = null; since = Infinity; }
    };
}

module.exports = { createBarPlaces };
