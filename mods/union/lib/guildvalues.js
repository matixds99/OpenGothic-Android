// The guilds that the scripts say nothing about. Gil_Values of The Chronicles of Myrtana has no row for GIL_FRIENDLY_HUMAN (63), a guild of the
// people of the quests. A character of the original engine is made with values of its own (zCAIPlayer::SetVob, the constructor of oCNpc), and
// oCAniCtrl_Human::SetScriptValues puts only those over them that are not 0. OpenGothic takes the 0: such a character could not turn at all
// (TURN_SPEED), and every floor that is not quite flat was a slope that nobody can walk on (SLIDE_ANGLE). The bandit whom Jorn follows stood on
// the bridge, went one step and stood again.
"use strict";

const FIRST = 15, HUMANS = 16;              // the engine of OpenGothic gives the guilds 1-14 the values of GIL_HUMAN, the original 0-15
const FUNCTION = "UNION_GUILD_VALUES";
// the values of the original for a body of the size of a man
const ENGINE = { TURN_SPEED: 150, SLIDE_ANGLE: 50, STEP_HEIGHT: 75, WATER_DEPTH_KNEE: 50, WATER_DEPTH_CHEST: 151, JUMPLOW_HEIGHT: 105, JUMPMID_HEIGHT: 205, JUMPUP_HEIGHT: 200,
    FALLDOWN_HEIGHT: 500 };
const SAYS = ["TURN_SPEED", "SLIDE_ANGLE", "WATER_DEPTH_CHEST"];        // a guild that has none of these has no row at all

/// `call(name)`: a function of the scripts, undefined when they do not have it
function createGuildValues({ call, log }) {
    let told = false, done = "";
    return {
        /// the scripts of a game are loaded: the function for them. `sc`: the Script of compiler.js
        script(sc) {
            told = false;
            const count = f => { const s = sc.find(`C_GILVALUES.${f}`); return s === null ? 0 : s.count; };
            const size = Math.min(...SAYS.map(count));
            if (sc.find("GIL_VALUES") === null || size <= FIRST) return "";
            const fields = Object.keys(ENGINE).filter(f => count(f) >= size), lines = [];
            for (let g = FIRST; g < size; ++g) {
                const empty = SAYS.map(f => `Gil_Values.${f}[${g}] == 0`).join(" && ");
                const values = fields.map(f => `Gil_Values.${f}[${g}] = ${g < HUMANS ? `Gil_Values.${f}[1]` : ENGINE[f]};`).join(" ");
                lines.push(`if (${empty}) { ${values} n += 1; };`);
            }
            return `func int ${FUNCTION}() { var int n; n = 0; ${lines.join(" ")} return n; };`;
        },
        /// every frame, with the name of the world ("" without one) and the number of the game: Gil_Values is made again with every game that is loaded
        tick(world, game) {
            if (world === "") { done = ""; return; }
            const now = `${game} ${world}`;
            if (now === done) return;
            done = now;
            const n = call(FUNCTION);
            if (typeof n !== "number" || n <= 0 || told) return;
            told = true;
            log(`${n} guilds have no values in these scripts: they walk and turn with those of the original engine`);
        }
    };
}

exports.createGuildValues = createGuildValues;
