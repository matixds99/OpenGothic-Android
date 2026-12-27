// The camera with the plugins of Union. The game gives the mods its camera (camera.state, camera.look, camera.lookAt, camera.space);
// what the camera does with the plugins is made here, the game without them keeps its own camera.
"use strict";

const PADDING = 25;                                       // cm from a wall, as the camera of the game
const SIDES = [0, 90, -90, 180, 45, -45, 135, -135];      // the asked side of a dialog, then the mirrored one, then the others
const FAR_TALK = 1500;                                    // cm: a partner farther than this speaks from far away
const FAR_RANGE = 220;
const BEHIND = 300;                                       // cm: how far behind the hero, when it is not known where the camera was
const WALK = new Set(["Normal", "Melee", "Ranged", "Magic", "FirstPerson"]);

const rad = d => d * Math.PI / 180;
const deg = r => r * 180 / Math.PI;
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const mul = (a, k) => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const len = a => Math.hypot(a.x, a.y, a.z);
/// where the camera looks with the angle `yaw` (the angles of the game: atan2(z, x) of the direction, as the characters turn)
const ahead = yaw => ({ x: Math.cos(rad(yaw)), y: 0, z: Math.sin(rad(yaw)) });

/// A camera of a scene that goes round without a target: no keys of a target, all its keys look the same way and its way is wider
/// than 1 m (the start of New Balance, the tower of Xardas). It looked one way all the time, at the walls. → the box of its way or null
function roundWay(scene) {
    if (scene === null || scene.targets !== 0 || !Array.isArray(scene.way) || scene.way.length <= 2) return null;
    const k0 = scene.way[0];
    const min = { x: k0[0], y: k0[1], z: k0[2] }, max = { ...min };
    for (const k of scene.way) {
        if (Math.hypot(k[3] - k0[3], k[4] - k0[4], k[5] - k0[5]) >= 0.001) return null;
        min.x = Math.min(min.x, k[0]); min.y = Math.min(min.y, k[1]); min.z = Math.min(min.z, k[2]);
        max.x = Math.max(max.x, k[0]); max.y = Math.max(max.y, k[1]); max.z = Math.max(max.z, k[2]);
    }
    return Math.max(max.x - min.x, max.z - min.z) > 100 ? { min, max } : null;
}

