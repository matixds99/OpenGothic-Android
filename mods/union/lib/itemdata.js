// An item that nobody has: a plugin makes it from the number of its instance (oCWorld::CreateVob, oCObjectFactory::CreateItem) to read its
// name, its picture and its texts, as a window of crafting does for what a recipe gives. The original engine runs the instance of the
// scripts on the new object. Here a small function of Daedalus reads all fields of the class C_ITEM of an item of the hero, one that he has
// or gets for this moment. The fields lie in the object of the engine as in the class of the scripts (lib/members.js), so nothing about them
// is known here.
"use strict";

const { T } = require("./compiler.js");
const { createMembers } = require("./members.js");

const CLASS = "C_ITEM", FUNCTION = "UNION_ITEM_FIELDS", MARK = "UNION_ITEM_MARK", BETWEEN = "<|>";

/// the numbers and the texts of the class, in the order of the scripts: [{field, type, count, symbol}]. `at(i)` gives a symbol
function fieldsOf(first, at) {
    const out = [];
    for (let i = first + 1; ; ++i) {
        const s = at(i);
        if (s === null || s === undefined || !s.name.toUpperCase().startsWith(CLASS + ".")) return out;
        if (s.type === T.INT || s.type === T.STRING) out.push({ field: s.name.slice(CLASS.length + 1), type: s.type, count: s.count, symbol: s });
    }
}

/// the function for the scripts of the game that are being loaded, "" when they cannot have it. `sc`: the Script of compiler.js
function itemScript(sc) {
    const c = sc.find(CLASS);
    if (c === null || sc.find(FUNCTION) !== null || ["HERO", "ITEM", "CONCATSTRINGS", "INTTOSTRING", "NPC_GETINVITEM"].some(n => sc.find(n) === null)) return "";
    const parts = [];
    for (const { field, type, count } of fieldsOf(c.index, i => i < sc.size ? sc.sym(i) : null)) for (let i = 0; i < count; ++i) {
        const value = `item.${field}${count > 1 ? `[${i}]` : ""}`;
        parts.push(type === T.INT ? `IntToString(${value})` : value);
    }
    if (parts.length === 0) return "";
    // two halves each time: the calls are only a few inside of each other
    const join = (a, b) => b - a === 1 ? parts[a] : `ConcatStrings(${join(a, (a + b) >> 1)}, ConcatStrings(${MARK}, ${join((a + b) >> 1, b)}))`;
    return `const string ${MARK} = "${BETWEEN}";
func string ${FUNCTION}(var int instance) {
    if (Npc_GetInvItem(hero, instance) == -1) { return ""; };
    return ${join(0, parts.length)};
};`;
}

/// `scripts` the object of the game, `hero()` the player or null
function createItemData({ scripts, hero, log }) {
    const known = new Map();                                 // index of the instance -> its fields
    const members = createMembers({ at: i => scripts.symbol(i), find: n => scripts.symbol(n) });
    let layout = null, told = false;

    function read(index) {
        const c = hero(), s = scripts.symbol(index), f = scripts.symbol(FUNCTION);
        if (c === null || s === null || s.type !== T.INSTANCE) return null;
        if (f === null) {
            if (!told) { told = true; log(`the scripts of the game have no ${FUNCTION}: the items that a plugin makes have only a name`); }
            return null;
        }
        if (layout === null) {
            const all = fieldsOf(scripts.symbol(CLASS).index, i => scripts.symbol(i));
            layout = all.flatMap(({ field, type, count, symbol }) => Array.from({ length: count }, (_, i) => ({ field, text: type === T.STRING, at: members.offsetOf(symbol) + i * (type === T.STRING ? 20 : 4) })));
        }
        const has = c.itemCount(s.name) > 0;
        if (!has && !c.addItem(s.name, 1)) return null;
        let line = "";
        try { line = scripts.call(f.index, index) || ""; }
        finally { if (!has) c.removeItem(s.name, 1); }
        const values = line.split(BETWEEN);
        if (values.length !== layout.length) { log(`the item ${s.name} cannot be read: ${values.length} fields of ${layout.length}`); return null; }
        return { instance: s.name.toUpperCase(), fields: layout.map((l, i) => ({ field: l.field, at: l.at, text: l.text ? values[i] : null, number: l.text ? 0 : parseInt(values[i], 10) | 0 })) };
    }

    return {
        /// {instance, fields: [{field: its name, at: the place behind the first field of the class, text or null, number}]}, null without one
        of(index) {
            let r = known.get(index);
            if (r === undefined) {
                try { r = read(index); }
                catch (e) { r = null; log(`the item ${index} cannot be read: ${e.message}`); }
                if (r !== null) known.set(index, r);
            }
            return r;
        },
        /// it has been read already
        has: index => known.has(index),
        /// another game: the scripts are loaded again
        forget() { known.clear(); members.forget(); layout = null; }
    };
}

exports.itemScript = itemScript;
exports.createItemData = createItemData;
