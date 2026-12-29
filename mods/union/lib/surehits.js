// An arrow that has met somebody hurts him. In oCAIArrow::ReportCollisionToAI the original engine throws the dice first (the skill and the way of the
// arrow); a plugin may take the jump behind them out of the program (six bytes, NOP), the damage is its own work then. The game has the rule
// (rules.configure: sureShots), here is only the look at the program.
"use strict";

const JUMP = { G2: 0x6A1A16 }, NOPS = 0x90909090;

/// `rules` of the game or null, `word(address)`: 4 bytes of the program of the original
function createSureHits({ rules, word, game, log = () => { } }) {
    let given = false;
    return {
        enter() { }, tick() { },
        apply() {
            const at = JUMP[game];
            if (rules === null || at === undefined) return;
            let sure = false;
            try { sure = (word(at) >>> 0) === NOPS; } catch (e) { return; }
            if (sure === given) return;
            given = sure;
            rules.configure({ sureShots: sure });
            log(`[shots] ${sure ? "a plugin has taken the dice out: an arrow that arrives hurts" : "the dice of the game are back"}`);
        }
    };
}

exports.createSureHits = createSureHits;
