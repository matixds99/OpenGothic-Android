// Windows of the plugins that a key of the keyboard opens and that have no mouse: they are used with the arrows (the statistics of New Balance).
// On a phone the button of the game that opens the same thing opens them, and a finger presses their keys: a swipe to the side or a tap
// on a tab changes the page, a finger up or down moves the text slowly, the button "back" closes them. In a window with a list (the shapes of a druid) a
// finger up or down goes to the next one and a tap chooses it.
"use strict";

const { combinationOf } = require("./keynames.js");

const SHIFT = 0x2A;
const SIDE = 700, TAP = 250;            // of 8192: a swipe to the side, a finger that has moved less than TAP is a tap
const FINGER = 1 / 6;                   // how far the text goes for a move of the finger: with 1 the statistics ran away under it
const NEAR = 60, FAR = 160;             // of 8192: the text is where the finger wants it; so far away the text goes faster
const STILL = 5;                        // frames of a key without a move of the text: it is at the end
const COAST = 220, COAST_MOST = 5000;   // ms that the text goes on after a quick finger, and how far at the most
const SETTLED = 20;                     // frames after that a page is written in the log
const PATIENCE = 40;                    // frames that a plugin has to open its window

/// menu: the menu of the game that it stands in for. key: its name in [KEYS] of Gothic.ini and what the plugin takes itself. script: a function of
/// the scripts that only a mod with this window has. frame, page: the pictures it is known by, the page has its number.
/// tabs: where the tabs are, parts of the frame. keys: the ones of the window; the fast one is held with the others
const WINDOWS = [{
    menu: "MENU_STATUS", key: "KEY_MAINSTATS", normal: "B", script: "REFRESHSTATUSMENUDATA", frame: /^ASTMENU(\.TGA)?$/, page: /^ASTBACKINFO(\d+)(\.TGA)?$/,
    tabs: { count: 5, first: 0.162, step: 0.167, top: 0.08, bottom: 0.31 }, keys: { previous: 0xCB, next: 0xCD, up: 0xC8, down: 0xD0, fast: SHIFT }
}, {
    // the recipes that the hero knows: made like the statistics, only the button NB opens it
    menu: "", key: "KEY_CRAFTREC", normal: "C", script: "REFRESHCRAFTMENUDATA", frame: /^ASTCRFT(\.TGA)?$/, page: /^ASTCRFTINFO(\d+)(\.TGA)?$/,
    tabs: { count: 5, first: 0.162, step: 0.167, top: 0.08, bottom: 0.31 }, keys: { previous: 0xCB, next: 0xCD, up: 0xC8, down: 0xD0, fast: SHIFT }
}, {
    // `list`: no tabs; the first thing of the list has no picture of its own, so the window is known by its paper when it was asked for
    menu: "", key: "KEY_OPEN_DRUID_MENU", normal: "LSHIFT + P", script: "RX_DRUID_CURRENTTRFINDEX", frame: /^LOG_PAPER(\.TGA)?$/, page: /^NB_DRUID_[A-Z]+(\.TGA)?$/,
    list: true, keys: { up: 0xC8, down: 0xD0, choose: 0x21 }
}];
const ROW = 900;                        // of 8192: a finger that has gone so far up or down is one step in a list

