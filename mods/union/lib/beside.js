// A character whose point is inside of a table (the collision of an object, not the level). The game looks for a free place around the point and takes
// one on the floor only when the point sees it: from the inside of an object nothing is seen, so it put him on the top of the object. Two leaders of
// the orcs in their town stood a meter over the floor ("has no free place at the level of its point (11933 567 -1424, ground 559), it stands at
// 11933 658 -1424"). Here he gets the nearest free place on the floor beside it, that is seen from over the object: not behind a wall.
"use strict";

const LOW = 50, HIGH = 180;             // cm: so much over the floor he stands at least and at most
const AT_POINT = 150, SAME = 25;        // cm: he is at his point; his feet are at the top of the object
const NEAREST = 40, FARTHEST = 400, STEP = 20, TURNS = 12;      // the places around the point, in cm, and how many in a circle
const LEVEL = 40, BODY = 70, OVER = 130, PERSON = 110;          // cm: a step of the floor; around him; over the object; from another character

/// `world.ray` and `world.vob` of the game. on(c, point): does he stand so? null or the floor under the object.
/// place(c, point, under, others): the nearest free place {x, y, z} or null
function createBeside(world) {
    const able = world !== null && typeof world.ray === "function" && typeof world.vob === "function";
    const down = (x, from, z, to) => world.ray(x, from, z, x, to, z);
    const between = (a, b) => world.ray(...a, ...b) !== null || world.ray(...b, ...a) !== null;      // a ray does not see the back of a side
    const around = Array.from({ length: TURNS }, (_, i) => [Math.cos(i * 2 * Math.PI / TURNS), Math.sin(i * 2 * Math.PI / TURNS)]);

    function isFree(x, y, z) {
        if (down(x, y + 190, z, y + 10) !== null) return false;                // in or under something
        return [50, 120].every(h => around.every(([dx, dz]) => !between([x, y + h, z], [x + dx * BODY, y + h, z + dz * BODY])));
    }

    function on(c, point) {
        const up = c.y - point.y;
        if (!able || up < LOW || up > HIGH || Math.hypot(c.x - point.x, c.z - point.z) > AT_POINT) return null;
        const top = down(point.x, c.y + SAME, point.z, point.y + 20);
        if (top === null || top.object !== true || Math.abs(top.y - c.y) > SAME) return null;
        const under = down(point.x, point.y + 20, point.z, point.y - 100);
        if (under === null || c.y - under.y < LOW || c.y - under.y > HIGH) return null;
        return world.vob(c) ? null : under;                                     // he sleeps in the bed, sits on the bench
    }

    /// for the log: one who stands so high at his point, but is left there. "" when he does not, or uses something
    function why(c, point) {
        const up = c.y - point.y;
        if (!able || up < LOW || up > HIGH || Math.hypot(c.x - point.x, c.z - point.z) > AT_POINT || world.vob(c)) return "";
        const top = down(point.x, c.y + SAME, point.z, point.y + 20), under = down(point.x, point.y + 20, point.z, point.y - 100);
        const say = h => h === null ? "nothing" : `${Math.round(h.y)}${h.object ? " (an object)" : " (the level)"}`;
        return `over his point there is ${say(top)}, under it ${say(under)}`;
    }

    function place(c, point, under, others) {
        const eye = [c.x, c.y + OVER, c.z];
        for (let r = NEAREST; r <= FARTHEST; r += STEP)
            for (const [dx, dz] of around) {
                const x = point.x + dx * r, z = point.z + dz * r, hit = down(x, under.y + LEVEL, z, under.y - LEVEL);
                if (hit === null) continue;
                if (others.some(o => o.id !== c.id && o.valid !== false && Math.abs(o.y - hit.y) < 200 && Math.hypot(o.x - x, o.z - z) < PERSON)) continue;
                if (between(eye, [x, eye[1], z]) || !isFree(x, hit.y, z)) continue;
                return { x, y: hit.y, z };
            }
        return null;
    }
    return { on, why, place };
}

exports.createBeside = createBeside;
