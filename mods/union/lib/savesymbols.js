// A savegame made before an update of the modification. It keeps the numbers of the symbols of the scripts (characters, items, functions of the
// states, dialogs) and a new GOTHIC.DAT has other ones: "Cannot init USE_GOLDGOODS_STR: not an instance". The game asks here for the new numbers:
//   save:symbols  {names, kinds, kindsNow, exact, map}: map becomes an Int32Array, the number of the savegame -> the number now, -1: none
//   save:lost     {kind: "item"|"npc", name, visual, value, id, symbol}: a thing without a symbol, found by its look
// A savegame of this version has the names of all its functions and instances (exact). An older one knows only the names of its variables and of
// the characters and items in use, the rest lies between them: "F" is the symbol before "F.PAR0", and between two known symbols the kinds of the
// symbols are the same but for one block that was added or removed.
"use strict";

const { T, F, OP } = require("./compiler.js");

const INSTANCE = 1, VARIABLE = 2;            // the kinds of common/scripting/gameapi.h, SavedSymbols::Kind
const ROW = 6, TYPE = 0, FLAGS = 1, PARENT = 3, ADDRESS = 4;            // parser.table().data
const ITEM_FIELDS = { VISUAL: "visual", NAME: "name", VALUE: "value", MUNITION: "munition", OWNER: "owner", MAGIC: "magic", ON_EQUIP: "on_equip", ON_UNEQUIP: "on_unequip", ON_STATE: "on_state" };

/// the places of the longest row of known symbols that are in the same order now
function inOrder(map) {
    const tail = [], prev = new Int32Array(map.length).fill(-1);
    for (let i = 0; i < map.length; i++) {
        const v = map[i];
        if (v < 0) continue;
        let a = 0, b = tail.length;
        // nearly always it goes at the end
        if (b > 0 && map[tail[b - 1]] < v) a = b;
        while (a < b) { const m = (a + b) >> 1; if (map[tail[m]] < v) a = m + 1; else b = m; }
        if (a > 0) prev[i] = tail[a - 1];
        tail[a] = i;
    }
    const out = new Int32Array(tail.length);
    for (let k = tail.length - 1, i = k < 0 ? -1 : tail[k]; k >= 0; k--, i = prev[i]) out[k] = i;
    return out;
}

/// The symbols o0..o1 of the savegame lie in n0..n1 now. same(o, n): can they be the same symbol
function fillGap(same, o0, o1, n0, n1, map) {
    const lenO = o1 - o0, lenN = n1 - n0, d = lenN - lenO, least = Math.min(lenO, lenN);
    let pre = 0, suf = 0, n = 0;
    while (pre < least && same(o0 + pre, n0 + pre)) pre++;
    while (suf < least && same(o1 - 1 - suf, n1 - 1 - suf)) suf++;
    const put = (from, to, by) => { for (let i = from; i < to; i++) if (map[o0 + i] < 0) { map[o0 + i] = n0 + i + by; n++; } };
    if (d === 0) {
        put(0, pre, 0);
        if (pre < lenO) put(lenO - suf, lenO, 0);
        return n;
    }
    // One block is added (d > 0) or removed: everything before the first place where it can be and behind the last one is known
    const gone = d < 0 ? -d : 0, first = Math.max(0, lenO - gone - suf), last = Math.min(pre, least);
    if (first <= last) { put(0, first, 0); put(last + gone, lenO, d); }
    return n;
}

