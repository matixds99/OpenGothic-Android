// zCView, the windows of the interface of the engine: a plugin makes them, puts pictures and texts in them and draws them.
// They are kept here and become the items of screen.draw. Places and sizes are 0..8192 of the window that has them.
"use strict";

const VIRTUAL = 8192;
const FONT = "FONT_OLD_10_WHITE.TGA";
const WHITE = 0xFFFFFFFF;
const MARGIN = 230, LEAST = 0.5;         // of a window: where a text begins that would leave it at the left, and how small it may be for that
const { labels, lines } = require("./textfit.js");
const BLEND_ADD = 3;                    // zRND_ALPHA_FUNC_ADD

/// `textures` is {of(name): address, name(address)}, the pictures as objects of the engine. `text` reads a zSTRING, `makeText(address, text)` makes one, `display` is the object `screen` of the game
const FADE = /^(BLACK|WHITE)(\.TGA)?$|FADE/;

/// A window of a plugin that is not larger than a number of pixels of its own (New Balance: 1024), so it is small on a phone with many of them
const ENLARGED = /^ASTMENU(\.TGA)?$/, PAGE = /^ASTBACKINFO\d+(\.TGA)?$/;

function createViews({ union, view, text, makeText, display, textures = null, fonts = null }) {
    const f = view.functions;
    const views = new Map();            // address -> what is not in the memory of the plugins
    let screenPtr = 0, items = [], maker = "";
    let drawnCursor = false, drawnWindow = false, drawn = [], lastDrawn = [];       // the last frame has drawn a cursor, a big window
    const gone = new Set();              // windows that the player has closed, but the plugin has not
    const hidden = new Set(), broken = new Set();           // plugins whose windows are not shown any more, and ones that run without a part
    const READING = 120;                // ms
    const STUCK = 3000;                 // ms

    const get = (ptr, field) => union.i32(ptr + view[field]);
    const set = (ptr, field, value) => { union.u32(ptr + view[field], value | 0); };

    function state(ptr) {
        let v = views.get(ptr);
        if (v === undefined) {
            v = { owner: 0, children: [], back: "", backAt: 0, font: FONT, texts: [], maker, alpha: -1, since: 0 };
            views.set(ptr, v);
        }
        return v;
    }

    const size = () => { const s = display.size(); return { width: s.width || 800, height: s.height || 600 }; };

    /// where the window is on the screen
    function place(ptr) {
        const own = { x: get(ptr, "x"), y: get(ptr, "y"), width: get(ptr, "width"), height: get(ptr, "height") };
        const { owner } = state(ptr);
        if (owner === 0 || owner === screenPtr || ptr === screenPtr) return own;
        const o = place(owner), kx = o.width / VIRTUAL, ky = o.height / VIRTUAL;
        return { x: o.x + own.x * kx, y: o.y + own.y * ky, width: own.width * kx, height: own.height * ky };
    }

    /// How a window is drawn: the ones of ENLARGED with all that is in them up to the edge of the screen, the texts of their
    /// pages (PAGE) with larger letters. {letters: 1.2, fill: true} from the settings (lib/statwindow.js). The plugin keeps its own places, only the picture is larger
    let sizes = () => null;
    const NORMAL = { letters: 1, scale: 1, x: 0, y: 0 };
    function enlarged(ptr) {
        let top = ptr;
        for (let i = 0; i < 16 && state(top).owner !== 0 && state(top).owner !== screenPtr; ++i) top = state(top).owner;
        // a page is measured before the plugin puts it into its window for the first time
        const page = PAGE.test(blitName(ptr).back), frame = top !== screenPtr && ENLARGED.test(blitName(top).back);
        const s = page || frame ? sizes() : null, p = place(top);
        if (s === null || p.width <= 0 || p.height <= 0) return NORMAL;
        const letters = page ? s.letters : 1;
        if (!frame) return { letters, scale: 1, x: 0, y: 0 };
        const scale = s.fill ? Math.max(1, Math.min(VIRTUAL / p.width, VIRTUAL / p.height)) : 1;
        // it grows from its middle, and stays on the screen
        const from = (at, length) => Math.max(0, Math.min(VIRTUAL - length * scale, at + length * (1 - scale) / 2)) - at * scale;
        return { letters, scale, x: from(p.x, p.width), y: from(p.y, p.height) };
    }
    function drawnPlace(ptr, e = enlarged(ptr)) {
        const p = place(ptr);
        return e === NORMAL ? p : { x: p.x * e.scale + e.x, y: p.y * e.scale + e.y, width: p.width * e.scale, height: p.height * e.scale };
    }

    /// the fields in pixels, plugins read them too
    function pixels(ptr) {
        const p = place(ptr), s = size();
        set(ptr, "pixelX", p.x * s.width / VIRTUAL);
        set(ptr, "pixelY", p.y * s.height / VIRTUAL);
        set(ptr, "pixelWidth", p.width * s.width / VIRTUAL);
        set(ptr, "pixelHeight", p.height * s.height / VIRTUAL);
    }

    function init(ptr, x, y, width, height) {
        views.delete(ptr);
        state(ptr);
        union.u32(ptr, view.vtable);
        union.u32(ptr + 4, view.inputVtable);
        set(ptr, "x", x);
        set(ptr, "y", y);
        set(ptr, "width", width);
        set(ptr, "height", height);
        // the plugins change these in the memory too: a fade is one number less in every frame
        set(ptr, "tint", WHITE);
        set(ptr, "fontTint", WHITE);
        set(ptr, "alpha", 255);
        set(ptr, "blend", 0);
        set(ptr, "owner", 0);
        set(ptr, "texture", 0);
        setFont(ptr, FONT);
        pixels(ptr);
        return ptr;
    }

    /// the font is an object of the engine (zCFont) in a field of the window: a plugin asks it for its name, or puts the one of another window there
    function setFont(ptr, name) {
        state(ptr).font = name;
        if (fonts !== null) { set(ptr, "typeface", fonts.of(name)); state(ptr).fontAt = get(ptr, "typeface"); }
    }
    function fontOf(ptr) {
        const v = state(ptr), at = get(ptr, "typeface");
        if (fonts !== null && at !== v.fontAt) { v.fontAt = at; v.font = fonts.name(at >>> 0) || FONT; }
        return v.font;
    }

    /// a plugin shows a mouse: a window with the picture of a cursor
    /// also in a window of the plugin: a menu may keep its cursor among its own windows
    function hasCursor(ptr = screenPtr, depth = 0) {
        return depth < 4 && state(ptr).children.some(c => !gone.has(c) && !hidden.has(state(c).maker) &&
            ((get(c, "texture") !== 0 && blitName(c).back.includes("CURSOR")) || (views.has(c) && hasCursor(c, depth + 1))));
    }
    /// for the log: the windows on the screen with a picture, the big ones first
    function describe() {
        const list = state(screenPtr).children.filter(c => !gone.has(c) && get(c, "texture") !== 0).map(c => { const p = place(c); return { c, p, area: p.width * p.height }; });
        list.sort((a, b) => b.area - a.area);
        return list.slice(0, 8).map(({ c, p }) => `${blitName(c).back || "?"} ${Math.round(p.width * 100 / VIRTUAL)}x${Math.round(p.height * 100 / VIRTUAL)}%`).join(", ") + (list.length > 8 ? ` and ${list.length - 8} more` : "");
    }

    function detach(ptr) {
        const v = state(ptr);
        if (v.owner !== 0 && views.has(v.owner)) {
            const o = state(v.owner);
            o.children = o.children.filter(c => c !== ptr);
        }
        v.owner = 0;
        set(ptr, "owner", 0);
    }

    function destroy(ptr) {
        gone.delete(ptr);
        if (!views.has(ptr)) return;
        for (const c of state(ptr).children) if (views.has(c)) state(c).owner = 0;
        detach(ptr);
        views.delete(ptr);
    }

    const withAlpha = (color, alpha) => ((Math.round((color >>> 24) * alpha / 255) << 24) | (color & 0xFFFFFF)) >>> 0;
    const texture = name => name.includes(".") ? name : name + ".TGA";

    /// A picture is read in the background before it is drawn for the first time: the big ones of a modification would stop the game for a moment
    const seen = new Map();
    function isRead(name) {
        if (!display.preload) return true;
        const now = Date.now(), at = seen.get(name);
        if (at === undefined) { seen.set(name, now); display.preload([name]); return false; }
        return now - at >= READING;
    }
    function blitName(ptr) {
        const v = state(ptr), at = get(ptr, "texture") >>> 0;
        if (at !== v.backAt) { v.backAt = at; v.back = at === 0 || textures === null ? "" : textures.name(at); }
        return v;
    }
    function blit(ptr) {
        const v = blitName(ptr);
        if (v.back) {
            const alpha = Math.max(0, Math.min(255, get(ptr, "alpha")));
            const p = alpha === 0 ? null : drawnPlace(ptr);
            if (p !== null) { drawn.push({ back: v.back, area: Math.max(0, p.width) * Math.max(0, p.height), ...p }); if (isRead(texture(v.back))) items.push({ image: texture(v.back), x: p.x, y: p.y, width: p.width, height: p.height, color: withAlpha(union.u32(ptr + view.tint), alpha), add: get(ptr, "blend") === BLEND_ADD }); }
        }
        blitText(ptr);
    }

    function blitText(ptr) {
        const v = state(ptr);
        if (v.texts.length === 0) return;
        const e = enlarged(ptr), p = drawnPlace(ptr, e), now = Date.now();
        v.texts = v.texts.filter(t => t.until === 0 || t.until > now);
        for (const t of lines(labels(v.texts, p), p, t => display.textSize(t.text, t.font).height)) {
            // the letters grow in their line: half up, half down
            const scale = t.scale * e.scale * e.letters, up = e.letters === 1 ? 0 : display.textSize(t.text, t.font).height * t.scale * e.scale * (e.letters - 1) / 2;
            items.push({ text: t.text, font: t.font, x: p.x + t.x * p.width / VIRTUAL, y: p.y + t.y * p.height / VIRTUAL - up, color: t.color, ...(scale !== 1 ? { scale } : {}) });
        }
    }

    function drawChildren(ptr, depth = 0) {
        if (depth > 16) return;
        for (const c of state(ptr).children) if (isShown(c)) { blit(c); drawChildren(c, depth + 1); }
    }

    /// A plugin that does not run any more leaves its windows behind, and a picture over the whole screen that should fade away stays when the part
    /// that fades it is off. The game has to be seen in both cases
    function isShown(ptr) {
        const v = state(ptr);
        if (hidden.has(v.maker) || gone.has(ptr)) return false;
        if (!broken.has(v.maker)) return true;
        const p = place(ptr), alpha = get(ptr, "alpha"), now = Date.now();
        if (alpha !== v.alpha || p.width < VIRTUAL * 0.95 || p.height < VIRTUAL * 0.95) { v.alpha = alpha; v.since = now; }
        return now - v.since < STUCK;
    }

    /// the size of a text in the units of the window
    function textSize(ptr, string) {
        const p = place(ptr), s = display.textSize(string, fontOf(ptr)), { letters } = enlarged(ptr);
        return { width: Math.round(s.width * letters * VIRTUAL / Math.max(1, p.width)), height: Math.round(s.height * VIRTUAL / Math.max(1, p.height)) };
    }

    /// the last text whose width a plugin has asked for: it is about to put it at a place that depends on it
    let measured = null;
    function print(ptr, x, y, string, { until = 0, color = null } = {}) {
        if (string === "") return;
        const v = state(ptr), s = x === null || y === null ? textSize(ptr, string) : null;
        if (x === null) x = (VIRTUAL - s.width) / 2;
        if (y === null) y = (VIRTUAL - s.height) / 2;
        // The letters of this game grow with the screen, the ones of the original do not: a text that a plugin puts before a column (its end is where
        // the plugin wants it) would begin outside of the window. It is smaller then, and ends at the same place
        let scale = 1;
        const own = measured !== null && measured.string === string ? { x, y, width: measured.width, height: measured.height } : undefined;
        if (x < 0) {
            const w = s || textSize(ptr, string), end = x + w.width, p = place(ptr);
            const fits = (end - MARGIN) / Math.max(1, w.width);
            if (p.width < VIRTUAL * 0.95 && fits >= LEAST && fits < 1) { scale = fits; x = MARGIN; y += w.height * (1 - fits) / 2; }
        }
        v.texts.push({ x, y, text: string, font: fontOf(ptr), color: color === null ? union.u32(ptr + view.fontTint) : color, until, scale, own });
        if (v.texts.length > 1024) v.texts.shift();
    }

    const asFloat = v => { const b = new DataView(new ArrayBuffer(4)); b.setUint32(0, v); return b.getFloat32(0); };
    const timed = (time, color) => ({ until: Date.now() + asFloat(time), color: color === 0 ? null : union.u32(color) });

    /// a plugin draws a part of the picture that the game has already: only the color of its window is taken
    let still = null;
    function define() {
        const fn = (name, args, answer) => union.define(f[name], { args }, (...a) => { const r = answer(...a); return r === undefined ? 0 : r; });

        // zCOLOR(r, g, b, a) is b, g, r, a in the memory
        union.define(view.color, { args: 4 }, (self, r, g, b, a) => {
            union.u32(self, (((a & 255) << 24) | ((r & 255) << 16) | ((g & 255) << 8) | (b & 255)) >>> 0);
            return self;
        });
        fn("baseCreate", 0, self => self);
        fn("inputCreate", 0, self => self);
        fn("baseDestroy", 0, () => 0);
        fn("inputDestroy", 0, () => 0);
        fn("create", 0, self => init(self, 0, 0, VIRTUAL, VIRTUAL));
        fn("init", 0, self => init(self, 0, 0, VIRTUAL, VIRTUAL));
        // the other corner is given, it belongs to the window
        fn("createAt", 5, (self, x, y, x2, y2) => init(self, x | 0, y | 0, (x2 | 0) - (x | 0) + 1, (y2 | 0) - (y | 0) + 1));
        fn("initAt", 5, (self, x, y, x2, y2) => init(self, x | 0, y | 0, (x2 | 0) - (x | 0) + 1, (y2 | 0) - (y | 0) + 1));
        fn("destroy", 0, self => destroy(self));
        fn("remove", 1, self => { destroy(self); return self; });

        // n: pixels of a place in the window, a: the place of pixels
        const pixelWidth = self => Math.max(1, place(self).width * size().width / VIRTUAL);
        const pixelHeight = self => Math.max(1, place(self).height * size().height / VIRTUAL);
        fn("nax", 1, (self, v) => Math.trunc((v | 0) * pixelWidth(self) / VIRTUAL));
        fn("nay", 1, (self, v) => Math.trunc((v | 0) * pixelHeight(self) / VIRTUAL));
        fn("anx", 1, (self, v) => Math.trunc((v | 0) * VIRTUAL / pixelWidth(self)));
        fn("any", 1, (self, v) => Math.trunc((v | 0) * VIRTUAL / pixelHeight(self)));

        fn("setTransparency", 1, (self, alpha) => { set(self, "alpha", Math.max(0, Math.min(255, alpha | 0))); });
        fn("setBlend", 1, (self, value) => { set(self, "blend", union.u32(value)); });
        fn("setColor", 1, (self, color) => { set(self, "tint", union.u32(color)); });
        fn("getColor", 1, (self, result) => { union.u32(result, union.u32(self + view.tint)); return result; });
        fn("setFlags", 1, (self, flags) => set(self, "flags", get(self, "flags") | flags));
        fn("clearFlags", 1, (self, flags) => set(self, "flags", get(self, "flags") & ~flags));
        fn("hasFlag", 1, (self, flags) => (get(self, "flags") & flags) === (flags | 0));
        fn("insertBack", 1, (self, name) => { const v = state(self); v.back = text(name).trim().toUpperCase(); v.backAt = v.back === "" ? 0 : textures === null ? 1 : textures.of(v.back); set(self, "texture", v.backAt); });

        fn("blit", 0, self => { blit(self); });
        fn("blitText", 0, self => { blitText(self); });
        fn("drawItems", 0, self => { drawChildren(self); });
        fn("insertItem", 2, (self, child) => {
            if (child === 0 || child === self) return;
            if (still !== null && self === screenPtr) { still.color = get(child, "tint") >>> 0; return; }
            detach(child);
            state(child).owner = self;
            set(child, "owner", self);
            state(self).children.push(child);
            pixels(child);
        });
        fn("removeItem", 1, (self, child) => { gone.delete(child); if (child !== 0 && state(child).owner === self) detach(child); });
        fn("top", 0, self => {
            const { owner } = state(self);
            if (owner === 0) return;
            const o = state(owner);
            o.children = o.children.filter(c => c !== self);
            o.children.push(self);
        });

        const pair = (a, x, b, y) => { union.u32(a, x | 0); union.u32(b, y | 0); };
        fn("setPos", 2, (self, x, y) => { set(self, "x", x); set(self, "y", y); pixels(self); });
        fn("move", 2, (self, x, y) => { set(self, "x", get(self, "x") + (x | 0)); set(self, "y", get(self, "y") + (y | 0)); pixels(self); });
        fn("setSize", 2, (self, w, h) => { set(self, "width", w); set(self, "height", h); pixels(self); });
        fn("getPos", 2, (self, x, y) => pair(x, get(self, "x"), y, get(self, "y")));
        fn("getSize", 2, (self, w, h) => pair(w, get(self, "width"), h, get(self, "height")));
        fn("getPixelPos", 2, (self, x, y) => { pixels(self); pair(x, get(self, "pixelX"), y, get(self, "pixelY")); });
        fn("getPixelSize", 2, (self, w, h) => { pixels(self); pair(w, get(self, "pixelWidth"), h, get(self, "pixelHeight")); });
        // zCView::GetViewport(int& x, int& y, int& width, int& height) is a __fastcall: the first one in EDX (union.version 5)
        if (f.getViewport !== undefined && union.version >= 5) union.define(f.getViewport, { args: 3, fastcall: true }, (self, x, y, w, h) => {
            pixels(self);
            pair(x, get(self, "pixelX"), y, get(self, "pixelY"));
            pair(w, get(self, "pixelWidth"), h, get(self, "pixelHeight"));
            return 0;
        });

        fn("setFont", 1, (self, name) => { setFont(self, text(name).trim().toUpperCase() || FONT); });
        fn("getFontName", 1, (self, result) => { makeText(result, fontOf(self)); return result; });
        fn("setFontColor", 1, (self, color) => { set(self, "fontTint", union.u32(color)); });
        fn("fontY", 0, self => textSize(self, "A").height);
        fn("fontSize", 1, (self, string) => { const t = text(string), s = textSize(self, t); measured = { string: t, ...s }; return s.width; });

        fn("print", 3, (self, x, y, s) => print(self, x | 0, y | 0, text(s)));
        fn("printCX", 2, (self, y, s) => print(self, null, y | 0, text(s)));
        fn("printCY", 2, (self, x, s) => print(self, x | 0, null, text(s)));
        fn("printCXY", 1, (self, s) => print(self, null, null, text(s)));
        // the lines in the middle of the top, where Print of the scripts writes (AI_PrintClr, AI_PrintMiddle): the game has them
        fn("printwin", 1, (self, s) => { const line = text(s).trim(); if (line !== "" && display.print) display.print(line); });
        fn("printTimed", 5, (self, x, y, s, time, color) => print(self, x | 0, y | 0, text(s), timed(time, color)));
        fn("printTimedCX", 4, (self, y, s, time, color) => print(self, null, y | 0, text(s), timed(time, color)));
        fn("printTimedCY", 4, (self, x, s, time, color) => print(self, x | 0, null, text(s), timed(time, color)));
        fn("printTimedCXY", 3, (self, s, time, color) => print(self, null, null, text(s), timed(time, color)));
        fn("clear", 0, self => { const v = state(self); v.texts = v.texts.filter(t => t.until !== 0); });

        screenPtr = union.alloc(view.size);
        init(screenPtr, 0, 0, VIRTUAL, VIRTUAL);
        union.u32(view.screen, screenPtr);
    }

    return {
        define,
        /// the color of the last window that `fn` wants to put on the screen, null: none. It is not put there
        colorOf(fn) { const outer = still, mine = still = { color: null }; try { fn(); } finally { still = outer; } return mine.color; },
        /// how large the windows of ENLARGED are: `fn` gives {letters, fill}, or null for the ones of the plugin
        enlarge(fn) { sizes = fn; },
        /// a window of the whole screen with a picture, as the engine makes one (oCGame::OpenLoadscreen): it is not drawn
        make(back) {
            const ptr = union.alloc(view.size);
            init(ptr, 0, 0, VIRTUAL, VIRTUAL);
            const v = state(ptr);
            v.back = String(back).trim().toUpperCase();
            v.backAt = v.back === "" ? 0 : textures === null ? 1 : textures.of(v.back);
            set(ptr, "texture", v.backAt);
            return ptr;
        },
        /// a thing as the bag shows it, in the middle of a window (oCItem::RenderItem). `item` is {model, category, flags, material, rotX, rotY,
        /// rotZ}. An app without `screen.models` leaves it out
        model(ptr, item) {
            const p = place(ptr), s = size(), side = Math.min(p.width * s.width, p.height * s.height), w = side / s.width, h = side / s.height;
            if (side > 0) items.push({ ...item, x: p.x + (p.width - w) / 2, y: p.y + (p.height - h) / 2, width: w, height: h });
        },
        /// the picture of a window (zCView::InsertBack), "" without one
        backOf: ptr => views.has(ptr) ? state(ptr).back : "",
        /// the frame begins: the engine clears the texts of the screen
        begin() {
            // what the last frame has drawn: a plugin may draw its windows itself (zCView::Blit), without putting them on the screen
            // (the menus of alchemy and of the runes of New Balance with their cursor AS_CRAFT_CURSOR.TGA)
            const pictures = drawn.filter(i => !FADE.test(i.back));
            drawnCursor = pictures.some(i => i.back.includes("CURSOR"));
            drawnWindow = pictures.some(i => i.area > VIRTUAL * VIRTUAL / 16) || pictures.reduce((a, i) => a + i.area, 0) > VIRTUAL * VIRTUAL / 8;
            lastDrawn = pictures;
            items = [];
            drawn = [];
            const v = state(screenPtr);
            v.texts = v.texts.filter(t => t.until !== 0);
        },
        /// the plugin that runs now, the windows that it makes are its own
        by(name) { maker = name; },
        hasCursor: () => hasCursor() || drawnCursor,
        /// for the log: the windows with a cursor, where they are
        cursors() {
            const out = [];
            for (const [ptr, v] of views) if (blitName(ptr).back.includes("CURSOR"))
                out.push(`${v.back} ${v.owner === screenPtr ? "on the screen" : v.owner === 0 ? "nowhere" : "in a window"}${gone.has(ptr) ? ", closed by the player" : ""}${hidden.has(v.maker) ? ", hidden" : ""}`);
            return out.slice(0, 4).join("; ") || "none";
        },
        /// for the log: the big pictures that the plugins have drawn in the last frame, the biggest first
        pictures() {
            const big = lastDrawn.filter(i => i.area > VIRTUAL * VIRTUAL / 64).sort((a, b) => b.area - a.area);
            return [...new Set(big.map(i => `${i.back} ${Math.round(i.area * 100 / (VIRTUAL * VIRTUAL))}%`))].slice(0, 6);
        },
        /// all of them with their places, of the frame that has just been drawn: [{back, x, y, width, height}]
        drawn: () => drawn,
        describe,
        /// a window of a plugin with a picture covers a part of the screen (a menu of New Balance: alchemy, crafting, the runes)
        /// a black or white picture over the screen is a fade (the start of a game, a cutscene), not a window to click in
        hasWindow: () => drawnWindow || state(screenPtr).children.some(c => { if (gone.has(c) || hidden.has(state(c).maker) || get(c, "texture") === 0 || FADE.test(blitName(c).back)) return false; const p = place(c); return p.width * p.height > VIRTUAL * VIRTUAL / 16; }),
        /// the player wants the window with the mouse gone and the plugin does not close it: what covers the screen is not shown until it is opened anew
        close() {
            for (const c of state(screenPtr).children) { const p = place(c); if (blitName(c).back.includes("CURSOR") || p.width * p.height > VIRTUAL * VIRTUAL / 16) gone.add(c); }
        },
        /// the hero uses a mob anew: the windows that the player has closed may be shown again, the plugin keeps some of them (its cursor)
        reopen() { gone.clear(); },
        hide(name) { hidden.add(name); },
        partOff(name) { broken.add(name); },
        /// how much is drawn so far, and the windows that stay on the screen
        get count() { return items.length + state(screenPtr).texts.length + state(screenPtr).children.length; },
        /// the picture of the frame
        end() {
            drawChildren(screenPtr);
            blit(screenPtr);
            return items;
        },
        /// the last frame of the plugins has a picture with such a name
        shows: name => items.some(i => name.test(i.image || ""))
    };
}

exports.createViews = createViews;
