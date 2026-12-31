// The meatbugs under the feet of the hero (TrampleMeatbugs of zUtilities, lib/tools.js), and the training dummies.
// The guild alone does not make a meatbug: New Balance gives GIL_MEATBUG to its training dummies, turtles, snakes, rats and wisps. The hero steps up to a
// dummy with every blow, so it was "trampled" after the second one, and nobody has a dead one in the focus.
"use strict";

const REACH = 65, HIGH = 60, STEP = 5;     // cm: how near the bug is, how far above or below the hero, the way that is a step
const EVERY = 100, DUMMIES_EVERY = 1000;   // ms
const AROUND = 4000;                       // cm: where the dummies are looked for, a bow reaches far
const LINES = 120;                         // of the log, about the health of the dummies
const MODEL = "MEATBUG";

/// `constant(name)`: a number of the scripts or null, `on()`: the setting, `sound(n)`: the noise of a bug that dies, `watch(fn)`: fn(c)
/// is called before every hit on somebody
function createTrample({ npcs, constant, on, sound, watch = () => { }, log = () => { } }) {
    let sinceBugs = 0, sinceDummies = DUMMIES_EVERY, step = null, broken = false, told = 0, watched = false, time = 0;
    const held = new Map();                // the dummies that got a blow: id -> { n, health, at, owed }

    // the kind of a monster is in an AIVAR of the scripts of Gothic 2; without it (Gothic 1) the guild and the model say it
    const kindOf = n => { const at = constant("AIV_MM_REAL_ID"); return at === null ? null : n.aiVar(at) || 0; };
    function isBug(n) {
        const id = constant("ID_MEATBUG"), kind = id === null ? null : kindOf(n);
        if (kind !== null && kind !== id) return false;
        const body = n.body;
        return !body || !body.visual || String(body.visual).toUpperCase().replace(/\.MDS$/, "") === MODEL;
    }

    function trample(hero, dt) {
        sinceBugs += dt;
        if (sinceBugs < EVERY) return;
        sinceBugs = 0;
        const from = step, bug = constant("GIL_MEATBUG");
        step = { x: hero.x, y: hero.y, z: hero.z };
        if (!on() || bug === null || from === null || hero.guild > Math.max(16, (constant("GIL_SEPERATOR_HUM") || 0) - 1) || Math.hypot(step.x - from.x, step.z - from.z) < STEP) return;
        for (const n of npcs.nearby(90)) {
            if (n.guild !== bug || n.dead || (n.flags() & 2) !== 0 || Math.hypot(n.x - hero.x, n.z - hero.z) > REACH || Math.abs(n.y - hero.y) > HIGH || !isBug(n)) continue;
            n.kill(hero);
            sound(n);
        }
    }

    /// A dummy shows what the last blow has done: every new blow begins with all of its health, then the effects of it (the bleeding, the poison, the
    /// bonuses) take their part, and there it stays until the next blow. The plugin gives the health back once in a second too, that is taken away
    /// again. The ones that lie dead in a savegame stand again: a new one at the place of the old one. Only the scripts of New Balance have this kind
    function dummies(dt) {
        sinceDummies += dt;
        if (sinceDummies < DUMMIES_EVERY) return;
        sinceDummies = 0;
        if (constant("ID_TRAINING_AIM") === null) return;
        for (const n of npcs.nearby(AROUND)) {
            if (!isDummy(n)) continue;
            // the hits are looked at from the first dummy on, other games and plugins have none
            if (!watched) { watched = true; watch(c => { if (isDummy(c) && !c.dead) blow(c); }); }
            if (n.dead) standUp(n);
        }
    }
    function isDummy(n) {
        const kind = constant("ID_TRAINING_AIM");
        return kind !== null && n.guild === constant("GIL_MEATBUG") && !n.puppet && kindOf(n) === kind;
    }
    const tell = (n, text) => { if (++told <= LINES) log(`[dummy] ${n.name} ${n.id}: ${text}`); };
    function blow(n) {
        const { health, maxHealth } = n;
        if (health < maxHealth) n.setHealth(maxHealth);
        tell(n, `a new blow, health ${health} -> ${n.health}`);
        held.set(n.id, { n, health: maxHealth, at: time, owed: 0 });
    }
    /// the plugin has healed somebody at the end of its hit, which had taken `lost`: a dummy keeps that until the next blow
    function healed(n, lost) {
        if (!isDummy(n) || n.dead) return;
        if (!held.has(n.id)) held.set(n.id, { n, health: n.maxHealth, at: time, owed: 0 });
        held.get(n.id).owed += lost;
    }
    /// in every frame: down is the work of the effects, up is not wanted
    function hold() {
        for (const [id, h] of held) {
            const { n } = h;
            if (n.valid === false || n.dead) { held.delete(id); continue; }
            if (h.owed > 0) {
                const from = Math.min(h.health, n.health);
                h.health = Math.max(1, from - h.owed);
                n.setHealth(h.health);
                tell(n, `the blow itself takes ${h.owed}, health ${from} -> ${n.health}`);
                h.owed = 0;
                continue;
            }
            const now = n.health;
            if (now === h.health) continue;
            if (now < h.health) { tell(n, `${Math.round(time - h.at)} ms after the blow, health ${h.health} -> ${now}`); h.health = now; }
            else { n.setHealth(h.health); tell(n, `${Math.round(time - h.at)} ms after the blow it was healed to ${now}, back to ${n.health}`); }
        }
    }
    function standUp(n) {
        if (broken || !n.instance || typeof npcs.spawn !== "function") return;
        const { name, instance } = n, fresh = npcs.spawn(instance, n.x, n.y, n.z, n.rotation);
        // no new one, or one that is not alive: the old one stays, and it is not tried again and again
        if (!fresh || fresh.dead) { if (fresh) fresh.remove(); broken = true; log(`[dummy] ${name} (${instance}) is dead and cannot stand up again`); return; }
        n.remove();
        log(`[dummy] ${name} (${instance}) was dead, it stands again`);
    }

    return {
        healed,
        tick(hero, dt) { time += dt; trample(hero, dt); dummies(dt); hold(); },
        /// there is no hero: his next place is no step
        lost() { step = null; held.clear(); },
        newGame() { step = null; held.clear(); broken = false; sinceDummies = DUMMIES_EVERY; }
    };
}

exports.createTrample = createTrample;
