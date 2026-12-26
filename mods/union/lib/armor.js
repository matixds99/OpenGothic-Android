// The armor of the hero and Mdl_SetVisualBody(npc, ..., NO_ARMOR): in the original engine it changes only the body, OpenGothic takes the armor
// off. The armor that the hero has worn before it is put back on.
"use strict";

function createArmor() {
    let worn = "";              // of this frame, from the hooks of the hero: "" none is known
    const of = c => typeof c.armor === "string" ? c.armor : "";
    return {
        /// a hook of the hero runs, or the game has done its work: what he wears now. "" says nothing: while an armor is taken off its
        /// place is empty already in the hook of oCNpc::RemoveItemEffects, inside the one of oCNpc::UnequipItem that has just seen it
        seen(c) { const a = of(c); if (a !== "") worn = a; },
        nextFrame() { worn = ""; },
        known: () => worn,
        /// after Mdl_SetVisualBody with NO_ARMOR: the armor that is on again, "" when there is nothing to do. `atStart`: of the start of the
        /// frame, for a script that runs without a hook of the hero
        back(c, atStart) {
            const was = worn !== "" ? worn : atStart;
            return was !== "" && of(c) === "" && typeof c.useItem === "function" && c.useItem(was) ? was : "";
        }
    };
}

exports.createArmor = createArmor;
