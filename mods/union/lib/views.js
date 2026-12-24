// zCView, the windows of the interface of the engine: a plugin makes them, puts pictures and texts in them and draws them.
// They are kept here and become the items of screen.draw. Places and sizes are 0..8192 of the window that has them.
"use strict";

const VIRTUAL = 8192;
const FONT = "FONT_OLD_10_WHITE.TGA";
const WHITE = 0xFFFFFFFF;
const BLEND_ADD = 3;                    // zRND_ALPHA_FUNC_ADD

/// `text` reads a zSTRING, `makeText(address, text)` makes one, `display` is the object `screen` of the game
function createViews({ union, view, text, makeText, display }) {
    const f = view.functions;
    const views = new Map();            // address -> what is not in the memory of the plugins
    let screenPtr = 0, items = [];

    const get = (ptr, field) => union.i32(ptr + view[field]);
    const set = (ptr, field, value) => { union.u32(ptr + view[field], value | 0); };

    function state(ptr) {
        let v = views.get(ptr);
        if (v === undefined) {
            v = { owner: 0, children: [], back: "", font: FONT, fontColor: WHITE, color: WHITE, alpha: 255, add: false, texts: [] };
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
        pixels(ptr);
        return ptr;
    }

    function detach(ptr) {
        const v = state(ptr);
        if (v.owner !== 0 && views.has(v.owner)) {
            const o = state(v.owner);
            o.children = o.children.filter(c => c !== ptr);
        }
        v.owner = 0;
    }

    function destroy(ptr) {
        if (!views.has(ptr)) return;
        for (const c of state(ptr).children) if (views.has(c)) state(c).owner = 0;
        detach(ptr);
        views.delete(ptr);
    }

    const withAlpha = (color, alpha) => ((Math.round((color >>> 24) * alpha / 255) << 24) | (color & 0xFFFFFF)) >>> 0;
    const texture = name => name.includes(".") ? name : name + ".TGA";

    function blit(ptr) {
        const v = state(ptr), p = place(ptr);
        if (v.back) items.push({ image: texture(v.back), x: p.x, y: p.y, width: p.width, height: p.height, color: withAlpha(v.color, v.alpha), add: v.add });
        blitText(ptr);
    }

    function blitText(ptr) {
        const v = state(ptr), p = place(ptr), now = Date.now();
        v.texts = v.texts.filter(t => t.until === 0 || t.until > now);
        for (const t of v.texts)
            items.push({ text: t.text, font: t.font, x: p.x + t.x * p.width / VIRTUAL, y: p.y + t.y * p.height / VIRTUAL, color: t.color });
    }

    function drawChildren(ptr, depth = 0) {
        if (depth > 16) return;
        for (const c of state(ptr).children) { blit(c); drawChildren(c, depth + 1); }
    }

    /// the size of a text in the units of the window
    function textSize(ptr, string) {
        const p = place(ptr), s = display.textSize(string, state(ptr).font);
        return { width: Math.round(s.width * VIRTUAL / Math.max(1, p.width)), height: Math.round(s.height * VIRTUAL / Math.max(1, p.height)) };
    }

    function print(ptr, x, y, string, { until = 0, color = null } = {}) {
        if (string === "") return;
        const v = state(ptr), s = x === null || y === null ? textSize(ptr, string) : null;
        if (x === null) x = (VIRTUAL - s.width) / 2;
        if (y === null) y = (VIRTUAL - s.height) / 2;
        v.texts.push({ x, y, text: string, font: v.font, color: color === null ? v.fontColor : color, until });
        if (v.texts.length > 1024) v.texts.shift();
    }

    const asFloat = v => { const b = new DataView(new ArrayBuffer(4)); b.setUint32(0, v); return b.getFloat32(0); };
    const timed = (time, color) => ({ until: Date.now() + asFloat(time), color: color === 0 ? null : union.u32(color) });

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

        fn("setTransparency", 1, (self, alpha) => { state(self).alpha = Math.max(0, Math.min(255, alpha | 0)); });
        fn("setBlend", 1, (self, value) => { const b = union.u32(value); set(self, "blend", b); state(self).add = b === BLEND_ADD; });
        fn("setColor", 1, (self, color) => { state(self).color = union.u32(color); });
        fn("getColor", 1, (self, result) => { union.u32(result, state(self).color); return result; });
        fn("setFlags", 1, (self, flags) => set(self, "flags", get(self, "flags") | flags));
        fn("clearFlags", 1, (self, flags) => set(self, "flags", get(self, "flags") & ~flags));
        fn("hasFlag", 1, (self, flags) => (get(self, "flags") & flags) === (flags | 0));
        fn("insertBack", 1, (self, name) => { state(self).back = text(name).trim().toUpperCase(); });

        fn("blit", 0, self => { blit(self); });
        fn("blitText", 0, self => { blitText(self); });
        fn("drawItems", 0, self => { drawChildren(self); });
        fn("insertItem", 2, (self, child) => {
            if (child === 0 || child === self) return;
            detach(child);
            state(child).owner = self;
            state(self).children.push(child);
            pixels(child);
        });
        fn("removeItem", 1, (self, child) => { if (child !== 0 && state(child).owner === self) detach(child); });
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

        fn("setFont", 1, (self, name) => { state(self).font = text(name).trim().toUpperCase() || FONT; });
        fn("getFontName", 1, (self, result) => { makeText(result, state(self).font); return result; });
        fn("setFontColor", 1, (self, color) => { state(self).fontColor = union.u32(color); });
        fn("fontY", 0, self => textSize(self, "A").height);
        fn("fontSize", 1, (self, string) => textSize(self, text(string)).width);

        fn("print", 3, (self, x, y, s) => print(self, x | 0, y | 0, text(s)));
        fn("printCX", 2, (self, y, s) => print(self, null, y | 0, text(s)));
        fn("printCY", 2, (self, x, s) => print(self, x | 0, null, text(s)));
        fn("printCXY", 1, (self, s) => print(self, null, null, text(s)));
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
        /// the frame begins: the engine clears the texts of the screen
        begin() {
            items = [];
            const v = state(screenPtr);
            v.texts = v.texts.filter(t => t.until !== 0);
        },
        /// how much is drawn so far, and the windows that stay on the screen
        get count() { return items.length + state(screenPtr).texts.length + state(screenPtr).children.length; },
        /// the picture of the frame
        end() {
            drawChildren(screenPtr);
            blit(screenPtr);
            return items;
        }
    };
}

exports.createViews = createViews;
