// What the scripts of The Chronicles of Myrtana 2.0 do with the objects of the original engine (its models, its sky, its menus): the tables of the dice, the
// cups and tic-tac-toe, the bridges and the stones that fall, the rain and the snow of the story, the credits, the pages that take mana, the flute.
// OpenGothic has no such objects in its memory, so the last functions of the scripts ask here, and here the game does it (world, screen, npc).
"use strict";

const NEEDS = ["NPC_GETCURRENTMOB", "NPC_GETMOBBYVOBNAME", "MOB_STARTANIMATION", "MORPHMESH_STARTANIMATION", "MORPHMESH_STOPANIMATION", "STARTRAINNOW",
    "SNOW_START", "SNOW_LOOP", "SNOW_STOP", "STR_MG102_SNOW_PARTICLE", "TELEPORTHEROTOVOB", "TELEPORTHEROTOPOS", "ISDOCUMENTSHOWNONSCREEN", "FORCEEXITDOCUMENT",
    "STOPALLSOUNDSBYNPCSLOT", "STARTCREDITS", "GAME_RUNTIMECONFIG", "TARGET_DEBUG", "FF_APPLYONCE", "FF_REMOVE", "EXITSESSION"];

const TEXT = `
func int UNION_MOB_OF(var C_NPC npc);
func int UNION_MOB_NAMED(var string vobName);
func int UNION_MOB_PLAY(var int mob, var string aniName);
func int UNION_VOB_PLAY(var string vobName, var string aniName, var int on);
func int UNION_VOB_AT(var string vobName, var int axis);
func void UNION_RAIN(var int weight, var int hours);
func int UNION_SNOW(var string vobName, var int what);
func int UNION_DOCUMENT(var int leave);
func void UNION_QUIET(var C_NPC npc);
func int UNION_CREDITS();
func int Npc_GetCurrentMob(var C_NPC npc) { return UNION_MOB_OF(npc); };
func int Npc_GetMobByVobName(var string vobName) { return UNION_MOB_NAMED(vobName); };
func int Mob_StartAnimation(var int mobPtr, var string aniName) { return UNION_MOB_PLAY(mobPtr, aniName); };
func void MorphMesh_StartAnimation(var string vobName, var string aniName) { var int r; r = UNION_VOB_PLAY(vobName, aniName, 1); };
func void MorphMesh_StopAnimation(var string vobName, var string aniName) { var int r; r = UNION_VOB_PLAY(vobName, aniName, 0); };
func void StartRainNow(var int weight, var int durationHours) { UNION_RAIN(weight, durationHours); };
func void Snow_Loop() { var int r; r = UNION_SNOW(STR_MG102_SNOW_PARTICLE, 2); };
func void Snow_Start() { if (UNION_SNOW(STR_MG102_SNOW_PARTICLE, 1)) { FF_ApplyOnce(Snow_Loop); }; };
func void Snow_Stop() { var int r; r = UNION_SNOW(STR_MG102_SNOW_PARTICLE, 0); FF_Remove(Snow_Loop); };
func void TeleportHeroToVob(var string vobName) {
    if (UNION_VOB_AT(vobName, 3)) { TeleportHeroToPos(UNION_VOB_AT(vobName, 0), UNION_VOB_AT(vobName, 1), UNION_VOB_AT(vobName, 2)); };
};
func int IsDocumentShownOnScreen() { return UNION_DOCUMENT(0); };
func void ForceExitDocument() { var int r; r = UNION_DOCUMENT(1); };
func void StopAllSoundsByNpcSlot(var C_NPC npc, var int slot) { UNION_QUIET(npc); };
func void UNION_CREDITS_END() { if (GAME_RUNTIMECONFIG != TARGET_DEBUG) { ExitSession(); }; };
func void StartCredits() { if (UNION_CREDITS() == 0) { UNION_CREDITS_END(); }; };`;

const CREDITS = ["MENU_CREDITS_MOTD", "MENU_CREDITS_BASE"];
const DAY = 24 * 60;
const TOKENS = 64;                                  // the tables that the scripts have asked for: they use the answer at once
const bits = new DataView(new ArrayBuffer(4));
const bitsOf = f => { bits.setFloat32(0, f); return bits.getInt32(0); };

/// zCSkyControler_Outdoor::SetRainFXWeight: a rain of so many hours of which the part `weight` (0..1) is over at `now` (minutes of the game). The day of the
/// sky begins at noon and the rain does not go over it, then the weather of the day comes back
function rainOf(now, weight, hours) {
    const noon = Math.floor((now + DAY / 2) / DAY) * DAY - DAY / 2, length = Math.min(Math.max(hours, 0) * 60, DAY);
    const from = Math.max(noon, now - Math.min(Math.max(weight, 0), 1) * length), end = noon + DAY;
    return { from, to: Math.min(end, from + length), end };
}
/// how strong it is at `now`: it grows in the first fifth and gets weaker in the last one
function rainAt(rain, now) {
    if (now < rain.from || now >= rain.to) return 0;
    const part = (now - rain.from) / (rain.to - rain.from);
    return Math.min(1, 5 * Math.min(part, 1 - part));
}

