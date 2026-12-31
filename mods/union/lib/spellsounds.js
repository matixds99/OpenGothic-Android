// The sounds of the runes and scrolls. The game plays the ones of the spells that it casts itself; the Blink (lib/blink.js) is cast here, with an effect
// that has no sound in it, so it takes the one of the teleport. And the log tells once for each spell of the hero which sound it has.
"use strict";

const TELEPORT = ["SPELLFX_TELEPORT_CAST", "SPELLFX_TELEPORT"], USUAL = "MFX_TELEPORT_CAST";   // the effects that know it; the sound of the original scripts
const NAMES = "SPELLFXINSTANCENAMES", CAST = "oCSpell::Cast", LINES = 40;

/// `effects` of the game or null, `first` of lib/places.js (before the hooks: a plugin may cast without the game), `text(name, at)`: a text of the scripts or null
function createSpellSounds({ effects, first = () => false, text = () => null, log = () => { } }) {
    const able = effects !== null && typeof effects.sound === "function", told = new Set();
    let ofJump;
    const soundOf = name => { const i = able && typeof effects.info === "function" ? effects.info(name) : null; return i && i.sound ? String(i.sound) : ""; };
    /// ms, 0: the game does not have it
    const lengthOf = name => name === "" ? 0 : effects.sound(name);

    first(CAST, (self, [spell]) => {
        if (!able || !self || self.isPlayer !== true || told.has(spell) || told.size >= LINES) return undefined;
        told.add(spell);
        const name = `SPELLFX_${String(text(NAMES, spell) || "").toUpperCase()}`, sound = soundOf(name);
        log(`[spell] ${name} of the hero: ${sound === "" ? "no sound in its effect" : lengthOf(sound) > 0 ? `the sound ${sound}` : `the game has no sound ${sound}`}`);
        return undefined;
    });

    return {
        /// the hero has jumped to this place
        jump(x, y, z) {
            if (!able) return false;
            if (ofJump === undefined) {
                ofJump = [...TELEPORT.map(soundOf), USUAL].find(n => lengthOf(n) > 0) || "";
                log(ofJump === "" ? "[blink] the game has no sound of a teleport" : `[blink] the sound ${ofJump}`);
            }
            return ofJump !== "" && effects.sound(ofJump, x, y, z);
        }
    };
}

exports.createSpellSounds = createSpellSounds;
