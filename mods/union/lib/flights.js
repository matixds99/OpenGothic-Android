// The effects that fly: a plugin gives an effect of its own a place where it begins, a place or a character where it goes, a damage and the
// sign of a projectile (oCVisualFX::SetIsProjectile). The game moves only its own spells, so the way, what is met on it and the hit are
// here; the game shows the particles (effects.add, effects.move). Nothing here knows a plugin or a modification.
"use strict";

const SPEED = 1400, SHORTEST = 60, LASTS = 8000;             // cm/s when the effect has no speed; cm: nearer than this it does not fly; ms at most
const MOST = 60, BODY = 45, MAN = 180, MIDDLE = 90;          // at once; half of a man, how high he is and his middle
const FEET = 40;                                             // cm: a place so near to the height of the feet was counted from the character

/// how far along the way (0...1) the character is met: its body is a standing cylinder
function meets(from, way, c, high) {
    const dx = from[0] - c.x, dz = from[2] - c.z, a = way[0] * way[0] + way[2] * way[2], b = dx * way[0] + dz * way[2], r = BODY * Math.max(1, high / MAN);
    const q = dx * dx + dz * dz - r * r;
    let t = 0;
    if (q > 0) {
        const d = b * b - a * q;
        if (a === 0 || d < 0) return null;
        t = (-b - Math.sqrt(d)) / a;
    }
    const y = from[1] + way[1] * t;
    return t >= 0 && t <= 1 && y >= c.y && y <= c.y + high ? t : null;
}
/// the place of a character is its middle in the original, here it is between its feet: a place that a plugin has counted from it goes up
const raised = (p, characters) => characters.some(c => c && Math.abs(p[1] - c.y) < FEET) ? [p[0], p[1] + MIDDLE, p[2]] : p;

/// the names of the particles of an effect for an older app that cannot tell them (effects.info): as the scripts of the game call them
function guess(name) {
    const n = name.replace(/^SPELLFX_/, "");
    return { particles: [`MFX_${n}_CAST`, `MFX_${n}`, `MFX_${n}_INIT`], speed: SPEED, light: 0, sound: "", hit: `${name}_COLLIDEFX`, hitNpc: `${name}_COLLIDEFX` };
}

/// `fx` {info(name), add(particles, x, y, z, options), move(id, x, y, z), remove(id)} of the game, `bang(name, x, y, z)` an effect at a place,
/// `sound(name, x, y, z)`, `ray` as in lib/things.js, `near(cm)` the characters around the hero with him, `hurt(victim, attacker, damage, kind, spell)`
function createFlights({ fx = null, ray = null, near = () => [], objects, hurt = () => 0, bang = () => false, sound = () => false, log = () => { }, clock = () => Date.now() }) {
    const known = new Map(), flying = [], told = new Set();
    let last = 0;
    const works = () => fx !== null && typeof fx.add === "function" && typeof fx.move === "function";

    function infoOf(name) {
        if (!known.has(name)) {
            const i = typeof fx.info === "function" ? fx.info(name) : undefined;
            known.set(name, i === undefined ? guess(name) : i === null || !i.particles ? null : { ...i, particles: [i.particles] });
        }
        return known.get(name);
    }

    /// false: it does not fly (no such particles, too near), the caller plays it as before. `owner` the address of the one who has cast it
    function begin({ name, from, to, owner = 0, damage = 0, kind = 0, spell = 0, done = null }) {
        if (!works() || flying.length >= MOST || ![...from, ...to].every(Number.isFinite)) return false;
        const by = objects.character(owner), hero = near(1).find(c => c.isPlayer === true);
        from = raised(from, [by]); to = raised(to, [by, hero]);
        const way = to.map((v, i) => v - from[i]), long = Math.hypot(...way);
        if (long < SHORTEST) return false;
        const info = infoOf(name);
        if (info === null) return false;
        let id = 0;
        for (const p of info.particles) if ((id = fx.add(p, ...from, info.light > 1 ? { light: Math.min(1000, info.light) } : {})) !== 0) break;
        if (!id) return false;
        const speed = info.speed > 1 ? Math.min(20000, info.speed) : SPEED;
        flying.push({ name, id, info, at: from, one: way.map(v => v / long), left: long, speed, owner, damage, kind, spell, done, since: clock() });
        if (info.sound) sound(info.sound, ...from);
        if (!told.has(name) && told.size < 40) { told.add(name); log(`[spell] ${name} of ${by ? by.isPlayer ? "the hero" : by.name || by.instance : "a plugin"} flies ${Math.round(long)} cm, damage ${Math.round(damage)}`); }
        return true;
    }

    /// whom it may meet: not the one who has cast it, and one of the others only the hero and the target
    const mayMeet = (f, c, ptr) => {
        if (ptr === 0 || ptr === f.owner || c.dead === true || c.valid === false) return false;
        const by = objects.character(f.owner);
        return by === undefined || by.isPlayer === true || c.isPlayer === true || (by.target && by.target.id === c.id) === true;
    };
    function end(f) { fx.remove(f.id); if (f.done !== null) f.done(); }

    /// a step of it: true while it flies on
    function step(f, dt) {
        const l = Math.min(f.left, f.speed * dt / 1000), way = f.one.map(v => v * l);
        const wall = ray === null ? null : ray(...f.at, ...f.at.map((v, i) => v + way[i]));
        let best = wall ? Math.min(1, Math.hypot(wall.x - f.at[0], wall.y - f.at[1], wall.z - f.at[2]) / (l || 1)) : 1.0001, victim = 0;
        for (const c of near(5000)) {
            const ptr = objects.npcObject(c);
            if (!mayMeet(f, c, ptr)) continue;
            const t = meets(f.at, way, c, objects.heightOf(ptr));
            if (t !== null && t < best) { best = t; victim = ptr; }
        }
        const at = f.at.map((v, i) => v + way[i] * Math.min(1, best));
        if (best <= 1) {
            const name = victim !== 0 ? f.info.hitNpc || f.info.hit : f.info.hit;
            if (name) bang(name, ...at);
            if (victim !== 0 && f.damage > 0) hurt(victim, f.owner, f.damage, f.kind, f.spell);
            return false;
        }
        f.at = at; f.left -= l;
        return f.left > 1 && clock() - f.since < LASTS && fx.move(f.id, ...at) !== false;
    }
    /// every frame
    function frame() {
        const now = clock(), dt = Math.min(100, now - last);
        last = now;
        for (let i = flying.length - 1; i >= 0; --i) {
            const f = flying[i];
            let on = false;
            try { on = step(f, dt); } catch (e) { log(`${f.name} of a plugin does not fly on: ${e.message}`); }
            if (!on) { const at = flying.indexOf(f); if (at >= 0) flying.splice(at, 1); end(f); }
        }
    }
    function clear() { for (const f of flying.splice(0)) end(f); }
    return { begin, frame, clear, count: () => flying.length };
}

exports.createFlights = createFlights;
exports.meets = meets;
