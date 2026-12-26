// The mouse and the keys for the windows of the plugins. There is no mouse on a phone: while a plugin shows one (a window with the picture of a cursor,
// or the mouse of Windows),
// a finger moves it, a tap is a click, a swipe up or down is the wheel, and the button "back" is the key Escape.
"use strict";

const ESCAPE = 0x01, LEFT = 0x20C, WHEEL_UP = 0x20A, WHEEL_DOWN = 0x20B;    // keys of zCInput
const VIRTUAL = 8192;
const TAP = 250, STEP = 450;            // of 8192: a finger that has moved less is a tap; one step of the wheel
const PATIENCE = 20;                    // frames that a plugin has to close its window

/// the keys of the keyboard of the game (input, the names of key:down) as the keys of DirectInput that the plugins ask (DIK_*)
const DIK = (() => {
    const m = new Map([["Escape", [0x01]], ["Backspace", [0x0E]], ["Tab", [0x0F]], ["Return", [0x1C]], ["Control", [0x1D, 0x9D]],
        ["Shift", [0x2A, 0x36]], ["Alt", [0x38, 0xB8]], ["Space", [0x39]], ["F11", [0x57]], ["F12", [0x58]], ["Pause", [0xC5]],
        ["Home", [0xC7]], ["Up", [0xC8]], ["PageUp", [0xC9]], ["Left", [0xCB]], ["Right", [0xCD]], ["End", [0xCF]], ["Down", [0xD0]],
        ["PageDown", [0xD1]], ["Insert", [0xD2]], ["Delete", [0xD3]]]);
    "1234567890".split("").forEach((c, i) => m.set(c, [0x02 + i]));
    "QWERTYUIOP".split("").forEach((c, i) => m.set(c, [0x10 + i]));
    "ASDFGHJKL".split("").forEach((c, i) => m.set(c, [0x1E + i]));
    "ZXCVBNM".split("").forEach((c, i) => m.set(c, [0x2C + i]));
    for (let i = 1; i <= 10; ++i) m.set(`F${i}`, [0x3A + i]);
    return m;
})();
const NAME_OF = new Map([...DIK].flatMap(([name, codes]) => codes.map(c => [c, name])));
/// the key of DirectInput of a key of the game, 0 for the other keys
const dikOf = name => { const c = DIK.get(name); return c === undefined ? 0 : c[0]; };

function createPointer({ union, display, views, busy = () => false }) {
    let down = new Set(), waiting = [];                 // keys of this frame, and the ones of the next frames
    let from = null, wheelAt = 0, moved = false, closing = 0, on = false, wasBusy = false;
    let moveX = 0, moveY = 0, last = null;             // how far the finger has moved since the plugins asked (zCInput::GetMousePos)
    let fresh = new Set(), toggled = new Set();         // the keys of the keyboard pressed since the last frame of the plugins, in it
    const keyboard = typeof input !== "undefined" && input && typeof input.isDown === "function" ? input : null;
    /// a key of the keyboard is down now (the game keeps them, lib/game_input)
    const held = key => { const name = NAME_OF.get(key); return name !== undefined && keyboard !== null && keyboard.isDown(name); };

    /// a mouse is shown: a window with the picture of a cursor, or the mouse of Windows (ShowCursor: the windows of New Balance,
    /// crafting, alchemy, the runes, the statistics). An APK without union.cursorShown knows only the first
    /// only with a window of the plugin on the screen: a plugin shows the mouse of Windows for other things too (the window of the game is
    /// not in the front), and the controls of the game must not be gone then
    // a big window of a plugin while the hero uses a mob (the menus of alchemy, of the runes): the hero cannot walk then, the finger is for the window
    const shown = () => views.hasCursor() || (views.hasWindow() && ((typeof union.cursorShown === "function" && union.cursorShown()) || busy()));

    function moveTo(x, y) {
        const s = display.size();
        if (union.cursor) union.cursor(Math.max(0, Math.round(x * (s.width || 800) / VIRTUAL)), Math.max(0, Math.round(y * (s.height || 600) / VIRTUAL)));
    }

    function touch({ x, y, phase }) {
        if (phase === "down") { from = { x, y }; last = { x, y }; wheelAt = y; moved = false; moveTo(x, y); return; }
        if (from === null) return;
        // the mouse of the engine moves with the finger: a plugin moves its own cursor by it
        if (last !== null) { const s = display.size(); moveX += (x - last.x) * (s.width || 800) / VIRTUAL; moveY += (y - last.y) * (s.height || 600) / VIRTUAL; }
        last = { x, y };
        if (phase !== "up") moveTo(x, y);
        if (Math.abs(x - from.x) > TAP || Math.abs(y - from.y) > TAP) moved = true;
        if (moved) for (; Math.abs(y - wheelAt) >= STEP && waiting.length < 8; wheelAt += Math.sign(y - wheelAt) * STEP) waiting.push(y > wheelAt ? WHEEL_UP : WHEEL_DOWN);
        if (phase !== "up") return;
        if (!moved) { moveTo(from.x, from.y); waiting.push(LEFT); }
        from = null;
    }

    return {
        touch,
        /// a key of the game: true when the window of a plugin has it
        key(name) {
            const dik = dikOf(name);
            if (dik !== 0) fresh.add(dik);
            if (!on || name !== "Escape") return false;
            waiting.push(ESCAPE);
            closing = PATIENCE;
            return true;
        },
        /// zCInput::KeyPressed, GetState: a key of a window of a plugin, or a key of the keyboard that is down
        isDown: key => down.has(key) || held(key),
        /// zCInput::KeyToggled: pressed in this frame of the plugins
        isToggled: key => down.has(key) || toggled.has(key),
        isOn: () => on,
        busy: () => busy(),
        /// zCInput::GetMousePos: the move of the mouse since the last question, in pixels
        move() { const m = [moveX, moveY]; moveX = moveY = 0; return m; },
        /// for the log: a window of a plugin covers the screen, and what has the mouse
        state() {
            const big = views.hasWindow();
            return { big, text: big ? `${views.describe()}; the cursor of the plugin: ${views.hasCursor() ? "yes" : "no"}, the mouse of Windows: ${typeof union.cursorShown === "function" ? (union.cursorShown() ? "shown" : "hidden") : "unknown"}` : "" };
        },
        /// after a frame of the plugins. A key is down for one of their frames, then up for one
        next() {
            const isBusy = busy();
            if (isBusy && !wasBusy && views.reopen) views.reopen();
            wasBusy = isBusy;
            on = shown();
            if (!on) { waiting = []; from = null; closing = 0; }
            if (closing > 0 && --closing === 0) { views.close(); on = shown(); }
            down = down.size > 0 || waiting.length === 0 ? new Set() : new Set([waiting.shift()]);
            toggled = fresh; fresh = new Set();
        }
    };
}

exports.createPointer = createPointer;
exports.LEFT = LEFT;
exports.dikOf = dikOf;
