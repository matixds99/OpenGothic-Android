// The names of the keys (zCInput::GetControlValueByName, GetNameByControlValue). The original makes this table when it makes its input, and that
// does not run here: without it no plugin could read a key of its settings ("LSHIFT + G" in [KEYS]), and all of them were without a key.
// A plugin puts its own names into the table of the original ("NUM PLUS"), so that one is asked too.
"use strict";

/// the English names of the original and the key of DirectInput
const KEYS = new Map([["ESC", 0x01], ["GRAVE ACCENT", 0x29], ["MINUS", 0x0C], ["EQUALS", 0x0D], ["BACKSPACE", 0x0E], ["TAB", 0x0F],
    ["LEFT BRACKET", 0x1A], ["RIGHT BRACKET", 0x1B], ["ENTER", 0x1C], ["LEFT CTRL", 0x1D], ["SEMICOLON", 0x27], ["APOSTROPHE", 0x28],
    ["LEFT SHIFT", 0x2A], ["BACKSLASH", 0x2B], ["COMMA", 0x33], ["PERIOD", 0x34], ["RIGHT SHIFT", 0x36], ["NUM MUL", 0x37], ["LEFT ALT", 0x38],
    ["SPACE", 0x39], ["CAPS LOCK", 0x3A], ["NUMLOCK", 0x45], ["SCROLLLOCK", 0x46], ["NUM 7", 0x47], ["NUM 8", 0x48], ["NUM 9", 0x49],
    ["NUM SUB", 0x4A], ["NUM 4", 0x4B], ["NUM 5", 0x4C], ["NUM 6", 0x4D], ["NUM 1", 0x4F], ["NUM 2", 0x50], ["NUM 3", 0x51], ["NUM 0", 0x52],
    ["NUM DEL", 0x53], ["PIPE", 0x56], ["F11", 0x57], ["F12", 0x58], ["F13", 0x64], ["F14", 0x65], ["F15", 0x66], ["NUM ENTER", 0x9C],
    ["RIGHT CTRL", 0x9D], ["NUM DIV", 0xB5], ["PRINT", 0xB7], ["RIGHT ALT", 0xB8], ["PAUSE", 0xC5], ["HOME", 0xC7], ["CURSOR UP", 0xC8],
    ["PAGE UP", 0xC9], ["CURSOR LEFT", 0xCB], ["CURSOR RIGHT", 0xCD], ["END", 0xCF], ["CURSOR DOWN", 0xD0], ["PAGE DOWN", 0xD1],
    ["INSERT", 0xD2], ["DELETE", 0xD3], ["LEFT OS KEY", 0xDB], ["RIGHT OS KEY", 0xDC], ["CONTEXT", 0x15D], ["MOUSE-Y", 0x205],
    ["WHEEL UP", 0x20A], ["WHEEL DOWN", 0x20B], ["MOUSE LEFT", 0x20C], ["MOUSE RIGHT", 0x20D], ["MOUSE MID", 0x20E], ["MOUSE X1", 0x20F],
    ["MOUSE X2", 0x210], ["MOUSE X3", 0x211], ["MOUSE X4", 0x212], ["MOUSE X5", 0x213]]);
"1234567890".split("").forEach((c, i) => KEYS.set(c, 0x02 + i));
"QWERTYUIOP".split("").forEach((c, i) => KEYS.set(c, 0x10 + i));
"ASDFGHJKL".split("").forEach((c, i) => KEYS.set(c, 0x1E + i));
"ZXCVBNM".split("").forEach((c, i) => KEYS.set(c, 0x2C + i));
for (let i = 1; i <= 10; ++i) KEYS.set(`F${i}`, 0x3A + i);
const NAMES = new Map([...KEYS].map(([name, key]) => [key, name]));

/// the words that the plugins themselves put before a key: "LSHIFT + G"
const MODIFIERS = new Map([["LSHIFT", 0x2A], ["RSHIFT", 0x36], ["LCTRL", 0x1D], ["RCTRL", 0x9D], ["LALT", 0x38], ["RALT", 0xB8]]);
const MORE = new Map([["NUM PLUS", 0x4E]]);

/// the setting of a key as the plugins write it: "LSHIFT + G" -> [0x2A, 0x22]: the key is the last one. null: no key, or one that nobody knows
/// `touch`: a phone, see OF_SCREEN
function combinationOf(text, touch = false) {
    const words = String(text === null || text === undefined ? "" : text).toUpperCase().split(" + ").map(w => w.trim()).filter(w => w !== "");
    if (words.length === 0) return null;
    const last = words.pop(), key = KEYS.get(last) || MORE.get(last) || MODIFIERS.get(last), before = words.map(w => MODIFIERS.get(w) || KEYS.get(w));
    return key === undefined || before.some(k => k === undefined) ? null : [...before, touch && OF_SCREEN.has(last) ? OF_SCREEN.get(last) : key];
}

const ENTRY = 24;                       // {zSTRING name; unsigned short key}

/// The buttons of the touch screen are these keys for the game (sneaking is C, a blow to the left is Z, the slots are 1..0). Here a plugin must not
/// find its own work on them, or sneaking would open a window of New Balance. It gets a key for them that no keyboard has (the free numbers of
/// DIK_*): a button of the mod can press it (combinationOf)
const FREE = [0x5A, 0x5B, 0x5C, 0x5D, 0x5E, 0x5F, 0x60, 0x61, 0x62, 0x63, 0x67, 0x68, 0x69, 0x6A, 0x6B, 0x6C, 0x6D, 0x6E, 0x6F];
const OF_SCREEN = new Map([..."ABCDLMQXZ1234567890"].map((name, i) => [name, FREE[i]]));
const FREE_NAMES = new Map([...OF_SCREEN].map(([name, key]) => [key, name]));

/// `answer` of lib/objects.js; `text`, `makeText`: a zSTRING is read, written; `touch`: a phone
function defineKeyNames({ union, answer, text, makeText, touch = false }) {
    /// the table of the original: its size is read by the first instruction of GetControlValueByName (push ecx; mov eax, [size])
    let table = 0;
    function* own() {
        const size = table === 0 ? 0 : union.u32(table + 8), first = table === 0 ? 0 : union.u32(table);
        if (first === 0 || size > 1000) return;
        for (let i = 0; i < size; ++i) yield [text(first + i * ENTRY), union.u16(first + i * ENTRY + 20)];
    }
    const [begin] = answer("zCInput::GetControlValueByName", "", name => {
        const wanted = text(name).toUpperCase();
        if (touch && OF_SCREEN.has(wanted)) return OF_SCREEN.get(wanted);
        if (KEYS.has(wanted)) return KEYS.get(wanted);
        for (const [n, key] of own()) if (n.toUpperCase() === wanted) return key;
        return 0;
    });
    if (union.u8(begin) === 0x51 && union.u8(begin + 1) === 0xA1) table = union.u32(begin + 2) - 8;
    answer("zCInput::GetNameByControlValue", "", (result, key) => {
        let name = NAMES.get(key & 0xFFFF) || (touch ? FREE_NAMES.get(key & 0xFFFF) : undefined);
        if (name === undefined) for (const [n, k] of own()) if (k === (key & 0xFFFF)) { name = n; break; }
        makeText(result, name === undefined ? "" : name);
        return result;
    });
}

/// for the log
const nameOfKey = key => NAMES.get(key) || FREE_NAMES.get(key) || `0x${key.toString(16)}`;

module.exports = { defineKeyNames, combinationOf, nameOfKey };