/// {map, named, placed, lost}: names and kinds of the savegame, the names and the kinds now
function matchSymbols(names, kinds, namesNow, kindsNow, exact) {
    const at = new Map(), map = new Int32Array(names.length).fill(-1);
    for (let i = namesNow.length - 1; i >= 0; i--) at.set(namesNow[i], i);
    let named = 0, placed = 0, lost = 0;
    for (let i = 0; i < names.length; i++) {
        if (names[i] === "") continue;
        const n = at.get(names[i]);
        if (n === undefined || !exact && kindsNow[n] !== kinds[i]) { if (exact) lost++; continue; }
        map[i] = n;
        named++;
    }
    if (exact) return { map, named, placed, lost };
    for (let i = 1; i < names.length; i++) {
        if (map[i] < 1 || map[i - 1] >= 0 || names[i - 1] !== "") continue;
        const dot = names[i].indexOf(".");
        if (dot < 1 || namesNow[map[i] - 1] !== names[i].slice(0, dot) || kindsNow[map[i] - 1] !== kinds[i - 1]) continue;
        map[i - 1] = map[i] - 1;
        placed++;
    }
    const known = inOrder(map);
    // the name of a variable is known, so another one is another variable, and the function before its parameter is another function
    const same = (o, n) => kinds[o] === kindsNow[n] && (kinds[o] !== VARIABLE || names[o] === namesNow[n]) &&
        !(kinds[o] !== VARIABLE && kinds[o + 1] === VARIABLE && names[o + 1].includes(".") && names[o + 1] !== namesNow[n + 1]);
    let o0 = 0, n0 = 0;
    for (let k = 0; k <= known.length; k++) {
        const o1 = k < known.length ? known[k] : names.length, n1 = k < known.length ? map[known[k]] : namesNow.length;
        if (o1 > o0 && n1 >= n0) placed += fillGap(same, o0, o1, n0, n1, map);
        o0 = o1 + 1;
        n0 = n1 + 1;
    }
    for (let i = 0; i < map.length; i++) if (map[i] < 0 && kinds[i] === INSTANCE) lost++;
    return { map, named, placed, lost };
}

/// What the code of an instance writes into its fields, {NAME: [value, ...]}. It is read and not run: a world is being loaded.
/// `calls`: how deep the functions that it calls are read
function readFields({ names, data }, value, code, prefix, start, calls = 3) {
    const out = {}, view = new DataView(code.buffer, code.byteOffset, code.byteLength);
    const member = s => names[s] !== undefined && names[s].startsWith(prefix) ? names[s].slice(prefix.length) : null;
    const plain = v => {
        if (v === null || v.s === undefined) return v === null ? null : v.v;
        const m = member(v.s);
        if (m !== null) return out[m] === undefined || out[m][v.at] === undefined ? null : out[m][v.at];
        return data[v.s * ROW + FLAGS] & F.CONST ? value(v.s, v.at) : null;
    };
    let left = 4000;
    const read = (address, depth) => {
        const stack = [], pop = () => stack.length > 0 ? stack.pop() : null;
        for (; left > 0 && address >= 0 && address < code.length;) {
            const op = code[address], arg = () => view.getInt32(address + 1, true);
            let size = 1;
            left--;
            switch (op) {
                case OP.PUSHI: stack.push({ v: arg() }); size = 5; break;
                case OP.PUSHV: case OP.PUSHVI: stack.push({ s: arg(), at: 0 }); size = 5; break;
                case OP.PUSHVV: stack.push({ s: arg(), at: code[address + 5] }); size = 6; break;
                case OP.MOVI: case OP.MOVVF: case OP.MOVS: {
                    const to = pop(), from = pop(), m = to === null || to.s === undefined ? null : member(to.s);
                    if (m === null) break;
                    // a number that is a function or an instance is its symbol
                    const isSymbol = from !== null && from.s !== undefined && data[from.s * ROW + TYPE] >= T.FUNC;
                    const v = isSymbol ? from.s : plain(from);
                    if (v !== null) (out[m] = out[m] || [])[to.at] = v;
                    break;
                }
                case OP.MOVSS: case OP.MOVF: case OP.MOVVI: case OP.ADDMOVI: case OP.SUBMOVI: case OP.MULMOVI: case OP.DIVMOVI: pop(); pop(); break;
                case OP.BL:             // a function that sets the fields, as a prototype does
                    stack.length = 0;
                    if (depth < calls) read(arg(), depth + 1);
                    stack.push(null);
                    size = 5;
                    break;
                case OP.BE: stack.length = 0; stack.push(null); size = 5; break;
                case OP.GMOVI: size = 5; break;
                case OP.NOP: break;
                case OP.RSR: case OP.B: case OP.BZ: return;                // a condition: the rest is not known
                case OP.PLUS: case OP.NEGATE: case OP.NOT: case OP.CMPL: pop(); stack.push(null); break;
                default: pop(); pop(); stack.push(null);
            }
            address += size;
        }
    };
    const parent = data[start * ROW + PARENT];
    if (parent >= 0 && data[parent * ROW + TYPE] === T.PROTOTYPE) read(data[parent * ROW + ADDRESS], 0);
    read(data[start * ROW + ADDRESS], 0);
    return out;
}

