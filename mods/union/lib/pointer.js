// The mouse and the keys for the windows of the plugins. There is no mouse on a phone: while a plugin shows one (a window with the picture of a cursor,
// or the mouse of Windows),
// a finger moves it, a tap is a click, a swipe up or down is the wheel, and the button "back" is the key Escape. Where the original buys more at
// once with Shift and Control (the window of SnC) a finger that stays does it: the click comes with the key when the finger goes up.
"use strict";

const ESCAPE = 0x01, LEFT = 0x20C, WHEEL_UP = 0x20A, WHEEL_DOWN = 0x20B;    // keys of zCInput
// zCInput::GetState does not ask for a key but for an action of the game (GAME_*), these are the keys that the original gives them
const ACTIONS = new Map([[1, [0xCB]], [2, [0xCD]], [3, [0xC8, 0x11]], [4, [0xD0, 0x1F]], [5, [0x1D, 0x9D]], [6, [0x2A, 0x36]], [8, [0x39]],
    [11, [0x38, 0xB8]], [14, [0x01]], [15, [0x0F]], [17, [0x2D]], [18, [0xD3, 0x1E]], [19, [0xD1, 0x20]], [20, [0x30, 0x2E]], [21, [0x31, 0x26]],
    [22, [0x32]], [23, [0x21]], [28, [0x19]], [29, [0x23]]]);
const LAST_ACTION = 29;
const MODIFIERS = new Set([0x1D, 0x9D, 0x2A, 0x36, 0x38, 0xB8]);
const VIRTUAL = 8192;
const TAP = 250, STEP = 900;            // of 8192: a finger that has moved less is a tap; one step of the wheel
const HOLDS = [[1400, [0x1D], "+50"], [500, [0x2A], "+10"]];     // ms that a finger stays, the keys of the click, what the player sees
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
// a key that is there twice (Shift) counts as the left one: "LSHIFT + G" of a plugin wants the right Shift up
const NAME_OF = new Map([...DIK].map(([name, codes]) => [codes[0], name]));
/// the key of DirectInput of a key of the game, 0 for the other keys
const dikOf = name => { const c = DIK.get(name); return c === undefined ? 0 : c[0]; };