/// `cam` is the object `camera` of the game, `hero()` the player or null, `log(text)` the log
function createCamera(cam, hero, log = () => {}) {
    if (cam === undefined || cam === null || typeof cam.state !== "function" || typeof cam.look !== "function") return { frame() {}, stop() {} };
    let scene = "", round = null, talk = null, told = 0, view = null, still = null;

    /// the point of the camera of the hero: his head; a model that is not where he stands (a mod has moved it) gives where he stands
    function heroPoint(p) {
        const h = hero();
        if (h === null || typeof h.x !== "number") return p;
        const at = { x: h.x, y: h.y, z: h.z };
        return len(sub(p, at)) > 400 ? add(at, { x: 0, y: 90, z: 0 }) : p;
    }

    function sceneCamera(s) {
        const name = s.scene.name + "/" + s.scene.way.length;
        if (name !== scene) {
            scene = name;
            round = roundWay(s.scene);
            if (round !== null) log(`the camera of the scene "${s.scene.name}" goes round without a target: it looks at the middle of its way`);
        }
        if (round === null) return;
        let at = { x: (round.min.x + round.max.x) / 2, y: round.min.y - 150, z: (round.min.z + round.max.z) / 2 };
        const h = hero();
        if (h !== null && h.x >= round.min.x && h.x <= round.max.x && h.z >= round.min.z && h.z <= round.max.z) {
            const p = typeof cam.point === "function" ? cam.point(h) : null;
            if (p !== null) at = p;
        }
        cam.lookAt(at.x, at.y, at.z);
    }

    /// where the camera is and where it looks, from the hero and as he stands: `turn` degrees around him
    const turned = (v, turn) => { const c = Math.cos(rad(turn)), s = Math.sin(rad(turn)); return { x: v.x * c - v.z * s, y: v.y, z: v.x * s + v.z * c }; };
    const turnOf = h => typeof h.rotation === "number" ? h.rotation : 0;
    function remember(s) {
        const h = hero();
        if (h === null || typeof h.x !== "number" || !WALK.has(s.mode) || s.target === undefined) return;
        const at = { x: h.x, y: h.y, z: h.z }, seen = { at: sub(s, at), target: sub(s.target, at) };
        if (len(seen.at) > 1500 || len(sub(seen.at, seen.target)) < 1) return;
        view = { at: turned(seen.at, -turnOf(h)), target: turned(seen.target, -turnOf(h)) };
    }

    /// A menu of the hero alone (the rune of the teleport asks where to): there is nobody to look at from the side, and the camera of the dialog, as far
    /// from the two as they are from each other, went over his head. It stays where it was, behind him
    function heroAlone(p0) {
        const h = hero();
        if (h === null || typeof h.x !== "number") return;
        if (still === null) {
            const at = { x: h.x, y: h.y, z: h.z }, seen = view !== null && { at: add(at, turned(view.at, turnOf(h))), target: add(at, turned(view.target, turnOf(h))) };
            const target = seen ? seen.target : add(p0, { x: 0, y: 30, z: 0 });
            const way = sub(seen ? seen.at : sub(target, mul(ahead(turnOf(h)), BEHIND)), target), far = len(way);
            const end = add(target, mul(way, (far + PADDING) / far)), part = typeof cam.space === "function" ? cam.space(target.x, target.y, target.z, end.x, end.y, end.z) : 1;
            still = { target, at: add(target, mul(way, Math.max(Math.min(1, (part * (far + PADDING) - PADDING) / far), 0.1))) };
            if (told < 12) { ++told; log(`[talk] a menu of the hero alone: the camera stays ${seen ? "where it was" : "behind him"}`); }
        }
        cam.look(still.at.x, still.at.y, still.at.z, still.target.x, still.target.y, still.target.z);
    }

    /// the camera of a dialog looks at the two from the direction between them, not from where they look (a character that a mod does
    /// not turn to the other put it at a wall), from a side with room (a small room pulled it into the middle of the two)
    function dialogCamera(t) {
        const p0 = heroPoint(t.player), p1 = t.partner;
        const dist = len(sub(p0, p1));
        if (dist < 1) { talk = null; heroAlone(p0); return; }
        still = null;
        const key = `${t.playerSpeaks}`;
        let target, yaw, range;
        if (dist > FAR_TALK) {
            // someone speaks from far away: the middle of the two is at the walls, the camera looks at the face of the hero
            const h = hero();
            target = add(p0, { x: 0, y: 50, z: 0 });
            yaw = (h !== null && typeof h.rotation === "number" ? h.rotation : 0) + 180 + (t.playerSpeaks ? -30 : 30);
            range = FAR_RANGE;
        } else {
            target = add(mul(add(p0, p1), 0.5), { x: 0, y: 50, z: 0 });
            const d = sub(p0, p1);
            yaw = t.playerSpeaks ? deg(Math.atan2(d.z, d.x)) - 45 : deg(Math.atan2(-d.z, -d.x)) + 45;
            range = Math.max(dist, 120);
        }
        if (talk === null || talk.key !== key) {
            // a new line of another speaker: the side with room, as the original looks for it
            let best = { shift: 0, r: -1 };
            for (const shift of SIDES) {
                const back = sub(target, mul(ahead(yaw + shift), range + PADDING));
                const r = (typeof cam.space === "function" ? cam.space(target.x, target.y, target.z, back.x, back.y, back.z) : 1) * (range + PADDING) - PADDING;
                if (r > best.r + 1) best = { shift, r };
                if (r >= range * 0.85) break;
            }
            if (talk === null && told < 12) {
                ++told;
                log(`[talk] the camera of the dialog: ${Math.round(dist)} cm between the two${dist > FAR_TALK ? ", it looks at the hero" : ""}, a side ${best.shift}°, ${Math.round(Math.max(best.r, 0))} of ${Math.round(range)} cm free`);
            }
            talk = { key, shift: best.shift, range: Math.max(Math.min(best.r, range), 60) };
        }
        const at = sub(target, mul(ahead(yaw + talk.shift), talk.range));
        cam.look(at.x, at.y, at.z, target.x, target.y, target.z);
    }

    return {
        frame() {
            const s = cam.state();
            if (s === null || s.free) { scene = ""; talk = still = null; return; }
            if (s.cutscene) {
                talk = still = null;
                if (s.scene !== null && s.scene !== undefined) sceneCamera(s);
                return;
            }
            scene = "";
            if (s.talk !== null && s.talk !== undefined) dialogCamera(s.talk); else { talk = still = null; remember(s); }
        },
        /// the plugins stop: the camera goes back to the game at once
        stop() { scene = ""; talk = still = view = null; cam.look(null); }
    };
}

exports.createCamera = createCamera;
exports.roundWay = roundWay;
