// A weapon goes back into an empty hand. The Chronicles of Myrtana 2.0 takes the knife, the pickaxe, the axe and the hammer of the hero away at the end of
// a talk and gives them back (RefreshStackedItems), and EquipWeapon refuses while a weapon is drawn. The original engine looks into the hand for that
// (oCNpc::GetWeapon): the thing is gone, so nothing is drawn. OpenGothic goes by the stance of the fight, and the hero stayed without his weapon when
// somebody spoke to him while he had it drawn.
"use strict";

const NEEDS = ["OCNPC__EQUIPWEAPON", "CALL_PTRPARAM", "CALL__THISCALL", "MEM_INSTTOPTR", "ITEM_ACTIVE_LEGO", "ITEM_KAT_NF", "ITEM_KAT_FF", "NPC_GETREADIEDWEAPON",
    "NPC_HASREADIEDWEAPON", "HLP_ISVALIDITEM", "NPC_HASITEMS", "CREATEINVITEMS", "NPC_GETINVITEM", "C_NPC", "C_ITEM", "ITEM"];
const PARAMS = 2;                       // who, the instance of the weapon

/// a text for the scripts that are being loaded, or nothing for the ones without the EquipWeapon of Ikarus. `sc`: the Script of compiler.js
function weaponScripts(sc) {
    const equip = sc.find("EQUIPWEAPON");
    if (equip === null || equip.count !== PARAMS || NEEDS.some(n => sc.find(n) === null)) return [];
    return [{ merge: "hook", nativeWhile: true, text: `
func int UNION_EMPTY_HAND(var C_NPC slf) {
    if (!Npc_HasReadiedWeapon(slf)) { return 0; };
    var C_ITEM drawn; drawn = Npc_GetReadiedWeapon(slf);
    if (Hlp_IsValidItem(drawn)) { return 0; };
    return 1;
};
func void EquipWeapon(var C_NPC slf, var int itemInst) {
    if (UNION_EMPTY_HAND(slf)) {
        if (!Npc_HasItems(slf, itemInst)) { CreateInvItems(slf, itemInst, 1); };
        if (Npc_GetInvItem(slf, itemInst)) {
            if (((item.mainflag == ITEM_KAT_NF) || (item.mainflag == ITEM_KAT_FF)) && ((item.flags & ITEM_ACTIVE_LEGO) == 0)) {
                CALL_PtrParam(MEM_InstToPtr(item));
                CALL__thiscall(MEM_InstToPtr(slf), oCNpc__EquipWeapon);
                return;
            };
        };
    };
    EquipWeapon_Old(slf, itemInst);
};` }];
}

exports.weaponScripts = weaponScripts;
