// The companions of the hero in The Chronicles of Myrtana 2.0.
// Who can be in the focus: the scripts say it (C_CanFocusNpc), a part of the modification that is outside of the scripts asks them in the original. While the
// hero fights, a companion is not in the focus: it stayed there, and the blows at the enemy next to it went nowhere.
// Whom a companion attacks: a character notices the nearest enemy only, and the scripts let a companion leave it (it swims, it is behind a wall, too far or
// too high). The ones behind it were not looked at then. Here the companion looks at the next ones too, with the same rules of the scripts.
"use strict";

const KEEPS = 200;                      // ms for that an answer of the scripts is good
const FAR = 1500;                       // cm: farther than this the scripts leave an enemy (B_AssessEnemy)
const NEXT = 3;                         // so many other enemies at once
const SAID = 15000;                     // ms between two lines of the log about the same two
const FOCUS = "C_CANFOCUSNPC", ASSESS = "B_ASSESSENEMY", MEMBER = "AIV_PARTYMEMBER";
const BODY = 127;                       // the bits of a body state without its flags

/// `scripts`, `npcs` of the game or null, `at`: the places (lib/places.js), `number(name)`: a number of the scripts or null, `lego()`: the scripts have LeGo
function createCompanions({ scripts, npcs, at, number, lego, now = () => Date.now(), log = () => { } }) {
    const able = scripts !== null && typeof scripts.call === "function" && typeof scripts.instance === "function";
    const seen = new Map(), said = new Map();
    let on = false, member = null, broken = 0;

    /// a function of the scripts about `self` (and `other`), null when it has failed
    function ask(name, self, other) {
        scripts.instance("self", self);
        if (other !== undefined) scripts.instance("other", other);
        try { return scripts.call(name); }
        catch (e) { if (++broken === 1) log(`${name} of the scripts has failed: ${e === null ? "the memory of the mods is full" : e.message || e}`); return null; }
        finally {
            scripts.instance("self", null);
            if (other !== undefined) scripts.instance("other", null);
        }
    }

    function focus(hero, [npc]) {
        if (!npc || !hero || broken > 2) return undefined;
        const id = npc.id, stance = hero.weaponState, time = now(), old = seen.get(id);
        if (old !== undefined && old.stance === stance && time - old.time < KEEPS && time >= old.time) return old.no ? 0 : undefined;
        const no = ask(FOCUS, npc) === 0;
        if (seen.size > 200) seen.clear();
        seen.set(id, { stance, time, no });
        return no ? 0 : undefined;
    }

    const isCompanion = npc => !npc.isPlayer && npc.aiVar(member) === 1 && !String(npc.state || "").toUpperCase().startsWith("ZS_MM_");
    const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    /// B_Attack makes the enemy the target
    const attacks = (npc, enemy) => { const t = npc.target; return t !== null && t !== undefined && t.id === enemy.id; };
    /// what the rules of the scripts have against this enemy, for the log
    function why(npc, enemy) {
        const list = [], states = typeof enemy.animation === "function" ? enemy.animation().map(a => a[3] & BODY) : [];
        for (const [name, text] of [["BS_SWIM", "it swims"], ["BS_DIVE", "it dives"]]) { const v = number(name); if (v !== null && states.includes(v & BODY)) list.push(text); }
        if (distance(npc, enemy) > FAR) list.push("it is too far");
        if (!npc.sees(enemy)) list.push("it is behind something");
        if (Math.abs(npc.y - enemy.y) > (number("PERC_DIST_HEIGHT") || 1000)) list.push("it is too high or too low");
        return list;
    }
    function tell(npc, enemy, reasons, next) {
        const key = `${npc.id}:${enemy.id}`, time = now();
        if (said.has(key) && time - said.get(key) < SAID) return;
        if (said.size > 200) said.clear();
        said.set(key, time);
        log(`[companion] ${npc.name} leaves ${enemy.name} (${enemy.id}) at ${Math.round(distance(npc, enemy))} cm: ${reasons.join(", ") || "another rule of the scripts"}${next === null ? "" : `, attacks ${next.name} (${next.id})`}`);
    }

    function assess(npc, [enemy], original) {
        const mine = enemy && broken <= 2 && isCompanion(npc), before = mine && attacks(npc, enemy);
        const r = original();
        if (!mine || npc.talking || String(npc.state || "").toUpperCase() === "ZS_ATTACK") return r;
        const reasons = why(npc, enemy);
        // a target from before says nothing, the rules do then
        if (attacks(npc, enemy) && (!before || reasons.length === 0)) return r;
        let next = null;
        // nearby() looks around the hero, and the companions are with him
        const others = npcs.nearby(2 * FAR).filter(n => n.id !== enemy.id && n.id !== npc.id && !n.isPlayer && !n.dead && !n.unconscious)
            .map(n => ({ n, far: distance(npc, n) })).filter(o => o.far <= FAR).sort((a, b) => a.far - b.far);
        let left = NEXT;
        for (const { n } of others) {
            if (left === 0) break;
            if (!npc.isHostile(n) || !npc.sees(n)) continue;
            left--;
            if (ask(ASSESS, npc, n)) { next = n; break; }
        }
        tell(npc, enemy, reasons, next);
        return next === null ? r : 1;
    }

    return {
        /// once in a frame: the places are taken when the scripts of such a modification are there, and given back for another game
        tick() {
            const there = able && lego();
            if (there === on) return;
            on = there;
            broken = 0; seen.clear(); said.clear();
            member = there ? number(MEMBER) : null;
            at.own("oCNpc::FocusCheck", there && scripts.symbol(FOCUS) !== null ? focus : null);
            at.around("oCNpc::AssessEnemy_S", there && npcs !== null && member !== null && scripts.symbol(ASSESS) !== null ? assess : null);
        },
        /// another world: the numbers belong to others
        newGame() { seen.clear(); said.clear(); broken = 0; },
        active: () => on
    };
}

module.exports = { createCompanions, KEEPS, FAR, NEXT };