const itemKey = (visual, name, value) => `${String(visual).toUpperCase()}|${name}|${value}`;
const npcKey = (id, name) => `${id}|${name}`;

function createSaveSymbols({ log = () => {} } = {}) {
    let items = new Map(), npcs = new Map();        // the look -> {symbol, ...}, null: more than one looks so
    const add = (to, key, e) => to.set(key, to.has(key) ? null : e);

    /// the characters and the items that no symbol of the savegame has: a lost one can be only one of them
    function readLooks(table, parser, map) {
        const { names, data } = table, taken = new Uint8Array(names.length);
        items = new Map();
        npcs = new Map();
        for (const n of map) if (n >= 0) taken[n] = 1;
        let code = null;
        for (let i = 0; i < names.length; i++) {
            if (taken[i] || data[i * ROW + TYPE] !== T.INSTANCE || !(data[i * ROW + FLAGS] & F.CONST)) continue;
            let c = data[i * ROW + PARENT];
            for (let k = 0; k < 8 && c >= 0 && data[c * ROW + TYPE] !== T.CLASS; k++) c = data[c * ROW + PARENT];
            const cls = c < 0 ? "" : names[c];
            if (cls !== "C_ITEM" && cls !== "C_NPC") continue;
            if (code === null) code = new Uint8Array(parser.code());
            const f = readFields(table, (s, k) => parser.value(s, k), code, `${cls}.`, i, cls === "C_NPC" ? 0 : 3), first = (n, d) => f[n] === undefined || f[n][0] === undefined ? d : f[n][0];
            if (cls === "C_NPC") { if (f.ID !== undefined && f.NAME !== undefined) add(npcs, npcKey(first("ID"), first("NAME")), { symbol: i }); continue; }
            const e = { symbol: i };
            for (const [n, key] of Object.entries(ITEM_FIELDS)) if (n !== "VISUAL" && n !== "NAME" && n !== "VALUE") e[key] = n === "ON_STATE" ? [0, 1, 2, 3].map(k => (f[n] || [])[k] || 0) : first(n, 0);
            add(items, itemKey(first("VISUAL", ""), first("NAME", ""), first("VALUE", 0)), e);
            add(items, itemKey(first("VISUAL", ""), first("NAME", ""), ""), e);
        }
    }

    return {
        /// save:symbols
        match(e, parser) {
            const table = parser.table(), r = matchSymbols(e.names, e.kinds, table.names, e.kindsNow, e.exact);
            e.map = r.map;
            log(`the savegame is from other scripts (${e.names.length} symbols, now ${table.names.length}): ${r.named} found by their names, ` +
                `${r.placed} by their place, ${r.lost} ${e.exact ? "functions and instances" : "instances"} are not known`);
            readLooks(table, parser, r.map);
        },
        /// save:lost
        lost(e) {
            const known = e.kind === "npc" ? npcs.get(npcKey(e.id, e.name)) : items.get(itemKey(e.visual, e.name, e.value)) || items.get(itemKey(e.visual, e.name, ""));
            if (known) Object.assign(e, known);
            log(`${e.kind === "npc" ? "the character" : "the item"} "${e.name}" of the savegame is ${known ? "found by its look" : "not in the scripts any more"}`);
        },
    };
}

module.exports = { createSaveSymbols, matchSymbols, readFields, inOrder };
