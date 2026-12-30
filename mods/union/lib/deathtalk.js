// For the log: what the scripts have asked the plugins about a character that the hero has killed (is it a boss, how many learning points does it give),
// and what the plugins keep with it. The reward for a kill is given by the scripts of a mod with these answers: when it is missing, the log shows why.
"use strict";

const WAIT = 3000, KILLS = 25, ASKED = 60, LINE = 2000;       // ms after the first question; characters, questions of one, letters of a line

/// `kept(c)` what the plugins keep with a character (lib/remembered.js) or null
/// `born(c)`: what its instance function tells the plugins, `reward(c)` more for the log about one that should have given learning points (once)
function createDeathTalk({ kept, log, born = () => "", reward = () => "" }) {
    let rewards = 0;
    const mine = new Set(), dead = new Map(), done = new Set();   // numbers: whom the hero has hit; number -> {c, left, asked}; told already
    const key = c => c.serial === undefined ? c.id : c.serial;
    const short = v => typeof v === "string" ? JSON.stringify(v) : v !== null && typeof v === "object" ? (v.isPlayer === true ? "hero" : v.instance || "?") : String(v);
    return {
        /// combat:damage
        hit(e) {
            const { attacker, victim } = e || {};
            if (attacker && victim && attacker.isPlayer === true && victim.isPlayer !== true && mine.size < 500) mine.add(key(victim));
        },
        /// a function of a plugin has answered the scripts
        asked(name, args, answer) {
            if (mine.size === 0 || done.size >= KILLS) return;
            const c = args[0];
            if (c === null || typeof c !== "object" || typeof c.health !== "number" || c.health > 0) return;
            const k = key(c);
            if (!mine.has(k) || done.has(k)) return;
            if (!dead.has(k)) dead.set(k, { c, left: WAIT, asked: new Set() });
            const { asked } = dead.get(k);
            if (asked.size < ASKED) asked.add(`${name}(${args.slice(1).map(short).join(",")})=${short(answer)}`);
        },
        tick(dt) {
            for (const [k, d] of dead) {
                if ((d.left -= dt) > 0) continue;
                dead.delete(k); done.add(k);
                let own = null;
                try { own = d.c.valid === false ? null : kept(d.c); } catch (e) { }
                log(`[death] ${d.c.name || d.c.instance}: the scripts have asked ${[...d.asked].join(" ")}`.slice(0, LINE));
                log(`[death] ${d.c.name || d.c.instance}: the plugins keep ${own === null ? "nothing" : JSON.stringify(own)}`.slice(0, LINE));
                try {
                    const first = born(d.c), more = rewards > 0 ? "" : reward(d.c);
                    if (first !== "") log(`[death] ${d.c.name || d.c.instance}: its instance ${d.c.instance} gives ${first}`.slice(0, LINE));
                    if (more !== "") { ++rewards; log(`[death] ${more}`); }
                } catch (e) { log(`[death] ${e.message}`); }
            }
        },
        newGame() { mine.clear(); dead.clear(); done.clear(); }
    };
}

exports.createDeathTalk = createDeathTalk;
