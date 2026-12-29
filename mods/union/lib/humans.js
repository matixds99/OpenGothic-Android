// The human guilds of a modification. The original engine has 16 of them (GIL_SEPERATOR_HUM) in its code, and so has OpenGothic. New Balance has
// 21: the hero that is a guardian (guild 19) was a monster for the game, with nothing in Gil_Values. He slid down every ground, could not open his
// bag and could not cast a spell. The border is the one of the scripts here, and the guilds above 15 get the values of GIL_HUMAN, as the engine
// gives them to the first ones.
"use strict";

const ENGINE = 16;                          // GIL_SEPERATOR_HUM of the engine
const HUMAN = 1, INT = 2;
const VALUES = "UNION_HUMAN_GUILDS";        // the function for the scripts

/// the number of a constant of the scripts, `without` when they have none. `sc`: the Script of compiler.js
function constant(sc, name, without) {
    const s = sc.find(name);
    if (s === null || s.type !== INT || !sc.isConst(s)) return without;
    const v = sc.get(s, 0);
    return typeof v === "number" && v > 0 ? v : without;
}

/// `call(name)`: a function of the scripts, `read(name)`: a number of the scripts that are loaded already, null without it
function createHumans({ call, log, read = () => null }) {
    let last = ENGINE, orcs = 0, told = false, scanned = false;
    const guildOf = c => c !== null && typeof c === "object" && typeof c.guild === "number" ? c.guild : -1;
    return {
        /// the scripts of a game are loaded: the function for them, "" when they have the guilds of the original
        script(sc) {
            last = constant(sc, "GIL_SEPERATOR_HUM", ENGINE);
            orcs = constant(sc, "GIL_SEPERATOR_ORC", 0);
            told = false; scanned = true;
            if (last <= ENGINE) return "";
            const rooms = constant(sc, "GIL_PUBLIC", -1), guilds = [];
            // GIL_PUBLIC are the portal rooms, not a guild of characters. The engine leaves its own one out (15)
            for (let g = ENGINE - 1; g < last; ++g) if (g !== rooms) guilds.push(g);
            const values = sc.find("GIL_VALUES") === null ? [] : FIELDS.map(f => sc.find(`C_GILVALUES.${f}`)).filter(s => s !== null && s.count >= last);
            if (values.length === 0) return "";
            const lines = values.flatMap(s => { const f = s.name.split(".")[1]; return guilds.map(g => `Gil_Values.${f}[${g}] = Gil_Values.${f}[${HUMAN}];`); });
            return `func void ${VALUES}() { ${lines.join(" ")} };`;
        },
        /// are there more human guilds than the engine knows
        more: () => last > ENGINE,
        border: () => last,
        /// a world is there: Gil_Values is made again with every game that is loaded
        enter() {
            if (!scanned) {
                // The mod was started in a game that runs (switched off and on in the menu of the mods): nobody has shown it the scripts. The hero of
                // the guild 19 was a monster then until a savegame was loaded, and a monster has no bag
                scanned = true;
                last = read("GIL_SEPERATOR_HUM") || ENGINE;
                orcs = read("GIL_SEPERATOR_ORC") || 0;
            }
            if (last <= ENGINE || call(VALUES) === undefined || told) return;
            told = true;
            log(`the guilds up to ${last - 1} are human in these scripts (${ENGINE - 1} in the engine): they move and fight like people`);
        },
        /// oCNpc::IsHuman and oCNpc::IsMonster of the game: undefined where the engine is right
        isHuman(c) { const g = guildOf(c); return last > ENGINE && g >= ENGINE && g < last ? 1 : undefined; },
        isMonster(c) {
            const g = guildOf(c);
            if (last <= ENGINE || g < ENGINE) return undefined;
            return g <= last ? 0 : orcs > last ? (g < orcs ? 1 : 0) : undefined;
        }
    };
}

const FIELDS = ["WATER_DEPTH_KNEE", "WATER_DEPTH_CHEST", "JUMPUP_HEIGHT", "SWIM_TIME", "DIVE_TIME", "STEP_HEIGHT", "JUMPLOW_HEIGHT", "JUMPMID_HEIGHT", "SLIDE_ANGLE",
    "SLIDE_ANGLE2", "DISABLE_AUTOROLL", "SURFACE_ALIGN", "CLIMB_HEADING_ANGLE", "CLIMB_HORIZ_ANGLE", "CLIMB_GROUND_ANGLE", "FIGHT_RANGE_BASE", "FIGHT_RANGE_FIST",
    "FIGHT_RANGE_G", "FIGHT_RANGE_1HS", "FIGHT_RANGE_1HA", "FIGHT_RANGE_2HS", "FIGHT_RANGE_2HA", "FALLDOWN_HEIGHT", "FALLDOWN_DAMAGE", "BLOOD_DISABLED",
    "BLOOD_MAX_DISTANCE", "BLOOD_AMOUNT", "BLOOD_FLOW", "BLOOD_EMITTER", "BLOOD_TEXTURE", "TURN_SPEED"];

exports.createHumans = createHumans;
