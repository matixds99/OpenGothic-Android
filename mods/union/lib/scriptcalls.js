// The functions of the engine that the game does for a mod only through its scripts (Npc_CanSeeNpc, AI_StandUpQuick...). A mod cannot call
// a function of the engine by its name, so small functions of Daedalus are put into the scripts of the game when they are loaded
// (lib/autorun.js, as the ones of lib/scriptfx.js), and JavaScript calls them.
"use strict";

const attack = state => `var int r; Npc_ClearAIQueue(a); Npc_SetTarget(a, b); r = Npc_GetTarget(a); AI_StartState(a, ${state}, 0, "");`;
const again = state => `AI_StartState(a, ${state}, 1, "");`;
const joined = parts => parts.slice(1).reduce((a, b) => `ConcatStrings(${a}, ConcatStrings(" ", ${b}))`, parts[0]);
const HIT_CHANCES = 5, RETURNS = 2;     // the flag of a function that gives something back
const FIGHT = ["NPC_CLEARAIQUEUE", "NPC_SETTARGET", "NPC_GETTARGET", "AI_STARTSTATE"];
// name -> [what it gives, its parameters, its code, the functions of the engine that it needs]
const CALLS = {
    UNION_CAN_SEE: ["int", "var C_NPC a, var C_NPC b", "return Npc_CanSeeNpc(a, b);", ["NPC_CANSEENPC"]],
    UNION_FREE_LOS: ["int", "var C_NPC a, var C_NPC b", "return Npc_CanSeeNpcFreeLOS(a, b);", ["NPC_CANSEENPCFREELOS"]],
    UNION_STAND_UP: ["void", "var C_NPC a", "AI_StandUpQuick(a);", ["AI_STANDUPQUICK"]],
    // a character that hangs in a fight forgets its orders, the loop of its state gives new ones (lib/standoff.js)
    UNION_NEW_ORDERS: ["void", "var C_NPC a", "Npc_ClearAIQueue(a);", ["NPC_CLEARAIQUEUE"]],
    // a guide waits for the hero and looks at him (lib/guides.js), and the point that he goes to
    UNION_LOOK_AT: ["void", "var C_NPC a, var C_NPC b", "AI_TurnToNpc(a, b);", ["AI_TURNTONPC"]],
    UNION_GOAL: ["string", "var C_NPC a", "return a.wp;", ["C_NPC.WP"]],
    // no blow stops it, the bosses have it (lib/hitrules.js)
    UNION_HOLDS: ["int", "var C_NPC a", "return a.bodystateinterruptableoverride;", ["C_NPC.BODYSTATEINTERRUPTABLEOVERRIDE"]],
    // the last scroll of the hand is gone (lib/blink.js)
    UNION_PUT_AWAY: ["void", "var C_NPC a", "AI_RemoveWeapon(a);", ["AI_REMOVEWEAPON"]],
    UNION_SEND_PERC: ["void", "var C_NPC a, var int perc, var C_NPC b, var C_NPC c", "Npc_SendPassivePerc(a, perc, b, c);", ["NPC_SENDPASSIVEPERC"]],
    UNION_SINGLE_PERC: ["void", "var C_NPC a, var C_NPC b, var int perc", "Npc_SendSinglePerc(a, b, perc);", ["NPC_SENDSINGLEPERC"]],
    // a character begins the fight with another one: a human, a monster. Npc_GetTarget puts the target into OTHER for the state
    UNION_ATTACK: ["void", "var C_NPC a, var C_NPC b", attack("ZS_Attack"), ["ZS_ATTACK", ...FIGHT]],
    UNION_ATTACK_BEAST: ["void", "var C_NPC a, var C_NPC b", attack("ZS_MM_Attack"), ["ZS_MM_ATTACK", ...FIGHT]],
    // the same state from its beginning (lib/newtarget.js)
    UNION_ATTACK_AGAIN: ["void", "var C_NPC a", again("ZS_Attack"), ["ZS_ATTACK", "AI_STARTSTATE"]],
    UNION_ATTACK_BEAST_AGAIN: ["void", "var C_NPC a", again("ZS_MM_Attack"), ["ZS_MM_ATTACK", "AI_STARTSTATE"]],
    // a plugin gives a character another enemy (oCNpc::SetEnemy)
    UNION_SET_TARGET: ["void", "var C_NPC a, var C_NPC b", "Npc_SetTarget(a, b);", ["NPC_SETTARGET"]],
    // what a character fights with, that JavaScript cannot ask: "true guild, chance to hit with the talents 0..4" (in percent, Gothic 2)
    UNION_FIGHT: ["string", "var C_NPC a", `return ${joined(["Npc_GetTrueGuild(a)", ...Array.from({ length: HIT_CHANCES }, (_, i) => `a.hitchance[${i}]`)].map(v => `IntToString(${v})`))};`,
        ["CONCATSTRINGS", "INTTOSTRING", "NPC_GETTRUEGUILD", "C_NPC.HITCHANCE"]],
    // a plugin has written another chance to hit into the memory of a character (it learns by its blows): the game gets it
    UNION_HIT_CHANCE: ["void", "var C_NPC a, var int talent, var int value", Array.from({ length: HIT_CHANCES }, (_, i) => `if (talent == ${i}) { a.hitchance[${i}] = value; };`).join(" "), ["C_NPC.HITCHANCE"]],
    // the number of its voice, for the sounds SVM_<voice>_... (oCNpc::OnDamage_Sound)
    UNION_VOICE: ["int", "var C_NPC a", "return a.voice;", ["C_NPC.VOICE"]],
    // a creature does not cry with the voice of the hero (lib/worn.js). The game gives him back what he had when the spell ends
    UNION_SILENT: ["void", "var C_NPC a", "a.voice = 0;", ["C_NPC.VOICE"]],
    // the armors in a bag (2 is INV_ARMOR), one after the other: 0 there is no more, -1 it is not for the body (lib/npchelmets.js)
    UNION_BODY_ARMOR: ["int", "var C_NPC a, var int number", "if (Npc_GetInvItemBySlot(a, 2, number) == 0) { return 0; }; if ((item.wear & 1) == 0) { return -1; }; return Hlp_GetInstanceID(item);", ["ITEM", "NPC_GETINVITEMBYSLOT", "HLP_GETINSTANCEID", "C_ITEM.WEAR"]],
    UNION_WEAR: ["void", "var C_NPC a, var int instance", "EquipItem(a, instance);", ["EQUIPITEM"]],
    // a character has no attitude of its own any more: the game asks its guild (-1 is ATT_NULL of OpenGothic), see lib/attitudes.js
    UNION_GUILD_ATTITUDE: ["void", "var C_NPC a", "Npc_SetAttitude(a, -1); Npc_SetTempAttitude(a, -1);", ["NPC_SETATTITUDE", "NPC_SETTEMPATTITUDE"]],
    // the functions of an item: 0 ON_EQUIP, 1 ON_UNEQUIP, 2 the first ON_STATE; ITEM is this item afterwards (lib/worn.js)
    UNION_ITEM_FUNCTION: ["int", "var int instance, var int which", "if (Npc_GetInvItem(hero, instance) == -1) { return 0; }; if (which == 0) { return item.on_equip; }; if (which == 1) { return item.on_unequip; }; return item.on_state[0];",
        ["HERO", "ITEM", "NPC_GETINVITEM", "C_ITEM.ON_EQUIP", "C_ITEM.ON_UNEQUIP", "C_ITEM.ON_STATE"]],
    // other flags for a thing in the bag of the hero, 1: it is there (lib/usedjewels.js)
    UNION_ITEM_FLAGS: ["int", "var int instance, var int flags", "if (Npc_GetInvItem(hero, instance) == -1) { return 0; }; item.flags = flags; return 1;", ["HERO", "ITEM", "NPC_GETINVITEM", "C_ITEM.FLAGS"]],
    // a plant that lies where the character `a` is goes into the bag of `b` (lib/wispsight.js). 1: done, 0: it is not there
    UNION_WISP_TAKE: ["int", "var C_NPC a, var C_NPC b, var int kind, var int many",
        "var int far; var int there; far = a.senses_range; a.senses_range = 300; there = Wld_DetectItem(a, 32); a.senses_range = far; if (there == 0) { return 0; }; if (Hlp_GetInstanceID(item) != kind) { return 0; }; there = Wld_RemoveItem(item); CreateInvItems(b, kind, many); return 1;",
        ["ITEM", "C_NPC.SENSES_RANGE", "WLD_DETECTITEM", "WLD_REMOVEITEM", "HLP_GETINSTANCEID", "CREATEINVITEMS"]],
    UNION_HERO_NAME: ["void", "var C_NPC a, var string text", "a.name = text;", ["C_NPC.NAME"]],
    UNION_TALENT_VALUE: ["void", "var C_NPC a, var int talent, var int value", "Npc_SetTalentValue(a, talent, value);", ["NPC_SETTALENTVALUE"]],
    // the end of the credits of New Balance: back to the main menu, when the frame of the game is over
    UNION_EXIT_SESSION: ["void", "", "ExitSession();", ["EXITSESSION"]]
};

/// the functions for the scripts that are being loaded, "" for the ones that they cannot have. `sc`: the Script of compiler.js
function callScript(sc) {
    if (sc.find("C_NPC") === null) return "";
    return Object.entries(CALLS).filter(([name, [, , , needs]]) => sc.find(name) === null && needs.every(n => sc.find(n) !== null && (n !== "C_NPC.HITCHANCE" || sc.find(n).count === HIT_CHANCES) && (n !== "WLD_REMOVEITEM" || (sc.find(n).flags & RETURNS) !== 0)))
        .map(([name, [type, args, code]]) => `func ${type} ${name}(${args}) { ${code} };`).join("\n");
}

function createScriptCalls({ scripts, log }) {
    const broken = new Set();
    /// what the function gives, undefined when the scripts do not have it
    return function call(name, ...args) {
        if (broken.has(name) || typeof scripts.call !== "function") return undefined;
        if (scripts.symbol(name) === null) return undefined;
        try { const r = scripts.call(name, ...args); return r === undefined ? null : r; }
        catch (e) { broken.add(name); log(`${name} is not called any more: ${e.message}`); return undefined; }
    };
}

exports.callScript = callScript;
exports.createScriptCalls = createScriptCalls;
