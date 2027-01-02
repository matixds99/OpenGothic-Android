// The places of the buttons of the plugins on the screen of a phone. The player moves each of them in the editor of the buttons, so a button keeps
// its place (`slot`). The first that wants one has it, the others get a free one of the first four: the later ones belong to one button each (4 the loot, 5 the window NB, 6 the quick wheel).
"use strict";

const COMMON = 4;

/// `all`: [{slot, id, text, image, on, color}], `places`: how many this program has. Returns the list for touch.buttons, null is a free place
function placeButtons(all, places) {
    const at = [], late = [];
    for (const b of all) if (b.slot < places && !at[b.slot]) at[b.slot] = b; else late.push(b);
    for (const b of late) {
        const free = [0, 1, 2, 3].find(i => i < Math.min(COMMON, places) && !at[i]);
        if (free !== undefined) at[free] = b;
    }
    return Array.from(at, b => b ? { id: b.id, text: b.text, image: b.image || "", on: b.on, color: b.color } : null);
}

module.exports = { placeButtons };