/// `state(key[, value])`: the byte of the original for a key that is down. A plugin that has used the key makes it 0 itself, then the key is up for
/// everyone until it is pressed again. Without it (a program that nobody knows) nothing is used up
function createPointer({ union, display, views, busy = () => false, opened = () => false, state = null, amounts = () => false, say = () => { } }) {
    let down = new Set(), waiting = [];                 // keys of this frame, and the ones of the next frames
    let holds = null;                                   // the actions of the game that count now (withActions), null: the keys
    let from = null, wheelAt = 0, moved = false, closing = 0, on = false, wasBusy = false;
    let moveX = 0, moveY = 0, last = null;             // how far the finger has moved since the plugins asked (zCInput::GetMousePos)
    let since = 0, said = "";                           // when the finger came down, the amount that the player has seen
    let fresh = new Set(), toggled = new Set();         // the keys of the keyboard pressed since the last frame of the plugins, in it
    const keyboard = typeof input !== "undefined" && input && typeof input.isDown === "function" ? input : null;
    /// a key of the keyboard is down now (the game keeps them, lib/game_input)
    const held = key => { const name = NAME_OF.get(key); return name !== undefined && keyboard !== null && keyboard.isDown(name); };

    const told = new Set();                             // the keys that the plugins have been told are down, see `state`
    let combination = null;                             // the keys that a button on the screen presses now
    // the keys that only the loop of the plugins may see (`press` with `alone`), and who has asked for the last of them
    let alone = null, looping = false, report = null;
    const inside = [];                                  // the functions of a plugin that the scripts are in now
    function isDown(key) {
        if (alone !== null && alone.has(key)) {
            const main = key === combination[combination.length - 1];
            if (!looping || inside.length > 0) { if (main) { const who = inside[inside.length - 1] || "a hook of the engine"; report.hidden.set(who, (report.hidden.get(who) || 0) + 1); } return false; }
            const is = answer(key);
            report.keys.add(key);
            if (main) { ++report.asked; if (is) ++report.seen; }
            return is;
        }
        if (alone !== null && looping && inside.length === 0) report.keys.add(key);
        return answer(key);
    }
    function answer(key) {
        // the plugins want every other modifier up, and on the screen walking is Shift and the action is Control
        const up = combination !== null && MODIFIERS.has(key) && !combination.includes(key);
        if (up || !down.has(key) && !held(key)) { if (told.delete(key) && state !== null) state(key, 0); return false; }
        const first = !told.has(key);
        told.add(key);
        if (state === null) return true;
        if (first) state(key, 1);
        return state(key) !== 0;
    }

    /// a mouse is shown: a window with the picture of a cursor, or the mouse of Windows (ShowCursor: the windows of New Balance,
    /// crafting, alchemy, the runes, the statistics). An APK without union.cursorShown knows only the first
    /// only with a window of the plugin on the screen: a plugin shows the mouse of Windows for other things too (the window of the game is
    /// not in the front), and the controls of the game must not be gone then
    // `opened`: a window that is used with keys is open (lib/windows.js); `busy`: a big window of a plugin while the hero uses a mob (the menus of alchemy, of the runes): the hero cannot walk then, the finger is for the window
    const shown = () => views.hasCursor() || (((typeof union.cursorShown === "function" && union.cursorShown()) || busy() || opened()) && views.hasWindow());

    function moveTo(x, y) {
        const s = display.size();
        if (union.cursor) union.cursor(Math.max(0, Math.round(x * (s.width || 800) / VIRTUAL)), Math.max(0, Math.round(y * (s.height || 600) / VIRTUAL)));
    }

    /// the amount of a finger that stays on its place, undefined: one
    const amount = () => from !== null && !moved && amounts() ? HOLDS.find(([ms]) => Date.now() - since >= ms) : undefined;

    function touch({ x, y, phase }) {
        if (phase === "down") { since = Date.now(); said = ""; from = { x, y }; last = { x, y }; wheelAt = y; moved = false; moveTo(x, y); return; }
        if (from === null) return;
        // the mouse of the engine moves with the finger: a plugin moves its own cursor by it
        if (last !== null) { const s = display.size(); moveX += (x - last.x) * (s.width || 800) / VIRTUAL; moveY += (y - last.y) * (s.height || 600) / VIRTUAL; }
        last = { x, y };
        if (phase !== "up") moveTo(x, y);
        if (Math.abs(x - from.x) > TAP || Math.abs(y - from.y) > TAP) moved = true;
        if (moved) for (; Math.abs(y - wheelAt) >= STEP && waiting.length < 8; wheelAt += Math.sign(y - wheelAt) * STEP) waiting.push(y > wheelAt ? WHEEL_UP : WHEEL_DOWN);
        if (phase !== "up") return;
        if (!moved) { const more = amount(); moveTo(from.x, from.y); waiting.push(more === undefined ? LEFT : [...more[1], LEFT]); }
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
        /// zCInput::KeyPressed: a key of a window of a plugin, or a key of the keyboard that is down
        isDown,
        /// zCInput::GetState: the number of an action of the game, the numbers after them are keys
        isActive: action => holds !== null ? holds.has(action) : action <= LAST_ACTION ? (ACTIONS.get(action) || []).some(isDown) : isDown(action),
        /// `fn` runs as if the key were down
        withKey(key, fn) { const before = down; down = new Set([...before, key]); try { return fn(); } finally { down = before; } },
        /// `fn` runs as if the player held these actions of the game (GAME_*) and no other ones, and the left button of the mouse or not
        withActions(actions, left, fn) {
            const before = holds, keys = down;
            holds = new Set(actions); down = new Set(left ? [...keys, LEFT] : [...keys].filter(k => k !== LEFT));
            try { return fn(); } finally { holds = before; down = keys; }
        },
        /// zCInput::KeyToggled: pressed in this frame of the plugins
        isToggled: key => (down.has(key) || toggled.has(key)) && !(told.has(key) && state !== null && state(key) === 0),
        /// a button on the screen presses keys (["LSHIFT", "G"] as DIK_*, the last one is the key itself): they are down until the frame of the
        /// plugins that comes next is over. `event(key)`: the hooks of HandleEvent get it now, as the original sends a key before the frame.
        /// Gives back whether a plugin has asked for the key in it. `only`: nobody but the loop of the plugins sees the keys, not the scripts
        /// that ask with a function of the plugin and not the hooks that the engine runs before the loop: who asks first may use the key up
        press(keys, event, only = false) {
            const key = keys[keys.length - 1];
            combination = keys;
            alone = only ? new Set(keys) : null;
            if (only) report = { asked: 0, seen: 0, used: false, hidden: new Map(), keys: new Set() };
            for (const k of keys) { if (told.delete(k) && state !== null) state(k, 0); down.add(k); }
            event(key);
            return told.has(key);
        },
        /// the loop of the plugins runs in `fn`; the scripts are in the function `name` of a plugin in `fn`
        loop(fn) { looping = true; try { return fn(); } finally { looping = false; } },
        script(name, fn) { inside.push(name); try { return fn(); } finally { inside.pop(); } },
        /// for the log: who has asked for the key that was pressed for the loop alone, null: it was never pressed so
        report: () => report === null ? null : { ...report, keys: [...report.keys], hidden: [...report.hidden].map(([name, n]) => `${name} ${n} times`) },
        /// a plugin has asked for the key while it was down
        isAsked: key => told.has(key),
        isOn: () => on,
        /// a key or a finger is on its way to the plugins, or their window has the mouse
        wants: () => on || down.size > 0 || fresh.size > 0 || toggled.size > 0 || waiting.length > 0 || from !== null || closing > 0,
        busy: () => busy(),
        /// zCInput::GetMousePos: the move of the mouse since the last question, in pixels
        move() { const m = [moveX, moveY]; moveX = moveY = 0; return m; },
        /// for the log: a window of a plugin covers the screen, and what has the mouse
        state() {
            const big = views.hasWindow();
            return { big, text: () => big ? `${views.describe()}; the cursor of the plugin: ${views.hasCursor() ? "yes" : "no"}, the mouse of Windows: ${typeof union.cursorShown === "function" ? (union.cursorShown() ? "shown" : "hidden") : "unknown"}` : "" };
        },
        /// after a frame of the plugins. A key is down for one of their frames, then up for one
        next() {
            const isBusy = busy();
            if (isBusy && !wasBusy && views.reopen) views.reopen();
            wasBusy = isBusy;
            on = shown();
            if (!on) { waiting = []; from = null; closing = 0; }
            if (closing > 0 && --closing === 0) { views.close(); on = shown(); }
            if (alone !== null) { const key = combination[combination.length - 1]; report.used = state !== null && told.has(key) && state(key) === 0; alone = null; }
            down = down.size > 0 || waiting.length === 0 ? new Set() : new Set([waiting.shift()].flat());
            const more = amount();
            if (more !== undefined && said !== more[2]) { said = more[2]; say(said); }
            toggled = fresh; fresh = new Set();
            combination = null;
            for (const key of told) isDown(key);        // the ones that are up now can be pressed again
        }
    };
}

exports.createPointer = createPointer;
exports.LEFT = LEFT;
exports.ESCAPE = ESCAPE;
exports.dikOf = dikOf;
