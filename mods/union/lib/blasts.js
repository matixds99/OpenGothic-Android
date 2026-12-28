// Whom the blast of a spell does not hit. The particles of an effect with _SPREAD reach everyone around the place of the hit; the ones of the hero
// hurt only his enemies: not his company, not the creatures that he has summoned, nobody who has nothing against him.
"use strict";

const AIV_SUMMONED = 91, HOSTILE = 0;

/// `partyMember`: the number of AIV_PARTYMEMBER, `summonId()`: RX_SUMMON_ID of the scripts, null without it
function createBlasts({ partyMember = 15, summonId = () => null }) {
    /// for the place oCVisualFX::CanThisCollideWith: 0 for one who is spared, undefined for all the others
    return function spares(caster, args) {
        const [effect, npc] = args;
        if (!caster || !caster.isPlayer || !npc || typeof effect !== "string" || !effect.includes("_SPREAD")) return undefined;
        const id = summonId();
        if (npc.aiVar(partyMember) || id !== null && id !== 0 && npc.aiVar(AIV_SUMMONED) === id) return 0;
        const target = npc.target;
        return npc.attitude(caster) === HOSTILE || target && target.isPlayer ? undefined : 0;
    };
}

exports.createBlasts = createBlasts;
