// The help of New Balance: seven subjects on the left, the pages of one on the right. On a PC the key KEY_SHOW_HELP (H) opens it, as the text
// "Menu pomocy: H" in the corner says, and the arrows and Escape are its keys. On a phone a tap on this text opens it, a tap on a subject
// chooses it, a swipe to the side or a tap on the right or the left half of a page turns the page, the button "back" closes it. The text is there
// once in a game, so the settings of the mod have a row for the help too.
"use strict";

const { combinationOf } = require("./keynames.js");

const HINT = "RX_STR_HELP_SHOW_START", TITLE = "RX_STR_HELP_MENU";      // texts of the scripts: in the corner, over the window
const KEYS = { left: 0xCB, right: 0xCD, up: 0xC8, down: 0xD0 };
const AROUND = { left: 250, right: 1500, up: 200, down: 500 };          // of 8192: a finger is bigger than the letters
const PATIENCE = 60;                    // frames that the plugin has to open its window
const COLUMN = 2900;                    // the subjects are left of the line
const SIDE = 700, TAP = 250;            // a swipe to the side, a finger that has moved less than TAP is a tap

const TEXTS = {
    pl: { label: "Menu pomocy", hint: "poradnik moda; na klawiaturze H", later: "otwiera się dopiero po pierwszej rozmowie z Xardasem", asked: "wróć do gry: pomoc otworzy się sama" },
    en: { label: "Help", hint: "the guide of the mod; H on a keyboard", later: "it opens only after the first talk with Xardas", asked: "go back to the game: the help opens there" }
};

/// `text(name)`: a text of the scripts, null without it. `press(keys)`: down in the next frame of the plugins (DIK_*). `setting(key)`: a key of
/// [KEYS] in Gothic.ini, undefined without it. `ready()`: the game goes on, no menu is over it. `allowed()`: the plugin opens the help now.
/// `close()`: the menu of the game goes away, null: this app cannot
function createHelpWindow({ text, press, setting, phone = false, ready = () => true, allowed = () => true, close = null, log = () => { } }) {
    let hint = null, subjects = null, middle = 4096, steps = [], rest = false, from = null, asks = false, waiting = 0;
    const clean = t => String(t === undefined || t === null ? "" : t).trim(), known = new Map();
    /// a text of the scripts stays the same in a game
    const named = name => { if (!known.has(name)) { const t = clean(text(name)); if (t === "") return ""; known.set(name, t); } return known.get(name); };
    const keysOfHelp = () => { const own = setting("KEY_SHOW_HELP"); return combinationOf(own === undefined || own === null ? "H" : own, phone); };
    function start() {
        const keys = keysOfHelp();
        if (keys === null) return false;
        steps = [keys]; waiting = PATIENCE;
        return true;
    }

    /// what the plugins have drawn in their last frame
    function after(picture) {
        const show = named(HINT), title = named(TITLE), was = subjects !== null;
        hint = subjects = null;
        if (show === "" && title === "") return;
        if (waiting > 0 && --waiting === 0) log("the plugin has not opened its help");
        const texts = picture.filter(p => clean(p.text) !== "" && clean(p.text) !== "|");
        const over = title === "" ? undefined : texts.find(p => clean(p.text) === title);
        const column = over === undefined ? [] : texts.filter(p => p.x < COLUMN && p.y > over.y);
        // the column: under the title and at one place from the left, more than one subject
        const x = Math.min(...column.map(p => p.x)), rows = column.filter(p => Math.abs(p.x - x) < 20).sort((a, b) => a.y - b.y);
        if (rows.length > 2) { waiting = 0; subjects = rows; middle = (COLUMN + 7780) / 2; }
        else if (show !== "") hint = texts.find(p => clean(p.text).startsWith(show)) || null;
        if (was !== (subjects !== null)) { steps = []; from = null; log(subjects !== null ? `the help of the plugin is open, ${subjects.length} subjects` : "the help of the plugin is closed"); }
    }

    /// the subject that is shown now has a color of its own
    function chosen() {
        const count = new Map();
        for (const r of subjects) count.set(r.color, (count.get(r.color) || 0) + 1);
        return subjects.findIndex(r => count.get(r.color) === 1);
    }
    function choose(y) {
        const near = subjects.reduce((best, r, i) => Math.abs(r.y + 120 - y) < Math.abs(subjects[best].y + 120 - y) ? i : best, 0), now = chosen();
        const step = subjects.length > 1 ? subjects[1].y - subjects[0].y : 440;
        if (now < 0 || Math.abs(subjects[near].y + 120 - y) > step) return;
        for (let i = 0; i < Math.abs(near - now); ++i) steps.push(near > now ? KEYS.down : KEYS.up);
    }

    return {
        isOpen: () => subjects !== null,
        after,
        /// just before a frame of the plugins. A key is up for a frame before it comes again
        before() {
            if (asks && ready()) { asks = false; if (subjects === null) start(); }
            if (rest) { rest = false; return; }
            if (steps.length === 0) return;
            const k = steps.shift();
            press(Array.isArray(k) ? k : [k]);
            rest = true;
        },
        /// a tap on a free place of the game, 0..8192: true when it was the text in the corner
        tap({ x, y }) {
            if (hint === null || x < hint.x - AROUND.left || x > hint.x + AROUND.right || y < hint.y - AROUND.up || y > hint.y + AROUND.down) return false;
            return start();
        },
        /// the row in the settings of the mod: [label, hint], and a tap on it. Without the texts of the help there is none
        exists: () => named(TITLE) !== "",
        row(l) { const s = TEXTS[l] || TEXTS.en; return [s.label, !allowed() ? s.later : asks ? s.asked : s.hint]; },
        ask() { if (!allowed()) return; asks = true; if (close !== null) close(); },
        /// a finger on the open window
        touch({ x, y, phase }) {
            if (subjects === null) return;
            if (phase === "down") { from = { x, y }; return; }
            if (phase !== "up" || from === null) return;
            const dx = x - from.x, dy = y - from.y;
            from = null;
            if (Math.abs(dx) >= SIDE && Math.abs(dx) > Math.abs(dy)) steps.push(dx < 0 ? KEYS.right : KEYS.left);
            else if (Math.max(Math.abs(dx), Math.abs(dy)) > TAP) return;
            else if (x < COLUMN) choose(y);
            else steps.push(x < middle ? KEYS.left : KEYS.right);
        },
        newGame() { hint = subjects = null; steps = []; rest = false; from = null; asks = false; waiting = 0; known.clear(); }
    };
}

module.exports = { createHelpWindow, NORMAL: { KEY_SHOW_HELP: "H" } };
