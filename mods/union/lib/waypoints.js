// The way points of the characters as in the original engine.
// 1. A character more than 60 m from the hero does not walk to the point of its routine, OpenGothic puts it there: on the ground right under the point.
//    A point that is a little under the floor of a house gives the ground far below the house: the character stood there and the story waited
//    for him. When the hero comes near, he is put on the floor at his point.
// 2. A character that waits outside of the world (TOT, TOT2) has no ground there and falls for the whole time. The game puts him at the point of his
//    next routine, but his speed stays: he goes through the floor at once and falls on. Kurt was 1000 km under the bed of Jorn (The Chronicles of
//    Myrtana). He is stopped and put on the floor at his point, wherever the hero is.
// 3. AI_AlignToWP turns a character as the nearest way point says (0x6EE3A0 of the original). OpenGothic took the last point that he walked to, also
//    after a scene has put him somewhere else: Jorn stood on the bridge with his back to Marvin.
// 4. A point inside of a table: the game put the character on the top of it (lib/beside.js).
"use strict";

const { createBeside } = require("./beside.js");

const ALIGN = "oCNpc::EV_AlignToFP", NEAR = 300;            // cm: the point that he has walked to, he is still there
const RANGE = 8000, SEARCH_MS = 2000, STILL_MS = 1500, A_FRAME = 8;     // cm around the hero, how often, how long he stands, how many in a frame
const POINT_RANGE = 3000;       // cm: only the points near the hero
const ASIDE = 300, BELOW = 200; // cm: right under his point, and so much lower at least
const LOST = 100000, IDS = 16;  // cm: so far under the hero nothing is but one who falls for ever; the characters that are looked at in a frame
const TRIES = 3, AWAY = 800, LINES = 30, SEEN = 3000;   // cm: for the log, one who has something to say and is not at his point
const BUSY = /ATTACK|FLEE|FOLLOW|GUIDE|TALK|UNCONSCIOUS|DEAD|ESCORT/;
const STARTS = [50, 20, 150], LOWEST = 200;     // cm over the point where the search for the floor begins, and under it where it ends

const FUNCTIONS = [
    ["string", "UNION_WP_GOAL", "var C_NPC a", "return a.wp;", ["C_NPC.WP"]],
    ["string", "UNION_WP_NEAREST", "var C_NPC a", "return Npc_GetNearestWP(a);", ["NPC_GETNEARESTWP"]],
    ["int", "UNION_WP_IMPORTANT", "var C_NPC a, var C_NPC b", "var C_NPC s; var C_NPC o; var int r; s = self; o = other; self = a; other = b; r = Npc_CheckInfo(self, 1); self = s; other = o; return r;",
        ["SELF", "OTHER", "NPC_CHECKINFO"]]
];
/// the functions for the scripts that are being loaded, "" for the ones that they cannot have. `sc`: the Script of compiler.js
function wayScript(sc) {
    if (sc.find("C_NPC") === null) return "";
    return FUNCTIONS.filter(([, name, , , needs]) => sc.find(name) === null && needs.every(n => sc.find(n) !== null)).map(([type, name, args, code]) => `func ${type} ${name}(${args}) { ${code} };`).join("\n");
}

