// What a potion, a book or a plant gives for good: "+2 Siła", "+2 Mana" on the screen. Many things of the mods change an attribute without a word. When
// the scripts say it themselves (PrintScreen of B_RaiseAttribute), nothing is added.
"use strict";

const AFTER = 700;                      // ms after the use: a plugin may do it a little later than the script
const EVERY = 200;                      // ms: how often the attributes are looked at without it
const NAMES = {
    pl: { strength: "Siła", dexterity: "Zręczność", mana: "Mana", health: "Zdrowie", stamina: "Wytrzymałość", intellect: "Inteligencja" },
    en: { strength: "Strength", dexterity: "Dexterity", mana: "Mana", health: "Health", stamina: "Stamina", intellect: "Intelligence" }
};
const MESSAGES = ["PrintScreen", "AI_PrintScreen", "Print"];

/// `hero()` the player or null, `more()` {stamina, intellect}: what a mod counts itself, a number or null. `watch(name, fn)` is scripts.watch, `say(text)` a message
function createGains({ hero, more, watch, say, language }) {
    let known = null, who = null, open = null, since = 0;
    const heard = [];                                        // {text, at}: what the scripts have written, `time` runs with the frames
    let time = 0;
    function look(h) { return { strength: h.strength, dexterity: h.dexterity, mana: h.maxMana, health: h.maxHealth, ...more() }; }
    /// the scripts have said it: a text with this number
    const told = by => heard.some(m => (m.text.match(/\d+/g) || []).includes(String(by)));
    function check(h) {
        const now = look(h), names = NAMES[language()] || NAMES.en;
        for (const k of Object.keys(names)) {
            const by = now[k] - open.from[k];
            if (!Number.isInteger(by) || by <= 0 || typeof open.from[k] !== "number") continue;
            open.from[k] = now[k];
            if (!told(by)) say(`+${by} ${names[k]}`);
        }
    }
    for (const name of MESSAGES) watch(name, args => { const text = args.find(a => typeof a === "string"); if (text !== undefined) heard.push({ text, at: time }); });
    return {
        /// player:use, after the function of the thing has run
        used() {
            const h = hero();
            if (h === null || known === null || who !== h.serial) return;
            // a second thing at once: what the first one gave is said already
            if (open !== null) check(h);
            open = { from: open === null ? known : look(h), left: AFTER };
            check(h);
        },
        tick(dt) {
            time += dt;
            while (heard.length > 0 && time - heard[0].at > AFTER) heard.shift();
            const h = hero();
            if (h === null) { known = open = null; return; }
            if (who !== h.serial) { who = h.serial; known = open = null; since = EVERY; }
            if (open !== null) {
                check(h);
                if ((open.left -= dt) > 0) return;
                open = null; since = EVERY;
            }
            if ((since += dt) < EVERY) return;
            since = 0;
            known = look(h);
        },
        newGame() { known = open = null; since = EVERY; heard.length = 0; }
    };
}

exports.createGains = createGains;
