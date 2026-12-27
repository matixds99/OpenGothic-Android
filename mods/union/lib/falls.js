// A character that has fallen deep: oCNpc::CreateFallDamage. The original engine calls it with the way of the fall in cm (oCAniCtrl_Human::
// CheckFallStates, only at the end of the animations S_FALL and S_FALLB), the character has the height it falls without harm and the damage for
// every metre (oCNpc::fallDownHeight, fallDownDamage), and the damage goes to the character as a message. The game here gives the speed.
"use strict";

const HEIGHT = "UNION_FALL_HEIGHT", DAMAGE = "UNION_FALL_DAMAGE", INT = 2;
const GRAVITY = 0.00098;                    // cm/ms2, of the game
const DEEP = /^S_FALLB?$/i;

/// `call(name, ...args)` of a function of the scripts, undefined when there is none
function createFalls({ call }) {
    const known = new Map();                // guild -> {height, damage}, null: the scripts do not tell
    return {
        /// the scripts of a game are loaded: two functions that read the values of a guild
        script(sc) {
            known.clear();
            if (sc.find("GIL_VALUES") === null) return "";
            const fields = [[HEIGHT, "FALLDOWN_HEIGHT"], [DAMAGE, "FALLDOWN_DAMAGE"]].map(([f, name]) => [f, name, sc.find(`C_GILVALUES.${name}`)]);
            if (fields.some(([, , s]) => s === null || s.type !== INT)) return "";
            return fields.map(([f, name, s]) => `func int ${f}(var int guild) { ${Array.from({ length: s.count }, (_, g) => `if (guild == ${g}) { return Gil_Values.${name}[${g}]; };`).join(" ")} return -1; };`).join(" ");
        },
        /// a world is there: the values are made again with every game that is loaded
        enter() { known.clear(); },
        of(guild) {
            if (!known.has(guild)) {
                const [height, damage] = [HEIGHT, DAMAGE].map(f => call(f, guild | 0));
                known.set(guild, typeof height === "number" && typeof damage === "number" && height >= 0 && damage >= 0 ? { height, damage } : null);
            }
            return known.get(guild);
        }
    };
}

/// the way (cm) that ends with this speed (cm/ms)
const wayOf = speed => speed * speed / (2 * GRAVITY);
/// does the original engine count this fall: only the end of a deep one
const isDeep = c => typeof c.animation !== "function" || (c.animation() || []).some(([name]) => DEEP.test(name));

exports.createFalls = createFalls;
exports.wayOf = wayOf;
exports.isDeep = isDeep;
