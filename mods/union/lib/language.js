// The language of the pages of this mod. The game says "pl" when its setting says so or when the open menu has a word that it knows ("Nowa gra",
// "Ustawienia"), else "en". The options of the Chronicles of Myrtana have only "Gra", "Grafika", "Dźwięk", "Klawiatura": Polish, and our pages
// were English. The names of the categories (menu:categories) tell it.
"use strict";

// at the begin of a name; "Grafika" and "Obraz" are Czech too
const POLISH = /^(dźwięk|klawiatura|mysz|ustawienia|sterowanie|rozgrywka)(?![a-ząćęłńóśźż])/i;

function createLanguage({ log = () => { } } = {}) {
    let polish = false;
    return {
        /// {categories: [{label}]}: the options open
        hear(e) {
            if (polish || !e.categories.some(c => POLISH.test(c.label.trim()))) return;
            polish = true;
            log("the options of the game are Polish, the pages of this mod too");
        },
        /// the language for a page: `asked` is what the game says, its "en" is also "I do not know"
        of: asked => asked === "en" && polish ? "pl" : asked
    };
}

module.exports = { createLanguage };
