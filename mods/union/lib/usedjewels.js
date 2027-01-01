// A ring, an amulet or a belt that is not put on but used. The rings of teleportation and the sleeping bag of New Balance have the flag of a ring or a belt
// for their place in the bag, no ON_EQUIP, and a function for the use (ON_STATE). The original uses them as a map; here the flag alone counted, so
// the ring went on the finger and nothing else happened. Nothing here knows an item of a modification.
"use strict";

const { PLAIN } = require("./places.js");

const TAP = "oCNpc::Equip", PLACE = "oCNpc::EquipItem", FUNCTION = "UNION_ITEM_FUNCTION", FLAGS = "UNION_ITEM_FLAGS", ON = 0, USE = 2;
const JEWEL = 1 << 11 | 1 << 22 | 1 << 24;                  // ITEM_RING, ITEM_AMULET, ITEM_BELT
const WORN = 1 << 1 | 1 << 2 | 1 << 4 | 1 << 9;             // the categories that have a place of their own: weapons, armors, runes

/// `before`, `around` of lib/places.js, `call(name, ...)`: a function of lib/scriptcalls.js, `symbol(name)`: {index} or null, `ready()`: the plugins run
function createUsedJewels({ before, around, call, symbol, ready, log = () => { } }) {
    let using = false;
    function isUsed(self, item) {
        if (!self || self.isPlayer !== true || !item || typeof item !== "object" || (item.flags & JEWEL) === 0 || (item.category & WORN) !== 0 || !ready()) return false;
        const s = symbol(item.instance);
        return s !== null && s !== undefined && call(FUNCTION, s.index, ON) === 0 && call(FUNCTION, s.index, USE) > 0;
    }
    // nothing is put on: the hooks of the plugins for it are not asked (the one of New Balance puts on everything with the flag of a belt or an
    // amulet itself). One that is on a finger from before is taken off by the game
    before(TAP, (self, [item]) => isUsed(self, item) ? PLAIN : undefined);
    before(PLACE, (self, [item]) => { using = isUsed(self, item) && item.equipped !== true; return using ? PLAIN : undefined; });
    around(PLACE, (self, [item], original) => {
        if (!using) return undefined;
        using = false;
        // the game looks at the flags of the thing in the bag: without them it is used. They come back at once, the thing may be gone then
        const { index } = symbol(item.instance), flags = item.flags | 0;
        if (call(FLAGS, index, flags & ~JEWEL) !== 1) return undefined;
        try { log(`[use] ${item.name || item.instance} is used and not put on`); return original(); } finally { call(FLAGS, index, flags); }
    });
}

exports.createUsedJewels = createUsedJewels;
