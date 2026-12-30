// Rules of the hits that the original engine and the plugins have, and OpenGothic does another way: who is thrown by a blow, what a trap does to an
// armor, and how far away the enemy may be that the hero has in the focus of a fight.
"use strict";

const BLUNT = 1 << 1, EDGE = 1 << 2, FLY = 1 << 4;      // the bits of the kinds of a damage
const KINDS = 11;                                       // args of the places of a hit: the attacker, 8 damages, the spell, the knock-out, the kinds
const LEAST = "NPC_MINIMAL_DAMAGE";                     // the scripts: what a hit does at least (New Balance: more in every chapter)

/// `around`, `own` of lib/places.js, `number(name)`: a number of the scripts or null, `call(name, ...)`: a function of lib/scriptcalls.js, `ready()`: the
/// plugins run
function createHitRules({ around, own, number, call, ready, log = () => { } }) {
    const told = new Set();
    const note = text => { if (told.size < 40 && !told.has(text)) { told.add(text); log(`[hit] ${text}`); } };
    const nameOf = c => c.isPlayer ? "the hero" : c.name || c.instance;

    // a blow with FLY throws its victim down: the golems kept a boss on the ground, and he did not fight. The one that no blow stops stays on his feet
    around("oCNpc::OnDamage_Anim", (self, args) => {
        if (!ready() || !self || self.isPlayer || (args[KINDS] & FLY) === 0 || !(call("UNION_HOLDS", self) > 0)) return undefined;
        note(`${nameOf(self)} is not thrown by ${args[0] ? nameOf(args[0]) : "a blow"}`);
        return 0;
    });

    // a zone that hurts. In the original it is a hit as any other one: an armor does not stop all of it, and the spikes and the falling ceilings, which hit
    // in every frame, kill everyone who is not immune
    around("zCTouchDamage::FireDamageMessage", (self, [damage, kinds, always], original) => {
        if (!ready() || !self || self.dead) return undefined;
        const protection = self.protection || [], hits = protection.filter((p, i) => (kinds & 1 << i) !== 0), open = hits.filter(p => p >= 0);
        if (open.length === 0) return undefined;
        const weakest = Math.min(...open), trap = always !== 0 && (kinds & (EDGE | BLUNT)) !== 0 && !protection.some((p, i) => p < 0 && (kinds & (EDGE | BLUNT) & 1 << i) !== 0);
        const least = trap ? self.health : self.isPlayer ? number(LEAST) || 0 : 0;
        if (open.reduce((sum, p) => sum + Math.max(0, damage - p), 0) >= least) return undefined;
        note(trap ? `${nameOf(self)} is in a trap: dead` : `${nameOf(self)} is hurt by a zone of ${damage}, with the protection ${weakest} at least ${least}`);
        return original([weakest + least]);
    });

    // the focus counts to the middle of a character, a blow to its body: the hero hit a dragon that he could not have in his focus
    own("oCNpc::IsInFightRange", (self, [npc]) => ready() && self && npc && typeof self.reaches === "function" && self.reaches(npc) ? 1 : undefined);
}

exports.createHitRules = createHitRules;
