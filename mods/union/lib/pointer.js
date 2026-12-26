// The mouse and the keys for the windows of the plugins. There is no mouse on a phone: while a plugin shows one (a window with the picture of a cursor,
// or the mouse of Windows),
// a finger moves it, a tap is a click, a swipe up or down is the wheel, and the button "back" is the key Escape.
"use strict";

const ESCAPE = 0x01, LEFT = 0x20C, WHEEL_UP = 0x20A, WHEEL_DOWN = 0x20B;    // keys of zCInput
const VIRTUAL = 8192;
const TAP = 250, STEP = 450;            // of 8192: a finger that has moved less is a tap; one step of the wheel
const PATIENCE = 20;                    // frames that a plugin has to close its window

function createPointer({ union, display, views }) {
    let down = new Set(), waiting = [];                 // keys of this frame, and the ones of the next frames
    let from = null, wheelAt = 0, moved = false, closing = 0, on = false;

    /// a mouse is shown: a window with the picture of a cursor, or the mouse of Windows (ShowCursor: the windows of New Balance,
    /// crafting, alchemy, the runes, the statistics). An APK without union.cursorShown knows only the first
    /// only with a window of the plugin on the screen: a plugin shows the mouse of Windows for other things too (the window of the game is
    /// not in the front), and the controls of the game must not be gone then
    const shown = () => views.hasCursor() || (typeof union.cursorShown === "function" && union.cursorShown() && views.hasWindow());

    function moveTo(x, y) {
        const s = display.size();
        if (union.cursor) union.cursor(Math.max(0, Math.round(x * (s.width || 800) / VIRTUAL)), Math.max(0, Math.round(y * (s.height || 600) / VIRTUAL)));
    }

    function touch({ x, y, phase }) {
        if (phase === "down") { from = { x, y }; wheelAt = y; moved = false; moveTo(x, y); return; }
        if (from === null) return;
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
            if (!on || name !== "Escape") return false;
            waiting.push(ESCAPE);
            closing = PATIENCE;
            return true;
        },
        isDown: key => down.has(key),
        isToggled: key => down.has(key),
        isOn: () => on,
        /// for the log: a window of a plugin covers the screen, and what has the mouse
        state() {
            const big = views.hasWindow();
            return { big, text: big ? `${views.describe()}; the cursor of the plugin: ${views.hasCursor() ? "yes" : "no"}, the mouse of Windows: ${typeof union.cursorShown === "function" ? (union.cursorShown() ? "shown" : "hidden") : "unknown"}` : "" };
        },
        /// after a frame of the plugins. A key is down for one of their frames, then up for one
        next() {
            on = shown();
            if (!on) { waiting = []; from = null; closing = 0; }
            if (closing > 0 && --closing === 0) { views.close(); on = shown(); }
            down = down.size > 0 || waiting.length === 0 ? new Set() : new Set([waiting.shift()]);
        }
    };
}

exports.createPointer = createPointer;
exports.LEFT = LEFT;
