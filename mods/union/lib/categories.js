// The categories of the options that are of no use on a phone: the keys of a keyboard. New Balance has two of them, "Sterowanie podstawowe"
// and "Sterowanie dodatkowe". The game asks with menu:categories when its options open, without this module nothing is hidden.
"use strict";

const KEYS = ["MENU_OPT_CONTROLS", "MENU_OPT_CONTROLS_EXTKEYS"];

function createCategories({ phone, log = () => { } }) {
    let told = false;
    return {
        /// {categories: [{name, label, hidden}]}
        choose(e) {
            if (!phone) return;
            for (const c of e.categories) if (KEYS.includes(c.name.toUpperCase())) c.hidden = true;
            if (told) return;
            told = true;
            log(`the categories of the options: ${e.categories.map(c => `${c.label} ${c.name}${c.hidden ? " (hidden, the keys of a keyboard)" : ""}`).join(", ")}`);
        }
    };
}

module.exports = { createCategories };
