// The hero of a modification may have no name (New Balance: name = ""), and then nothing says who he is: "Im'Arah starts ZS_ATTACK against ".
// He is "player" then, for the scripts, the plugins and the log. A hero with a name keeps it.
"use strict";

const NAME = "player";

/// `call(name, ...args)`: a function of the scripts (lib/scriptcalls.js), undefined when they do not have it
function createHeroName({ hero, call, log }) {
    let able = true;
    return {
        /// another game or another world
        enter() { able = true; },
        frame() {
            const h = able ? hero() : null;
            if (h === null || typeof h.name !== "string" || h.name.trim() !== "") return;
            // once: a hero whose name does not stay is not asked again in every frame
            able = false;
            if (call("UNION_HERO_NAME", h, NAME) !== undefined && h.name === NAME) { able = true; log(`the hero has no name in the scripts: he is "${NAME}"`); }
        }
    };
}

exports.createHeroName = createHeroName;