/// `world`, `screen`, `scripts` of the game or null; `number(name)`: a variable of the scripts, `hero()`: the character of the player or null
function createScriptWorld({ world, screen, scripts, number, hero, log = () => { } }) {
    const able = world !== null && screen !== null && scripts !== null && typeof scripts.define === "function"
        && [world.vob, world.rain, world.time, screen.menu, screen.document].every(f => typeof f === "function");
    const tables = [];
    let next = 0, credits = null, rain = null, fresh = false, silent = new Set();
    const minutes = () => { const t = world.time(); return t === null ? null : t.day * DAY + t.hour * 60 + t.minute; };
    const token = who => {
        if (world.vob(who) === null) return 0;
        tables[next++ % TOKENS] = who;
        return (next - 1) % TOKENS + 1;
    };
    /// a thing that the world does not have is said once
    const vob = (who, change) => {
        const r = world.vob(who, change);
        if (!r && typeof who === "string" && !silent.has(who)) { silent.add(who); log(`the scripts want ${who}, the world does not have it`); }
        return r || null;
    };
    const answers = {
        UNION_MOB_OF: npc => npc ? token(npc) : 0,
        UNION_MOB_NAMED: name => token(name),
        UNION_MOB_PLAY: (mob, animation) => mob > 0 && tables[mob - 1] !== undefined && vob(tables[mob - 1], { play: animation }) ? 1 : 0,
        UNION_VOB_PLAY: (name, animation, on) => vob(name, on ? { play: animation } : { stop: animation }) ? 1 : 0,
        UNION_VOB_AT: (name, axis) => { const v = vob(name); return v === null ? 0 : axis > 2 ? 1 : bitsOf([v.x, v.y, v.z][axis]); },
        UNION_RAIN: (weight, hours) => { const now = minutes(); if (now !== null) { rain = rainOf(now, weight, hours); fresh = true; } },
        UNION_SNOW: (name, what) => {
            if (what === 0) return vob(name, { shown: false }) ? 1 : 0;
            const he = hero();
            if (he === null) return 0;
            const { x, y, z } = he.position;
            return vob(name, what === 1 ? { shown: true, at: { x, y, z } } : { at: { x, y, z } }) ? 1 : 0;
        },
        UNION_DOCUMENT: leave => screen.document(leave !== 0) ? 1 : 0,
        UNION_QUIET: npc => { if (npc && npc.stopSounds) npc.stopSounds(); },
        /// the session ends when the player has closed them; 0: they are not there, it ends at once
        UNION_CREDITS: () => {
            const left = CREDITS.slice();
            while (left.length > 0 && !screen.menu(left.shift()));
            credits = screen.menu() ? left : null;
            return credits === null ? 0 : 1;
        }
    };
    if (able) for (const [name, fn] of Object.entries(answers)) scripts.define(name, fn);

    return {
        able,
        /// the text for the scripts that are being loaded, or nothing for another modification. `sc`: the Script of compiler.js
        scripts: sc => able && NEEDS.every(n => sc.find(n) !== null) && sc.find("UNION_CREDITS_END") === null ? [{ text: TEXT, merge: "hook", nativeWhile: true, externals: true }] : [],
        tick() {
            fresh = false;
            if (rain !== null) {
                const now = minutes();
                if (now === null) return;
                if (now >= rain.end || now < rain.end - DAY) { rain = null; world.rain(null); } else world.rain(rainAt(rain, now));
            }
            if (credits === null || screen.menu()) return;
            while (credits.length > 0) if (screen.menu(credits.shift())) return;
            credits = null;
            scripts.call("UNION_CREDITS_END");
        },
        /// hud:bars, before the numbers: the health over the limit that a spell gives (OverHealOverlay_*) lies on the right end of the bar
        bars(e) {
            const more = number("OVERHEALSPELL_COUNT") || 0, b = more > 0 ? e.bars.find(b => b.id === "health") : undefined;
            if (b === undefined || !(b.max > 0) || !number("OVERHEALSPELL")) return;
            const r = b.inner || b, color = number("COL_OVERHEAL") >>> 0, part = Math.min(more, b.max), old = b.max - part;
            const at = value => ({ x: r.x + r.width * old / b.max, y: r.y, width: r.width * value / b.max, height: r.height });
            e.items.push({ image: "BAR_OVERHEALBACK.TGA", color, ...at(part) });
            const now = Math.min(b.value, b.max) - old;
            if (now > 0) e.items.push({ image: "BAR_NOCOLOR.TGA", color, ...at(now) });
        },
        newGame() {
            tables.length = 0; next = 0; credits = null; silent = new Set();
            // the scripts of the new world may have asked already
            if (!fresh) rain = null;
        }
    };
}

exports.createScriptWorld = createScriptWorld;
exports.rainOf = rainOf;
exports.rainAt = rainAt;
