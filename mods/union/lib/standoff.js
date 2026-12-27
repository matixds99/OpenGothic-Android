// A character that stands in a fight and does nothing. The game keeps the steps of its last move (FightAlgo) until they are done: when one
// of them cannot be done (the target is out of the reach and the way is blocked, the model has no such animation), the character waits for
// ever and is asked for no other move. The original engine throws such a message away. Here a character that has not moved for a while gets
// its orders cleared (Npc_ClearAIQueue, the loop of its state gives new ones), and the log tells what it was doing.
"use strict";

const QUIET = 4000, LOOK = 500, NEAR = 3000;                 // ms without a sign of life; how often they are looked at; cm around the hero
const MOVED = 25;                                             // cm
const FIGHTS = /^ZS_(MM_)?ATTACK$/, BUSY = /ATTACK|PARADE|JUMP|STRAFE|HIT|STUMBLE|FALL|DEAD|MAG|CAST|AIM|SHOOT|RELOAD|DRAW|_2_/;
const MOVES = { 1: "run", 2: "run back", 3: "jump back", 4: "turn", 5: "strafe", 6: "attack", 7: "side", 8: "front", 9: "triple", 10: "whirl", 11: "master", 15: "turn to hit", 17: "parry", 18: "stand up", 19: "wait", 23: "wait longer", 24: "wait" };

/// `nearby(cm)`: the characters around the hero; `moveOf(c)`: the last move of its fight {move, steps, at} or undefined; `script(name, ...)`
/// a function of lib/scriptcalls.js; `reachOf(a, b)` cm or undefined
function createStandoff({ nearby, moveOf, reachOf = () => undefined, script, log, clock = () => Date.now() }) {
    const still = new Map();                                  // a character -> where and since when it stands
    let next = 0, last = 0, lines = 0;

    const key = c => c.serial === undefined ? c.id : c.serial;
    const alive = c => c !== null && typeof c === "object" && c.valid !== false && c.dead !== true && c.unconscious !== true;
    const animations = c => c.animation ? (c.animation() || []).map(a => String(a[0]).toUpperCase()) : [];

    function tell(c, target, playing) {
        if (lines >= 30) return;
        ++lines;
        const far = Math.round(Math.hypot(c.x - target.x, c.z - target.z)), up = Math.round(target.y - c.y), reach = reachOf(c, target), m = moveOf(c);
        log(`[fight] ${c.name || c.instance} has stood for ${QUIET / 1000} s in ${c.state}: target ${target.name || target.instance} (health ${target.health}), ${far} cm away and ${up} cm higher, reach ${reach === undefined ? "not known" : reach}, ` +
            `weapon state ${c.weaponState}, animations ${playing.join(" ") || "none"}, last move ${m === undefined ? "none" : `${MOVES[m.move] || m.move}${m.steps ? ` with the steps ${m.steps.toString(16)} of a plugin` : ""} ${Math.round((clock() - m.at) / 100) / 10} s ago`}. It gets new orders`);
    }

    function frame() {
        const now = clock();
        if (now < next) return;
        next = now + LOOK;
        if (now - last > 4 * LOOK) still.clear();             // the game was paused, or loaded
        last = now;
        const seen = new Set();
        for (const c of nearby(NEAR)) {
            if (!alive(c) || c.isPlayer === true || c.puppet === true || !FIGHTS.test(String(c.state || "").toUpperCase())) continue;
            const target = c.target;
            if (!alive(target)) continue;
            const id = key(c), was = still.get(id), playing = animations(c);
            seen.add(id);
            if (was === undefined || was.target !== key(target) || Math.hypot(c.x - was.x, c.y - was.y, c.z - was.z) > MOVED || playing.some(a => BUSY.test(a))) {
                still.set(id, { x: c.x, y: c.y, z: c.z, target: key(target), since: now });
                continue;
            }
            if (now - was.since < QUIET) continue;
            was.since = now;
            tell(c, target, playing);
            script("UNION_NEW_ORDERS", c);
        }
        for (const id of still.keys()) if (!seen.has(id)) still.delete(id);
    }

    return { frame, newGame() { still.clear(); next = 0; lines = 0; } };
}

exports.createStandoff = createStandoff;
