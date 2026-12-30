// The names of the types of the engine in a plugin. The SDK of Union keeps the classes of the four games in namespaces, so a plugin asks
// dynamic_cast for "oCItem of Gothic_II_Addon", and the program of the game knows only "oCItem". On a PC Union gives the plugin a dynamic_cast
// of its own that knows both. Here the names in the memory of the plugin become the ones of the game: without that every dynamic_cast to a type
// of the engine gives nothing (the item of a recipe in the windows of crafting of New Balance).
"use strict";

const START = 0x56413F2E;                                 // ".?AV", the decorated name of a class
const NAME = /^\.\?AV(\w+)@Gothic_(?:I|II)_(?:Classic|Addon)@@$/;
const WRITABLE = 0x80000000;

/// `at` = {base, size} of a plugin that is loaded (union.load) → how many types have the name of the game now
function plainTypes(union, { base, size }) {
    if (!base || !size || union.u16(base) !== 0x5A4D) return 0;
    const pe = base + union.u32(base + 0x3C), count = union.u16(pe + 6), first = pe + 24 + union.u16(pe + 20);
    let n = 0;
    for (let i = 0; i < count && i < 96; ++i) {
        const s = first + i * 40;
        if ((union.u32(s + 36) & WRITABLE) === 0) continue;
        // the names are in the data of the file, not in the zeros behind them; a descriptor begins at 4 bytes: vtable, 0, name
        const begin = base + union.u32(s + 12), end = Math.min(begin + Math.min(union.u32(s + 8), union.u32(s + 16)), base + size) - 4;
        for (let a = begin; a <= end; a += 4) {
            if (union.u32(a) !== START) continue;
            const m = NAME.exec(union.str(a));
            if (m === null) continue;
            union.str(a, `.?AV${m[1]}@@`);                // shorter than before
            ++n;
        }
    }
    return n;
}

/// Where the functions of a DLL are that a loaded plugin has taken from it: `names` → Map(name → address), read from its table of imports
function importsOf(union, { base, size }, dll, names) {
    const found = new Map();
    if (!base || !size || union.u16(base) !== 0x5A4D) return found;
    const inside = v => v > 0 && v < size, table = union.u32(base + union.u32(base + 0x3C) + 24 + 96 + 8);
    for (let d = table; inside(d) && inside(union.u32(base + d + 12)); d += 20) {
        if (union.str(base + union.u32(base + d + 12)).toUpperCase() !== dll) continue;
        const look = union.u32(base + d), at = union.u32(base + d + 16);
        for (let i = 0; inside(look) && union.u32(base + look + i * 4) !== 0; ++i) {
            const n = union.u32(base + look + i * 4);
            if (n >= 0x80000000 || !inside(n)) continue;  // by its number
            const name = union.str(base + n + 2);
            if (names.includes(name)) found.set(name, union.u32(base + at + i * 4));
        }
    }
    return found;
}

/// Where the functions `names` of a loaded DLL are → Map(name → address), read from its table of exports
function exportsOf(union, { base, size }, names) {
    const found = new Map();
    if (!base || !size || union.u16(base) !== 0x5A4D) return found;
    const table = base + union.u32(base + union.u32(base + 0x3C) + 24 + 96), count = Math.min(union.u32(table + 24), 65536);
    if (table === base || table >= base + size) return found;
    const [functions, texts, numbers] = [28, 32, 36].map(i => base + union.u32(table + i)), nameAt = i => union.str(base + union.u32(texts + i * 4));
    // the names are in the order of their bytes
    for (const name of names) {
        let from = 0, to = count - 1;
        while (from < to) { const m = from + to >> 1; if (nameAt(m) < name) from = m + 1; else to = m; }
        if (count > 0 && nameAt(from) === name) found.set(name, base + union.u32(functions + union.u16(numbers + from * 2) * 4));
    }
    return found;
}

exports.plainTypes = plainTypes;
exports.exportsOf = exportsOf;
exports.importsOf = importsOf;
