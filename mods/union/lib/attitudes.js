// The attitude of a new character. The original engine runs the script of its instance and only then gives it the attitude that its guild has
// to the hero (the end of oCNpc::InitByScript, attitude and tmp_attitude): what the script of the instance said with Npc_SetAttitude is gone.
// OpenGothic keeps it. New Balance sets ATT_NEUTRAL in B_SetAttributesToChapter for nearly every human, so with it no bandit and no boss
// (Im'Arah) was an enemy before the hero has hit him.
"use strict";

const NEUTRAL = 2;
const RESET = "UNION_GUILD_ATTITUDE";       // lib/scriptcalls.js: the character has only the attitude of its guild
const KEY = "attitudes";                    // savegame: the worlds that are in order
const FEW = 5;

/// `call` gives undefined when the scripts do not have the function. `byId(id)`, `around(radius)`: characters of the world, `hero()`, `call(name, character)` a function of the scripts, `humans()`: GIL_SEPERATOR_HUM,
/// `saved`: {get, set} of the savegame
function createAttitudes({ byId, around, hero, call, humans, saved, log }) {
    const made = new Set();
    let told = false;
    return {
        /// after Npc_SetAttitude and Npc_SetTempAttitude. The script of an instance runs before the character has a place in the world, and then a
        /// function cannot be called yet: it is done in the next frame. An order that comes later (the start of the world, a quest) counts
        set(c) {
            if (c === null || typeof c !== "object" || c.isPlayer === true) return;
            if (c.x === 0 && c.y === 0 && c.z === 0) made.add(c.id);
            else made.delete(c.id);
        },
        /// a frame of the game, in a world
        frame() {
            if (made.size === 0) return;
            let n = 0;
            for (const id of made) { const c = byId(id); if (c !== null && c.valid !== false && call(RESET, c) !== undefined) ++n; }
            made.clear();
            if (n > 0 && !told) { told = true; log(`the attitude of new characters is the one of their guild, as in the original (${n} now), not the one that the script of the instance has set`); }
        },
        /// a world that a savegame of an older version has: its characters still have what the scripts of their instances have set. Such scripts
        /// make nearly all humans neutral; a few of them are the work of a quest and stay
        enter(world) {
            const list = saved.get(KEY, []), done = Array.isArray(list) ? list : [], h = hero(), name = world.toUpperCase();
            if (h === null || done.includes(name)) return;
            saved.set(KEY, [...done, name]);
            const last = humans(), wrong = [];
            let others = 0;
            for (const c of around(1e7)) {
                if (c.isPlayer === true || c.dead || !(c.guild > 0 && c.guild < last)) continue;
                const guild = c.guildAttitude(h);
                if (guild === NEUTRAL) continue;
                if (c.attitude(h) === NEUTRAL && c.permAttitude(h) === NEUTRAL && !made.has(c.id)) wrong.push(c);
                else if (c.permAttitude(h) === guild) ++others;
            }
            if (wrong.length < FEW || wrong.length < others) return;
            if (wrong.filter(c => call(RESET, c) !== undefined).length > 0) log(`an older savegame: ${wrong.length} characters of ${name} were neutral only by the scripts of their instances, they have the attitude of their guild now`);
        }
    };
}

exports.createAttitudes = createAttitudes;
