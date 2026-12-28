// Who is attacked fights at once. B_Attack empties the orders of a character and gives it one, the state ZS_Attack. When the character walks its daily
// routine, the game runs the loop of the routine once more before a new state that is alone in the orders. The loop of a guide (ZS_Guide_Player_Loop)
// orders the whole way to the next point then, and the fight waits behind it: Jorn of Archolos walked on while a beast was biting him.
// An order after the state is enough, the state begins at once then. AI_StopLookAt changes nothing here: ZS_Attack does the same at its beginning.
"use strict";

const NEEDS = ["AI_STOPLOOKAT", "NPC_ISINSTATE", "ZS_ATTACK", "C_NPC"];
const PARAMS = 4;                       // who, against whom, why, how long to wait

/// a text for the scripts that are being loaded, or nothing for the ones that begin a fight in another way. `sc`: the Script of compiler.js
function attackScripts(sc) {
    const attack = sc.find("B_ATTACK");
    if (attack === null || attack.count !== PARAMS || NEEDS.some(n => sc.find(n) === null)) return [];
    return [{ merge: "hook", nativeWhile: true, text: `
func void B_Attack(var C_NPC slf, var C_NPC oth, var int attack_reason, var int wait) {
    B_Attack_Old(slf, oth, attack_reason, wait);
    if (!Npc_IsInState(slf, ZS_Attack)) { AI_StopLookAt(slf); };
};` }];
}

exports.attackScripts = attackScripts;
