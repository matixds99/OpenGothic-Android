// The Chronicles of Myrtana: Archolos 2.0, what its scripts expect of the original program and nobody does in OpenGothic. Small functions of Daedalus
// go around some functions of its scripts while they are loaded (lib/autorun.js, NAME_Old is the function as it was); the files of the game stay as they are.
//  - KM_PerFrame runs the events of the quests and of the world (QuestsEventsManager, RandomEventsManager: the scenes, the places that are reached, the
//    counters). No script calls it, on the PC something outside of them does in every frame. Here the frame function of LeGo (_FF_Hook) does. The
//    programs of 0.9.108 and 0.9.109 call it themselves: when it was called between two frames, it is left to them.
//  - SELF in the frame functions: the original engine leaves there the last character that a script ran for, OpenGothic nobody. AI_LogEntry gives the
//    entry of the journal to SELF and wrote nothing after the scenes. The hero is put there while they run.
//  - B_FuckItemFlags and B_UnfuckItemFlags (who may not be robbed dies or falls, and wakes up) go through the list of the items in the memory of the
//    engine: "List_ForFS: No valid pointer" without it. Then the items are taken one by one with the function of the engine.
//  - ZS_Talk_Loop waits until it has seen a character in oCInformationManager.npc, so that it does not end before the dialog begins. Here the loop runs when
//    the orders of the character are done, and a dialog where only the other one speaks is over then: the talk did not end, and the hero could not
//    talk with anybody any more. A loop without a dialog is one after it.
//  - Init_FadeScreen_Always writes to the views of the three bars, the one of the mana has none.
"use strict";

const VIEW = 256;                       // bytes of a zCView
const CATEGORIES = 8;                   // INV_WEAPON .. INV_MISC of Npc_GetInvItemBySlot, their places begin with 1

// each one: [what the scripts have to have, the text]
const PARTS = [
    [["KM_PERFRAME", "_FF_HOOK", "HERO", "SELF", "HLP_ISVALIDNPC", "C_NPC"], `
var int UNION_KM_CALLS;
var int UNION_KM_SEEN;
var C_NPC UNION_NOBODY;
func void KM_PerFrame() {
    var int empty; empty = !Hlp_IsValidNpc(self);
    UNION_KM_CALLS += 1;
    if (empty) { self = hero; };
    KM_PerFrame_Old();
    if (empty) { self = UNION_NOBODY; };
};
func void _FF_Hook() {
    var int empty; empty = !Hlp_IsValidNpc(self);
    if (empty) { self = hero; };
    _FF_Hook_Old();
    if (UNION_KM_CALLS == UNION_KM_SEEN) { KM_PerFrame(); };
    UNION_KM_SEEN = UNION_KM_CALLS;
    if (empty) { self = UNION_NOBODY; };
};`],
    [["B_FUCKITEMFLAGS", "B_UNFUCKITEMFLAGS", "OCNPC.INVENTORY2_OCITEMCONTAINER_CONTENTS", "NPC_GETINVITEMBYSLOT", "ITEM", "ITEM_KAT_ARMOR", "OCNPC", "C_ITEM.FLAGS", "C_ITEM.MAINFLAG"], `
func void UNION_ITEM_FLAGS(var C_NPC who, var int locked) {
    var int category; var int slot;
    category = 1;
    while (category <= ${CATEGORIES}) {
        slot = 1;
        while (Npc_GetInvItemBySlot(who, category, slot) > 0) {
            if (locked) { item.flags = item.flags | ITEM_KAT_ARMOR; }
            else if (item.mainflag != ITEM_KAT_ARMOR) { item.flags = item.flags & ~ITEM_KAT_ARMOR; };
            slot += 1;
        };
        category += 1;
    };
};
func void B_FuckItemFlags(var C_NPC npc) {
    var oCNpc onpc; onpc = npc;
    if (onpc.inventory2_oCItemContainer_contents) { B_FuckItemFlags_Old(npc); } else { UNION_ITEM_FLAGS(npc, 1); };
};
func void B_UnfuckItemFlags(var C_NPC npc) {
    var oCNpc onpc; onpc = npc;
    if (onpc.inventory2_oCItemContainer_contents) { B_UnfuckItemFlags_Old(npc); } else { UNION_ITEM_FLAGS(npc, 0); };
};`],
    [["ZS_TALK_LOOP", "ZSTALKBUGFIX2", "MEM_INFORMATIONMAN", "OCINFORMATIONMANAGER.NPC", "INFOMANAGER_HASFINISHED"], `
func int ZS_Talk_Loop() {
    if (!MEM_InformationMan.npc) { if (InfoManager_HasFinished()) { zsTalkBugFix2 = 1; }; };
    return ZS_Talk_Loop_Old();
};`],
    [["INIT_FADESCREEN_ALWAYS", "MEM_INITGLOBALINST", "MEM_GAME", "OCGAME.MANABAR", "OCVIEWSTATUSBAR.RANGE_BAR", "OCVIEWSTATUSBAR.VALUE_BAR", "MEM_PTRTOINST", "MEM_ALLOC"], `
func void Init_FadeScreen_Always() {
    var oCViewStatusBar bar;
    MEM_InitGlobalInst();
    if (MEM_Game.manaBar) {
        bar = MEM_PtrToInst(MEM_Game.manaBar);
        if (!bar.range_bar) { bar.range_bar = MEM_Alloc(${VIEW}); };
        if (!bar.value_bar) { bar.value_bar = MEM_Alloc(${VIEW}); };
    };
    Init_FadeScreen_Always_Old();
};`]
];

/// the texts for the scripts that are being loaded, each one for itself, none for another modification. `sc`: the Script of compiler.js
function archolosScripts(sc) {
    if (sc.find("KM_PERFRAME") === null || sc.find("UNION_KM_CALLS") !== null) return [];
    return PARTS.filter(([needs]) => needs.every(n => sc.find(n) !== null)).map(([, text]) => ({ text, merge: "hook", nativeWhile: true }));
}

/// may the scripts of the event "parser" be the ones of Archolos: its volumes or its name are there. The table of all the symbols is not made for the other games
const isArcholos = event => event.name === "GAME" && (/MYRTAN/i.test(event.mod) || event.vdfs.some(v => /^KM_/i.test(v)));

exports.archolosScripts = archolosScripts;
exports.isArcholos = isArcholos;
