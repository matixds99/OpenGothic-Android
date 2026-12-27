// Where the fields of a class of the scripts (C_NPC, C_ITEM...) are. The compiled scripts have the place in the object of the original engine
// for every one of them, but the game puts its own places there, of its own classes in C++, as soon as it has loaded the scripts. The plugins
// need the ones of the engine: a number and a function take 4 bytes, a text 20, one field after the other. The fields of a character and of
// a thing begin behind the ones that the engine has itself (oCNpc, oCItem).
"use strict";

const TEXT = 3, SIZE = 4, TEXT_SIZE = 20;

/// `at(index)` gives a symbol or null, `find(name)` too; `bases` {C_NPC: the place of its first field, C_ITEM: ...}, 0 for the others
function createMembers({ at, find, bases = {} }) {
    const known = new Map();                             // NAME of the class -> Map(index -> offset)
    function places(cls) {
        let r = known.get(cls);
        if (r !== undefined) return r;
        const c = find(cls);
        if (c === null || c === undefined) return null;
        known.set(cls, r = new Map());
        let offset = bases[cls] || 0;
        for (let i = c.index + 1; ; ++i) {
            const s = at(i);
            if (s === null || s === undefined || !s.name.toUpperCase().startsWith(cls + ".")) return r;
            r.set(i, offset);
            offset += (s.type === TEXT ? TEXT_SIZE : SIZE) * s.count;
        }
    }
    return {
        /// of the symbol "C_ITEM.NAME", 0 when there is no such field
        offsetOf(s) {
            const dot = s.name.indexOf("."), r = dot < 0 ? null : places(s.name.slice(0, dot).toUpperCase());
            return r === null ? 0 : r.get(s.index) || 0;
        },
        forget: () => known.clear()
    };
}

exports.createMembers = createMembers;