/// `setting(key)`: the text of a key in [KEYS], undefined without it. `press(keys)`: down in the next frame of the plugins (DIK_*).
/// `phone`: the letters of the buttons on the screen are other keys (lib/keynames.js). `has(name)`: a function of the scripts. `drawn()`: {back, x, y, width, height} of the pictures of the last frame, also of the ones that are read now
function createWindows({ setting, press, has, drawn, phone = false, log = () => { } }) {
    let open = null, page = 0, box = null, waiting = 0, failed = false, asked = null;
    let steps = [], travel = 0, still = 0, held = 0, texts = new Map();
    let from = null, last = null, sideways = null, speed = 0, told = 0;
    const pagesTold = new Map();            // how many frames a page has been seen
    /// what is on a page, once for each: a page without its texts is explained by the log
    function tell(picture) {
        const n = (pagesTold.get(page) || 0) + 1;
        pagesTold.set(page, n);
        if (n !== SETTLED) return;
        const inside = picture.filter(p => p.text !== undefined && (box === null || (p.x >= box.x && p.x <= box.x + box.width && p.y >= box.y && p.y <= box.y + box.height)));
        const own = inside.filter(p => String(p.text).trim() !== "").slice(0, 4).map(p => `"${p.text}" ${(p.color >>> 0).toString(16)} at ${Math.round(p.x)},${Math.round(p.y)}`);
        note(`page ${page}: ${inside.length} texts, ${own.join("; ") || "all of them empty"}`);
    }
    const note = t => { if (told < 30) { ++told; log(`[window] ${t}`); } };

    const keysOf = w => { const own = setting(w.key); return combinationOf(own === undefined || own === null ? w.normal : own, phone); };
    const rest = () => { steps = []; travel = 0; still = 0; held = 0; from = null; };

    /// the texts that are there once, with their height
    function heights(picture) {
        const all = new Map();
        for (const p of picture) if (p.text !== undefined && String(p.text).trim() !== "") all.set(p.text, all.has(p.text) ? null : p.y);
        return all;
    }
    /// how far the text has moved since the last frame: the middle one of the moves
    function moved(now) {
        const all = [];
        for (const [text, y] of now) { const before = texts.get(text); if (y !== null && before !== undefined && before !== null && y !== before) all.push(y - before); }
        return all.length === 0 ? 0 : all.sort((a, b) => a - b)[all.length >> 1];
    }

    function tabAt(x, y) {
        const { tabs } = open;
        if (box === null) return -1;
        const u = (x - box.x) / box.width, v = (y - box.y) / box.height, i = Math.round((u - tabs.first) / tabs.step);
        return v >= tabs.top && v <= tabs.bottom && u >= 0 && u <= 1 && i >= 0 && i < tabs.count ? i : -1;
    }
    const turn = n => { rest(); for (let i = 0; i < Math.abs(n); ++i) steps.push(n < 0 ? open.keys.previous : open.keys.next); };

    /// a finger on a window with a list
    function rows(x, y, phase) {
        if (phase === "down") { rest(); from = { x, y }; last = { y, moved: false }; return; }
        if (from === null) return;
        for (; Math.abs(y - last.y) >= ROW && steps.length < 8; last = { y: last.y + Math.sign(y - last.y) * ROW, moved: true }) steps.push(y < last.y ? open.keys.down : open.keys.up);
        if (phase !== "up") return;
        if (!last.moved && Math.abs(x - from.x) <= TAP && Math.abs(y - from.y) <= TAP) steps.push(open.keys.choose);
        from = null;
    }

    return {
        /// the game is about to open one of its menus: true when a window of a plugin comes in its place
        opens(menu) {
            const w = WINDOWS.find(x => x.menu !== "" && x.menu === String(menu).toUpperCase());
            if (w === undefined || open !== null || !has(w.script)) return false;
            const keys = keysOf(w);
            if (keys === null) return false;
            // the plugin has not opened it the last time (its conditions): the player gets the menu of the game
            if (failed) { failed = false; note(`${w.menu}: the menu of the game, the plugin did not open its window`); return false; }
            asked = w; steps = [keys]; waiting = PATIENCE;
            return true;
        },
        /// a button of this mod opens the window of this key: false when these scripts do not have it
        ask(key) {
            const w = WINDOWS.find(x => x.key === key), keys = w === undefined || open !== null || !has(w.script) ? null : keysOf(w);
            if (keys === null) return false;
            asked = w; steps = [keys]; waiting = PATIENCE;
            return true;
        },
        isOpen: () => open !== null,
        /// a window that has not come yet
        isWaited: () => asked !== null,

        /// just before a frame of the plugins: the keys of the finger
        before() {
            if (steps.length > 0) { const k = steps.shift(); press(Array.isArray(k) ? k : [k]); return; }
            if (open === null || open.list === true || Math.abs(travel) < NEAR) { held = 0; return; }
            // the text goes up when the window goes down
            const key = travel < 0 ? open.keys.down : open.keys.up;
            held = Math.sign(travel);
            press(Math.abs(travel) > FAR ? [open.keys.fast, key] : [key]);
        },
        /// after it: what the plugins have drawn
        after(picture) {
            const list = drawn();
            let now = null, at = null;
            for (const w of WINDOWS) for (const p of list) { const m = w.page.exec(p.back); if (m !== null) { now = w; page = w.list === true ? 0 : Number(m[1]); } else if (w.list === true && (open === w || asked === w) && w.frame.test(p.back)) { now = w; page = 0; } }
            if (now !== null) at = list.find(p => now.frame.test(p.back));
            if (now === null) {
                if (open !== null) { note(`${open.key} is closed`); open = null; rest(); texts = new Map(); }
                if (asked !== null && --waiting <= 0) { failed = asked.menu !== ""; note(`${asked.key}: the plugin has not opened its window`); asked = null; }
                return;
            }
            if (open === null) { open = now; rest(); failed = false; asked = null; note(`${now.key} is open, page ${page}`); }
            if (at !== undefined && at !== null) box = at;
            if (open.list === true) return;
            tell(picture);
            const next = heights(picture), d = moved(next);
            texts = next;
            if (held === 0) { still = 0; return; }
            if (d === 0) { if (++still >= STILL) { travel = 0; still = 0; } return; }
            still = 0;
            travel = Math.sign(travel - d) === held ? travel - d : 0;
        },

        /// a finger on the open window, 0..8192
        touch({ x, y, phase }, now = Date.now()) {
            if (open === null) return;
            if (open.list === true) { rows(x, y, phase); return; }
            if (phase === "down") { rest(); from = { x, y }; last = { y, at: now }; sideways = null; speed = 0; return; }
            if (from === null) return;
            const dx = x - from.x, dy = y - from.y;
            // the first move decides: to the side or up and down
            if (sideways === null && Math.max(Math.abs(dx), Math.abs(dy)) > TAP) sideways = Math.abs(dx) > Math.abs(dy);
            if (sideways === false) {
                const ms = Math.max(1, now - last.at);
                // the last point comes twice, when the finger moves and when it goes up
                if (phase !== "up" || y !== last.y) { speed = (y - last.y) / ms; travel += (last.moved ? y - last.y : dy) * FINGER; last = { y, at: now, moved: true }; }
                else if (ms > 80) speed = 0;
            }
            if (phase !== "up") return;
            from = null;
            if (sideways === false) { travel += Math.max(-COAST_MOST, Math.min(COAST_MOST, speed * COAST)) * FINGER; return; }
            if (sideways === true) { if (Math.abs(dx) >= SIDE) turn(dx < 0 ? 1 : -1); return; }
            const tab = tabAt(x, y);
            if (tab >= 0 && tab !== page) turn(tab - page);
        },
        /// another world, another game
        newGame() { open = null; asked = null; failed = false; rest(); texts = new Map(); }
    };
}

module.exports = { createWindows, WINDOWS };
