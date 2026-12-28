// The Chronicles of Myrtana: a sign on the letters and the books that the hero has not read yet (INIT_UNREADDOCUMENTSFEATURE of its scripts). The scripts
// keep what he has read in DOCUMENTSREADSTATES, the place there is the nutrition of the item, and write it when he uses one (scripthooks.js,
// oCItem::GetStateEffectFunc). On the PC they paint the sign with the views of the old engine, here the game does (hud:label).
"use strict";

const STATES = "DOCUMENTSREADSTATES", WANTED = "UNREADDOCUMENTSLABELENABLED", PICTURE = "READ_DOCS_LABEL.TGA", DOCS = 64;   // ITEM_KAT_DOCS

/// `symbol(name, at)`: a number of the scripts, null without it. `hud`: configure, refreshLabels. `hasImage(name)`
function createUnread({ symbol, hud, hasImage }) {
    let there = null;
    const active = () => {
        if (there === null) there = symbol(STATES, 0) !== null && hasImage(PICTURE);
        return there;
    };
    return {
        /// another game or another world: is it there, and what is read
        newGame() {
            there = null;
            if (active()) hud.configure({ labels: true });
        },
        /// hud:label. A program without `nutrition` (up to 0.9.115) has no sign
        label(e) {
            if (e.image || !(e.nutrition > 0) || e.category !== DOCS || !active() || !symbol(WANTED, 0)) return;
            if (symbol(STATES, e.nutrition) !== 0) return;
            e.image = PICTURE;
            e.color = 0xFFFFFF;
        },
        /// player:use: he has read something
        used() { if (active()) hud.refreshLabels(); }
    };
}

exports.createUnread = createUnread;