/// `npcs`, `world` of the game or null, `around` of lib/places.js, `hero()`, `call(name, ...)`: a function of the scripts, undefined without it
function createWayPoints({ npcs, world, around, hero, call, now = () => Date.now(), log = () => { } }) {
    const able = npcs !== null && world !== null && typeof npcs.nearby === "function" && typeof world.waypoint === "function" && typeof world.ray === "function";
    const points = new Map(), still = new Map(), told = new Set();
    const beside = createBeside(world), moved = new Map();         // moved: the id -> how often he was put beside an object
    const byId = able && typeof npcs.byId === "function";
    let list = [], at = 0, searched = -Infinity, last = 0, id = 0;
    const note = (key, text) => { if (told.size < LINES && !told.has(key)) { told.add(key); log(`[routine] ${text()}`); } };
    const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), place = p => `${Math.round(p.x)} ${Math.round(p.y)} ${Math.round(p.z)}`;

    function pointOf(name) {
        const key = name.toUpperCase();
        if (!points.has(key)) points.set(key, world.waypoint(name) || null);
        return points.get(key);
    }
    /// the floor at a point, null when there is none near it
    function floorAt(p) {
        for (const up of STARTS) {
            const hit = world.ray(p.x, p.y + up, p.z, p.x, p.y - LOWEST, p.z);
            if (hit) return { x: p.x, y: hit.y, z: p.z };
        }
        return null;
    }
    const isFree = c => c.valid !== false && !c.isPlayer && !c.dead && !c.unconscious && !c.talking && (c.target === null || c.target === undefined) && !BUSY.test(String(c.state || "").toUpperCase());

    /// he stands there. A puppet has no speed and no orders, he is one for this moment only
    function put(c, floor) {
        if (typeof c.setPuppet === "function" && !c.puppet) { c.setPuppet(true); c.setPuppet(false); }
        c.setPosition(floor.x, floor.y + 5, floor.z);
    }

    /// one who falls outside of the world
    function catchHim(c, h) {
        if (c === null || c === undefined || !(c.y < h.y - LOST) || !isFree(c)) return;
        const goal = call("UNION_WP_GOAL", c), to = typeof goal !== "string" || goal === "" || /^TOT/i.test(goal) ? null : pointOf(goal);
        if (to === null || c.y > to.y - LOST) return;
        const floor = floorAt(to), who = c.name || c.instance, deep = Math.round((to.y - c.y) / 100);
        if (floor !== null) put(c, floor);
        note(`${c.id} ${goal} fell`, () => `${who} (${c.id}) was falling, ${deep} m under his point ${goal} at ${place(to)}: ${floor === null ? "there is no floor at it, he falls on" : `he stands there now, ${place(floor)}`}`);
    }
    function catchAll(h) {
        if (last === 0) for (const c of npcs.nearby(1e15) || []) last = Math.max(last, c.id);       // once for a world
        const end = Math.max(last, typeof npcs.count === "function" ? npcs.count() || 0 : 0) + 64;     // and those who come later
        for (let n = 0; n < IDS; ++n) { catchHim(npcs.byId(id), h); id = id >= end ? 0 : id + 1; }
    }

    function look(c, h, time) {
        const goal = isFree(c) ? call("UNION_WP_GOAL", c) : "";
        const to = typeof goal !== "string" || goal === "" || /^TOT/i.test(goal) ? null : pointOf(goal);
        if (to === null || Math.hypot(to.x - h.x, to.y - h.y, to.z - h.z) > POINT_RANGE) { still.delete(c.id); return; }
        const aside = flat(c, to), below = to.y - c.y, isUnder = aside <= ASIDE && below > BELOW;
        if (!isUnder && below < 0 && !((moved.get(c.id) || 0) >= TRIES)) {
            const under = beside.on(c, to), s = still.get(c.id), stands = s !== undefined && s.goal === goal && Math.hypot(c.x - s.x, c.y - s.y, c.z - s.z) <= 5;
            if (under !== null) {
                if (!stands) still.set(c.id, { goal, x: c.x, y: c.y, z: c.z, since: time });
                if (!stands || time - s.since < STILL_MS) return;
                still.delete(c.id);
                const who = `${c.name || c.instance} (${c.id})`, was = `${Math.round(c.y - under.y)} cm over the floor at ${place(s)}, his point ${goal} is inside of an object`;
                const floor = beside.place(c, to, under, [h, ...list]);
                moved.set(c.id, floor === null ? TRIES : (moved.get(c.id) || 0) + 1);
                if (floor === null) { note(`${c.id} ${goal} top`, () => `${who} stands ${was}, and there is no free place beside it`); return; }
                put(c, floor);
                note(`${c.id} ${goal} beside`, () => `${who} is put beside it, he stood ${was}, now ${place(floor)}`);
                return;
            }
            const why = told.size >= LINES || told.has(`${c.id} ${goal} over`) ? "" : beside.why(c, to);
            if (why !== "") note(`${c.id} ${goal} over`, () => `${c.name || c.instance} (${c.id}) stands ${Math.round(-below)} cm over his point ${goal}, at ${place(c)}: ${why}`);
        }
        if (!isUnder && Math.hypot(aside, below) <= AWAY) { still.delete(c.id); return; }
        const s = still.get(c.id);
        if (s === undefined || s.goal !== goal || Math.hypot(c.x - s.x, c.y - s.y, c.z - s.z) > 5) { still.set(c.id, { goal, x: c.x, y: c.y, z: c.z, since: time }); return; }
        if (time - s.since < STILL_MS) return;
        still.delete(c.id);
        const who = c.name || c.instance, where = () => `his point ${goal} is at ${place(to)}, he stood at ${place(s)}`;
        if (isUnder) {
            const floor = floorAt(to);
            if (floor === null || floor.y - c.y <= BELOW) { note(`${c.id} ${goal} none`, () => `${who} (${c.id}) is under his point and there is no floor at it: ${where()}`); return; }
            put(c, floor);
            note(`${c.id} ${goal} put`, () => `${who} (${c.id}) is put on the floor, he was ${Math.round(below / 100)} m under it: ${where()}, now ${place(floor)}`);
        } else if (told.size < LINES && !told.has(`${c.id} ${goal} away`) && call("UNION_WP_IMPORTANT", c, h) === 1) {
            note(`${c.id} ${goal} away`, () => `${who} (${c.id}) has something to say, but he is ${Math.round(Math.hypot(aside, below) / 100)} m from it: ${where()}, state ${c.state}`);
        }
    }

    // the way point for AI_AlignToWP: args [message, -, the name of the point that he has, how far it is in cm (-1: none)]
    around(ALIGN, (self, [, , name, distance], original) => {
        if (!self || (distance >= 0 && distance <= NEAR)) return undefined;
        const nearest = call("UNION_WP_NEAREST", self);
        if (typeof nearest !== "string" || nearest === "" || nearest.toUpperCase() === String(name).toUpperCase()) return undefined;
        const h = hero();
        if (h && Math.hypot(self.x - h.x, self.y - h.y, self.z - h.z) <= SEEN) note(`${self.id} ${nearest} align`, () => `${self.name || self.instance} (${self.id}) turns as ${nearest} says, not ${name === "" ? "as he stands" : `as ${name}, that is ${Math.round(distance / 100)} m away`}`);
        return original([undefined, undefined, nearest]);
    });

    function clear() { points.clear(); still.clear(); moved.clear(); told.clear(); list = []; at = 0; searched = -Infinity; last = id = 0; }
    return {
        /// every frame while a world is there
        tick() {
            if (!able) return;
            const h = hero(), time = now();
            if (!h) { if (list.length > 0) { list = []; still.clear(); } return; }
            if (byId) catchAll(h);
            if (at >= list.length) {
                if (time - searched < SEARCH_MS) return;
                searched = time; at = 0;
                list = npcs.nearby(RANGE) || [];
            }
            for (let n = 0; n < A_FRAME && at < list.length; ++n) look(list[at++], h, time);
        },
        newGame: clear
    };
}

exports.wayScript = wayScript;
exports.createWayPoints = createWayPoints;
