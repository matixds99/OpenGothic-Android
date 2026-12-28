// The quick saves of zUtilities (QuickSaveMode, PrintQuickSaveLoadInfo): their names have a number that goes on, and in the second mode older ones stay
// longer. The game asks before it writes one and before it loads one (save:quick, load:quick).
"use strict";

const NAME = "QuickSave ", MOST = 1e9;

/// the number of the next one, after the highest of the ones that are there
function nextNumber(saves) {
    let last = 0;
    for (const { name } of saves) if (name.startsWith(NAME)) last = Math.max(last, parseInt(name.slice(NAME.length), 10) || 0);
    return last > 0 && last < MOST ? last + 1 : 1;
}

/// the first slot takes every second save, the next one every fourth, ...: there are fresh saves and also old ones
function spreadSlot(number, slots) {
    let slot = 0;
    for (let n = number; n % 2 === 0; n /= 2) ++slot;
    return slot % slots + 1;
}

/// `mode()` 0: as the game, 1: the names, 2: and the older ones stay. `text()`: {saved, loaded} to tell the player, or null
function createQuickSaves({ mode, text }) {
    const tell = (what, e) => `${what} '${e.name}' #${e.slot}`;
    return {
        save(e) {
            const m = mode(), t = text();
            if (m <= 0) return;
            const number = nextNumber(e.saves);
            e.name = NAME + number;
            if (m === 2) e.slot = spreadSlot(number, e.slots);
            if (t !== null) e.text = tell(t.saved, e);
        },
        load(e) { const t = text(); if (t !== null) e.text = tell(t.loaded, e); }
    };
}

exports.createQuickSaves = createQuickSaves;
exports.nextNumber = nextNumber;
exports.spreadSlot = spreadSlot;
