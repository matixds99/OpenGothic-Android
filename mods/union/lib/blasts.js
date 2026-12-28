// The blast of a spell: how far it hits and whom it spares. The game only tells who is in the box of the particles.
"use strict";

const REACH = 600;                                           // cm that the box may grow with the particles
const AIV_SUMMONED = 91, HOSTILE = 0, FRIENDLY = 3;
const TWICE = 2;                                             // the game: the spell itself has hit this one before the blast

/// what a spell does around the place of the hit. The original gives such an effect no number of a spell (oCVisualFX::ProcessCollision), only its name
const isSpread = effect => typeof effect === "string" && effect.includes("_SPREAD");
/// for the place oCVisualFX::SetCollisionEnabled: how far (cm) the effect hits everyone, 0: only what it touches itself
const reachOf = blast => blast ? REACH : 0;

/// `partyMember`: the number of AIV_PARTYMEMBER, `summonId()`: RX_SUMMON_ID of the scripts, null without it
function createBlasts({ partyMember = 15, summonId = () => null }) {
    /// the hero hurts only his enemies: not his company, not the creatures that he has summoned, nobody who has nothing against him
    function ofHero(hero, npc) {
        const id = summonId(), target = npc.target;
        if (npc.aiVar(partyMember) || id !== null && id !== 0 && npc.aiVar(AIV_SUMMONED) === id) return true;
        return npc.attitude(hero) !== HOSTILE && !(target && target.isPlayer);
    }
    /// the others do not hurt their friends, the company of the hero does not hurt him
    const ofOthers = (caster, npc) => caster.attitude(npc) === FRIENDLY || npc.isPlayer && caster.aiVar(partyMember) !== 0;

    /// for the place oCVisualFX::CanThisCollideWith: 0 for one who is spared, undefined for all the others. `blast`: 0 no blast, 1 a blast, 2 (TWICE);
    /// an older program does not give it, there the name tells it
    return function spares(caster, [effect, npc, , blast = isSpread(effect) ? 1 : 0]) {
        if (!caster || !npc || !blast) return undefined;
        return blast === TWICE || (caster.isPlayer ? ofHero(caster, npc) : ofOthers(caster, npc)) ? 0 : undefined;
    };
}

exports.createBlasts = createBlasts;
exports.isSpread = isSpread;
exports.reachOf = reachOf;
