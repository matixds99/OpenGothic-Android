// The places of the original engine that OpenGothic runs too. A plugin hooks a function of the engine at its begin; when the game does
// the same thing at its own place (a function of the scripts that the original answers with that function of the engine, or an event of
// the game), the function is called in the process of the plugins: the hooks of all the plugins run as on a PC, and the original, which
// they call in the end, gives what the game has done. Nothing here knows a plugin or a modification: a new place is a line of CALLS
// (and its address in tools/union/hook_sites.py).
"use strict";

const ESCAPE = 0x01;                                      // DIK_ESCAPE

const { isSpread, reachOf } = require("./blasts.js");
const SITES = require("./sites.js");
const { createArmor } = require("./armor.js");
const { entryOf } = require("./calls.js");
const { createLife } = require("./life.js");
const { createHitFrame } = require("./hitframe.js");
const { wayOf, isDeep } = require("./falls.js");

/// How the game reaches a function of the engine:
///  external  the function of the scripts (scripts.watch); `self` is the place of the object among its arguments, `args` the arguments
///            of the engine in their order: "npc:N" the character at the place N, "int:N" the number there, "=V" the number V
///  place     the place in the game that does what the function does (places.wrap, common/scripting/engineplace.h): the game does its
///            work only when the hooks call the original; `args` as above, "item:N" an item. The numbers that the hooks give to the
///            original go to the game (a hook of ChangeAttribute changes the value)
///  event     an event of the game (see `events` below)
///  near      only for the hero and the characters near it, within the time of a frame
///  tick      the hooks are called in the frames of the plugins, for the characters near the hero in turns
/// `result`: what it gives back, "int", "bool" or "void". `question`: it only answers (the game asks it many times in a frame): the same
/// question in QUESTION_MS (OWN_MS when it is about the character alone) gets the same answer without the plugins, and after QUESTIONS of them in a frame the game answers itself.
/// `often`: the game comes there in every frame while it lasts (a message of the AI runs until it is done). The questions, the functions
/// of the scripts and these places get BUDGET ms of a frame: after it the game does them itself in that frame, so the hooks do not make
/// the game slow. The game does such a place also when a hook has done it itself (its animations of the old engine are not here), and the same character comes to them again after OFTEN_MS. Every 5 s the log tells how long the hooks have taken, when it was much
/// `hands`: the thing in the hands of a character. It is the one of the game: a hook that does the work itself has nothing in the slots of the
/// old model, so the game does it after it, and what the hook has done to the bag for it is taken back (objects.holding).
/// `this`: the object of the function when it is not the character: an object of the engine ("game", "gameManager", "savegameManager",
/// "infoManager", "dialogChoice", "documentManager"), or one that is made of the arguments of the game for the call ("spell": the
/// oCSpell of the caster, "trigger": an oCTriggerChangeLevel). More kinds of `args`: "self" the character, "float:N" a number with a
/// fraction, "text:N" a zSTRING (what a hook writes into it goes to the game), "msg:CLASS" a message of the AI (zCEventMessage) made
/// of the arguments {subtype, target, text, number, number}, "damage" an oSDamageDescriptor made of {attacker, 8 damages, the spell,
/// do not kill, the kinds} (the damages that a hook writes go to the game), "info" an oCInfo, "choice" an oCInfoChoice, "saveinfo" an
/// oCSavegameInfo.
/// `this` "arrow": an oCAIArrow with its item, "effect": the oCVisualFX of a spell (lib/shots.js); "arrow" and "report" among the `args`: the
/// item of that arrow and the zCCollisionReport of its hit. "place:N" a zVEC3 of the three numbers from N on. `others`: not for the hero.
/// `result` "npc": the hooks give a character, the game gets its number. `gives`: the original gives the character at this place of the
/// arguments. `deep`: the characters are painted whole, with their AIVAR.
/// `again`: a character that does not get to its mob (somebody stands in the way) tries it in every frame: the hooks are asked once in
/// AGAIN_MS for the same two, then the last answer holds. The hero always asks
/// `parts`: the functions of the engine that do the work of the place in the original, which OpenGothic does at once: a hook that calls one
/// of them for the same objects (EquipArmor of a plugin that calls EquipItem itself) lets the game do it. `must`: OpenGothic keeps what the
/// place changes (the slots, the effects of the items) outside of the memory of the plugins, so a hook cannot do it there itself: the game
/// does its work after the hooks, also when they have not called the original
/// `every`: how long the answer to a question holds, when it is not QUESTION_MS or OWN_MS. `body`: the hero has the character at this place
/// of the arguments in his focus while the hooks run (the dead body that he searches)
/// `life`: the objects of the original that the hooks need there are made by lib/life.js
/// `made`: what the function of the plugin does there is a file of this mod ({place(self, args, original), hooked(on)} of createHooks), it moves the
/// model of the old engine or draws with its views. It works while a plugin has the function hooked
/// `own`: the mod does it itself, in its own work (the hits of the plugins, `blow` below), the text is for the log
/// `first`: the place where the hooks run before the ones of the place itself; the game does its work there as before (lib/hitframe.js)
/// a thing that is used and not worn: no weapon, armor, rune or magic thing, no shield, belt, amulet or ring
const isUsed = i => i !== null && typeof i === "object" && typeof i.category === "number" && ((i.category >>> 0) & 0x80000216) === 0 && ((i.flags >>> 0) & 0x01440800) === 0;
const HELD_MS = 500, USES = "oCItem::GetStateEffectFunc";
const CALLS = [
    { name: "oCNpc::GetAttitude", external: "Npc_GetAttitude", self: 0, args: ["npc:1"], result: "int" },
    { name: "oCNpc::GetPermAttitude", external: "Npc_GetPermAttitude", self: 0, args: ["npc:1"], result: "int" },
    { name: "oCNpc::IsDead", external: "Npc_IsDead", self: 0, args: [], result: "bool" },
    { name: "oCNpc::CanSee", external: "Npc_CanSeeNpc", self: 0, args: ["npc:1", "=0"], result: "bool" },
    { name: "oCNpc::GetTalentSkill", external: "Npc_GetTalentSkill", self: 0, args: ["int:1"], result: "int" },
    { name: "oCNpc::GetTrueGuild", external: "Npc_GetTrueGuild", self: 0, args: [], result: "int" },
    { name: "oCNpc::EquipItem", place: "oCNpc::EquipItem", args: ["item:0"], result: "void" },
    { name: "oCNpc::CanUse", place: "oCNpc::CanUse", args: ["item:0"], result: "bool" },
    { name: "oCNpc::AssessEnemy_S", place: "oCNpc::AssessEnemy_S", args: ["npc:0"], result: "bool" },
    { name: "oCNpc::AssessPlayer_S", place: "oCNpc::AssessPlayer_S", args: ["npc:0"], result: "bool" },
    { name: "oCNpc::AssessBody_S", place: "oCNpc::AssessBody_S", args: ["npc:0"], result: "bool" },
    // a blow lands: is the target in front of the one who strikes
    { name: "oCNpc::IsInFightFocus", place: "oCNpc::IsInFightFocus", args: ["npc:0"], result: "bool" },
    // 0.9.89: the same moment for the hero, before that question: the frame of his blow that hits (lib/hitframe.js)
    { name: "oCAniCtrl_Human::HitCombo", first: "oCNpc::IsInFightFocus", args: ["npc:0"], result: "void" },
    // 0.9.57: a blow meets a parade or a jump back: whether it is stopped (`this` is the oCAniCtrl_Human of the one who parries), and the
    // sparks and the sound of it (of the one who strikes, New Balance: the perfect parade)
    { name: "oCAniCtrl_Human::CanParade", place: "oCAniCtrl_Human::CanParade", this: "anictrl", args: ["npc:0"], result: "bool" },
    { name: "oCAniCtrl_Human::StartParadeEffects", place: "oCAniCtrl_Human::StartParadeEffects", this: "anictrl", args: ["npc:0"], result: "void" },
    // 0.9.58: the shots, the spells, the summoned creatures and the enemies. `this` is the AI of the arrow or the effect of the spell
    // (lib/shots.js); `deep`: the characters whole, with their AIVAR. How an arrow of a character flies (the hero aims in the game), whom
    // it and a spell hit, the hit itself
    { name: "oCAIArrow::SetupAIVob", place: "oCAIArrow::SetupAIVob", this: "arrow", args: ["arrow", "self", "npc:1"], result: "void", deep: true, others: true },
    { name: "oCAIArrow::CanThisCollideWith", place: "oCAIArrow::CanThisCollideWith", this: "arrow", args: ["npc:1"], result: "bool", question: true, deep: true },
    { name: "oCAIArrow::ReportCollisionToAI", place: "oCAIArrow::ReportCollisionToAI", this: "arrow", args: ["report"], result: "void", deep: true },
    { name: "oCVisualFX::CanThisCollideWith", place: "oCVisualFX::CanThisCollideWith", this: "effect", args: ["npc:1"], result: "bool", question: true, deep: true },
    // the creature is there already: the original gives it to the hooks (`gives`)
    { name: "oCSpawnManager::SummonNpc", place: "oCSpawnManager::SummonNpc", this: "spawnManager", args: ["int:0", "place:1", "float:4"], result: "void", gives: 5, deep: true },
    // the hooks give the character, the game gets its number
    { name: "oCNpc::GetNextEnemy", place: "oCNpc::GetNextEnemy", args: [], result: "npc", deep: true },
    // 0.9.67: how the characters fight. The original looks for the next move in the table of the fights (FAI, C_FightAI: the numbers of the
    // moves are the same here), then a move becomes messages of the attack. `moves`: a hook that posts the messages itself (the combos of the
    // bosses of New Balance) gives them to the game as its steps (stepsOf)
    { name: "oCNpc::FindNextFightAction", place: "oCNpc::FindNextFightAction", args: [], result: "int", deep: true, others: true },
    { name: "oCNpc::FightAttackMelee", place: "oCNpc::FightAttackMelee", args: ["int:1"], result: "int", deep: true, others: true, moves: true },
    { name: "oCNpc::Equip", place: "oCNpc::Equip", args: ["item:0"], result: "void", parts: ["oCNpc::EquipItem", "oCNpc::UnequipItem"] },
    { name: "oCNpc::EquipArmor", place: "oCNpc::EquipArmor", args: ["item:0"], result: "void", parts: ["oCNpc::EquipItem"] },
    { name: "oCNpc::EquipWeapon", place: "oCNpc::EquipWeapon", args: ["item:0"], result: "void", parts: ["oCNpc::EquipItem"] },
    { name: "oCNpc::EquipFarWeapon", place: "oCNpc::EquipFarWeapon", args: ["item:0"], result: "void", parts: ["oCNpc::EquipItem"] },
    { name: "oCNpc::UnequipItem", place: "oCNpc::UnequipItem", args: ["item:0"], result: "void", must: true },
    { name: "oCNpc::AddItemEffects", place: "oCNpc::AddItemEffects", args: ["item:0"], result: "void", must: true },
    { name: "oCNpc::RemoveItemEffects", place: "oCNpc::RemoveItemEffects", args: ["item:0"], result: "void", must: true },
    { name: "oCNpc::ChangeAttribute", place: "oCNpc::ChangeAttribute", args: ["int:0", "int:1"], result: "void" },
    { name: "oCNpc::IsHostile", place: "oCNpc::IsHostile", args: ["npc:0"], result: "bool", question: true },
    { name: "oCNpc::CanSense", place: "oCNpc::CanSense", args: ["npc:0"], result: "int", question: true },
    { name: "oCNpc::FreeLineOfSight", place: "oCNpc::FreeLineOfSight", args: ["npc:0"], result: "bool", question: true },
    { name: "oCNpc::IsMonster", place: "oCNpc::IsMonster", args: [], result: "bool", question: true },
    { name: "oCNpc::CanDrawWeapon", place: "oCNpc::CanDrawWeapon", args: [], result: "bool" },
    { name: "oCNpc::DoDie", place: "oCNpc::DoDie", args: ["npc:0"], result: "void" },
    { name: "oCNpc::DoTakeVob", place: "oCNpc::DoTakeVob", args: ["item:0"], result: "bool" },
    { name: "oCNpc::DoShootArrow", place: "oCNpc::DoShootArrow", args: ["=1"], result: "bool" },
    { name: "oCNpc::EV_DrawWeapon", place: "oCNpc::EV_DrawWeapon", args: ["msg:oCMsgWeapon"], result: "int", often: true },
    { name: "oCNpc::EV_RemoveWeapon", place: "oCNpc::EV_RemoveWeapon", args: ["msg:oCMsgWeapon"], result: "int", often: true },
    { name: "oCNpc::EV_AttackForward", place: "oCNpc::EV_AttackForward", args: ["msg:oCMsgAttack"], result: "int", often: true, blow: true },
    { name: "oCNpc::EV_AttackLeft", place: "oCNpc::EV_AttackLeft", args: ["msg:oCMsgAttack"], result: "int", often: true, blow: true },
    { name: "oCNpc::EV_AttackRight", place: "oCNpc::EV_AttackRight", args: ["msg:oCMsgAttack"], result: "int", often: true, blow: true },
    { name: "oCNpc::EV_AttackRun", place: "oCNpc::EV_AttackRun", args: ["msg:oCMsgAttack"], result: "int", often: true, blow: true },
    { name: "oCNpc::EV_Parade", place: "oCNpc::EV_Parade", args: ["msg:oCMsgAttack"], result: "int", often: true, blow: true },
    { name: "oCNpc::EV_ShootAt", place: "oCNpc::EV_ShootAt", args: ["msg:oCMsgAttack"], result: "int", often: true },
    { name: "oCNpc::EV_CastSpell", place: "oCNpc::EV_CastSpell", args: ["msg:oCMsgMagic"], result: "int", often: true },
    { name: "oCNpc::EV_PlayAni", place: "oCNpc::EV_PlayAni", args: ["msg:oCMsgConversation"], result: "int", often: true },
    { name: "oCNpc::EV_StandUp", place: "oCNpc::EV_StandUp", args: ["msg:oCMsgMovement"], result: "int", often: true },
    { name: "oCNpc::EV_GotoVob", place: "oCNpc::EV_GotoVob", args: ["msg:oCMsgMovement"], result: "int", often: true },
    { name: "oCNpc::EV_UseItemToState", place: "oCNpc::EV_UseItemToState", args: ["msg:oCMsgManipulate"], result: "int", often: true },
    // 0.9.68: a whole hit, with its parts (the four below) inside of the original. Before it a hook says who may hurt whom, after it it sees
    // what has come of it (New Balance: the dodge, a camp that becomes hostile, the health for a kill, the summoned ones of a dead caster)
    { name: "oCNpc::OnDamage", place: "oCNpc::OnDamage", args: ["damage"], result: "void", deep: true },
    { name: "oCNpc::OnDamage_Script", place: "oCNpc::OnDamage_Script", args: ["damage"], result: "void" },
    { name: "oCNpc::OnDamage_Hit", place: "oCNpc::OnDamage_Hit", args: ["damage"], result: "void" },
    { name: "oCNpc::OnDamage_Anim", place: "oCNpc::OnDamage_Anim", args: ["damage"], result: "void" },
    { name: "oCNpc::OnDamage_Sound", own: "a hit of a plugin hurts somebody", args: ["damage"], result: "void" },
    { name: "oCNpc::OnDamage_Events", place: "oCNpc::OnDamage_Events", args: ["damage"], result: "void" },
    { name: "oCNpc::DropUnconscious", place: "oCNpc::DropUnconscious", args: ["float:0", "npc:1"], result: "void" },
    { name: "oCNpc::CreateFallDamage", place: "oCNpc::CreateFallDamage", args: ["float:0"], result: "void" },
    { name: "oCSpell::Invest", place: "oCSpell::Invest", this: "spell", life: true, args: [], result: "int" },
    { name: "oCSpell::Cast", place: "oCSpell::Cast", this: "spell", life: true, args: [], result: "int" },
    // 0.9.69: small places of the rules. A transformation ends (New Balance: the hero stays where the animal was, the scroll may be used
    // again); a character that is held neither turns nor walks (the web of a spider): 0 for the game when the hooks do not call the
    // original; the hero takes something from a dead body (the skill of hunting: the furs)
    { name: "oCSpell::EndTimedEffect", place: "oCSpell::EndTimedEffect", this: "spell", args: [], result: "void", must: true },
    { name: "oCAniCtrl_Human::TurnDegrees", place: "oCAniCtrl_Human::TurnDegrees", this: "anictrl", args: ["float:0", "int:1"], result: "void", question: true, deep: true, every: HELD_MS },
    { name: "oCNpc::EV_RobustTrace", place: "oCNpc::EV_RobustTrace", args: ["msg:oCMsgMovement"], result: "void", question: true, deep: true, every: HELD_MS },
    { name: "oCNpc::RbtGotoFollowPosition", place: "oCNpc::RbtGotoFollowPosition", args: [], result: "void", question: true, deep: true, every: HELD_MS },
    { name: "oCNpc::PutInInv", place: "oCNpc::PutInInv", args: ["item:0"], result: "void", must: true, body: 1 },
    { name: "oCGame::LoadGame", place: "oCGame::LoadGame", this: "game", args: ["int:0", "text:1"], result: "void" },
    { name: "oCGame::LoadSavegame", place: "oCGame::LoadSavegame", this: "game", args: ["int:0", "int:1"], result: "void" },
    { name: "CGameManager::Write_Savegame", place: "CGameManager::Write_Savegame", this: "gameManager", args: ["int:0"], result: "void" },
    { name: "oCSavegameManager::SetAndWriteSavegame", place: "oCSavegameManager::SetAndWriteSavegame", this: "savegameManager", args: ["int:0", "saveinfo"], result: "void" },
    { name: "oCGame::CallScriptInit", place: "oCGame::CallScriptInit", this: "game", args: [], result: "void" },
    { name: "oCGame::CallScriptStartup", place: "oCGame::CallScriptStartup", this: "game", args: [], result: "void" },
    { name: "oCTriggerChangeLevel::TriggerTarget", place: "oCTriggerChangeLevel::TriggerTarget", this: "trigger", args: ["self"], result: "void" },
    { name: "oCInformationManager::CollectChoices", place: "oCInformationManager::CollectChoices", this: "infoManager", args: ["info"], result: "int" },
    { name: "zCViewDialogChoice::AddChoice", place: "zCViewDialogChoice::AddChoice", this: "dialogChoice", args: ["text:0", "int:1"], result: "void" },
    { name: "oCInformationManager::OnChoice", place: "oCInformationManager::OnChoice", this: "infoManager", args: ["choice"], result: "void" },
    { name: "oCInformationManager::OnTradeBegin", place: "oCInformationManager::OnTradeBegin", this: "infoManager", args: [], result: "void" },
    { name: "oCDocumentManager::Show", external: "Doc_Show", this: "documentManager", args: ["int:0"], result: "void" },
    { name: "oCGame::OpenLoadscreen", event: "game:loading" },
    // 0.9.42: a key of the keyboard in the game (the keys of the plugins: New Balance): first the manager of the game, then the game,
    // as in the original; a hook that gives 1 has used the key. The game does its own work of the key as before
    { name: "CGameManager::HandleEvent", event: "key:down" },
    { name: "oCGame::HandleEvent", event: "key:down" },
    // 0.9.63: a menu of the game opens (the pages of a new game: New Balance writes the difficulty when a key comes to its page)
    { name: "zCMenu::HandleEvent", event: "menu:open" },
    // 0.9.38: small places that a player sees: a talk, a dead body, a dropped item, a teleport, the best weapon, an overlay, the pause
    { name: "oCNpc::CanBeTalkedTo", place: "oCNpc::CanBeTalkedTo", args: [], result: "bool" },
    { name: "oCItem::GetStateEffectFunc", place: "oCItem::GetStateEffectFunc", this: "item", args: ["int:1"], result: "int" },
    { name: "oCNpc::OpenDeadNpc", place: "oCNpc::OpenDeadNpc", args: [], result: "void" },
    { name: "oCNpc::DoDropVob", place: "oCNpc::DoDropVob", args: ["item:0"], result: "bool" },
    { name: "oCNpc::BeamTo", place: "oCNpc::BeamTo", args: ["text:0"], result: "bool" },
    { name: "oCNpc::EquipBestWeapon", place: "oCNpc::EquipBestWeapon", args: ["int:0"], result: "void" },
    { name: "oCNpc::RemoveOverlay", place: "oCNpc::RemoveOverlay", args: ["text:0"], result: "void", withHero: true, near: true },
    { name: "oCNpc::IsHuman", place: "oCNpc::IsHuman", args: [], result: "bool", question: true },
    { name: "oCGame::Pause", place: "oCGame::Pause", this: "game", args: ["int:0"], result: "void" },
    { name: "oCGame::Unpause", place: "oCGame::Unpause", this: "game", args: [], result: "void" },
    { name: "oCGame::CloseLoadscreen", place: "oCGame::CloseLoadscreen", this: "game", args: [], result: "void" },
    // 0.9.39: the mobs (the tables of alchemy and of runes, the chests, the locks): the mob is `this`, the character that uses it the
    // argument; the game gives the mob in its first 12 arguments (mobOf)
    { name: "oCMobInter::CanInteractWith", place: "oCMobInter::CanInteractWith", this: "mob", args: ["self"], result: "bool", again: true },
    { name: "oCMobInter::StartInteraction", place: "oCMobInter::StartInteraction", this: "mob", args: ["self"], result: "void", again: true },
    { name: "oCMobInter::StopInteraction", place: "oCMobInter::StopInteraction", this: "mob", args: ["self"], result: "void", must: true },
    { name: "oCMobInter::CallOnStateFunc", place: "oCMobInter::CallOnStateFunc", this: "mob", args: ["self", "int:12"], result: "void" },
    { name: "oCMobInter::CanChangeState", place: "oCMobInter::CanChangeState", this: "mob", args: ["self", "int:12", "int:13"], result: "bool" },
    { name: "oCMobInter::HasUseWithItem", place: "oCMobInter::HasUseWithItem", this: "mob", args: ["self"], result: "bool" },
    { name: "oCMobLockable::PickLock", place: "oCMobLockable::PickLock", this: "mob", args: ["self", "int:12"], result: "int" },
    { name: "oCMobContainer::Open", place: "oCMobContainer::Open", this: "mob", args: ["self"], result: "void", must: true },
    // 0.9.41: the items in the hands in the animations (the flask at the table of alchemy, the food), the armor of AI_EquipArmor, a
    // character taken off a mob at once, a character that goes away from the world
    { name: "oCNpc::EV_InsertInteractItem", place: "oCNpc::EV_InsertInteractItem", args: ["msg:oCMsgManipulate"], result: "int", hands: true },
    { name: "oCNpc::EV_ExchangeInteractItem", place: "oCNpc::EV_ExchangeInteractItem", args: ["msg:oCMsgManipulate"], result: "int", hands: true },
    { name: "oCNpc::EV_DestroyInteractItem", place: "oCNpc::EV_DestroyInteractItem", args: ["msg:oCMsgManipulate"], result: "int", hands: true },
    { name: "oCNpc::EV_EquipItem", place: "oCNpc::EV_EquipItem", args: ["msg:oCMsgManipulate"], result: "int" },
    { name: "oCMobInter::InterruptInteraction", place: "oCMobInter::InterruptInteraction", this: "mob", args: ["self"], result: "void", must: true },
    // the work of a character in every frame of the original (the poisons, the bleeding, the frost, the regeneration of New Balance): the
    // game does its own, the hooks come in turns (`tick`, see turns())
    { name: "oCNpc::ProcessNpc", tick: true },
    // 0.9.71: the life of the characters (lib/life.js): how often the loop of a state runs, whether a hit stops the one who is hit, the danger
    // for the music, a dead body that stays when the world is set up again and where it lies then
    { name: "oCNpc_States::DoAIState", place: "oCNpc_States::DoAIState", life: true, args: [], result: "int", deep: true, others: true },
    // 0.9.72: a character in a fight before its next move, and the events of the animations that only a plugin knows (New Balance: a troll
    // takes a stone and throws it)
    { name: "oCNpc::Fighting", place: "oCNpc::Fighting", life: true, args: [], result: "int", deep: true, others: true },
    { name: "zCModel::DoAniEvents", place: "zCModel::DoAniEvents", life: true, args: [], result: "int", deep: true },
    { name: "oCNpc::Interrupt", place: "oCNpc::Interrupt", life: true, args: ["int:0", "int:1"], result: "int", deep: true },
    { name: "oCAIHuman::GetEnemyThreat", place: "oCAIHuman::GetEnemyThreat", life: true, args: [], result: "int" },
    { name: "oCSpawnManager::CheckInsertNpc", place: "oCSpawnManager::CheckInsertNpc", life: true, args: [], result: "int", deep: true },
    { name: "oCSpawnManager::UseDeadNpcRoutinePos", place: "oCSpawnManager::UseDeadNpcRoutinePos", this: "spawnManager", args: ["self"], result: "bool", deep: true },
    // 0.9.84: the hero aims and walks with the bow (lib/aimwalk.js), the acrobatic roll (lib/sidesteps.js), the signs of the items
    // (lib/itemsigns.js); a spell has met a character: whether it does something to it; who may be in the focus of the hero
    { name: "oCAIHuman::BowMode", place: "oCAIHuman::BowMode", made: "aim" },
    { name: "zCRigidBody::SetVelocity", place: "oCAIHuman::PC_Strafe", made: "steps" },
    { name: "oCItem::RenderItem", made: "signs" },
    // the class of the collision that a hook gives to the effect is the answer (`meets`): how far the particles hit everyone, or 0
    { name: "oCVisualFX::SetCollisionEnabled", place: "oCVisualFX::SetCollisionEnabled", this: "effect", args: ["int:1"], result: "int", meets: true },
    { name: "oCVisualFX::ProcessCollision", place: "oCVisualFX::ProcessCollision", this: "effect", args: ["met:1"], result: "int", deep: true },
    { name: "oCNpc::FocusCheck", place: "oCNpc::FocusCheck", args: ["npc:0", "=130", "=0", "=0", "=0"], result: "bool", question: true, deep: true },
    { name: "oCSpawnManager::DeleteNpc", place: "oCSpawnManager::DeleteNpc", this: "spawnManager", args: ["npc:0"], result: "void", must: true },
];

/// `answers`: what the module answers for a function of the engine (address -> {how, fn}), the original of a hook when the game has
/// not just done it. `watch(name, fn)` is scripts.watch, `wrap(name, fn)` places.wrap, false without them (an older APK).
/// `guarded(place, value, fn)`: a place that fails is off
/// oCNpc::CanUse: the game said no, but only for a condition on a number that is no attribute of the engine (New Balance: 89..92,
/// its own values of a character in AIVARs, AIVRX_NPC_ATR_STAMINA on its armors). The engine has nothing to compare there and
/// took the clothes off the hero at every wound; the plugin judges those numbers in its own hook. The attributes are checked here
const ATTRIBUTES = ["health", "maxHealth", "mana", "maxMana", "strength", "dexterity"];
function onlyOwnConditions(npc, item) {
    if (npc === null || typeof npc !== "object" || item === null || typeof item !== "object" || !Array.isArray(item.condAtr)) return false;
    let own = false;
    for (let i = 0; i < item.condAtr.length; ++i) {
        const atr = item.condAtr[i] | 0, need = Array.isArray(item.condValue) ? item.condValue[i] | 0 : 0;
        if (need === 0) continue;
        if (atr < 0 || atr >= 8) { own = true; continue; }
        if (atr >= ATTRIBUTES.length || typeof npc[ATTRIBUTES[atr]] !== "number") return false;     // the regeneration: not known here
        if (npc[ATTRIBUTES[atr]] < need) return false;
    }
    return own;
}

// what the game does for a plugin that knocks out or kills a character itself
const FALLS = new Set(["oCNpc::ChangeAttribute", "oCNpc::DropUnconscious", "oCNpc::DoDie"]);
const REACH = "oCNpc::GetFightRange", FIGHT_RANGE = "oCNpc::SetFightRange";
const SAVES = new Set(["CGameManager::Write_Savegame", "oCSavegameManager::SetAndWriteSavegame"]);

function createHooks({ made = {}, symbols = null, shots = null, union, gothic, objects, views, makeText, setText = makeText, textOf = () => "", answers, trace = { list: null }, nameOf: engineName = a => `0x${a.toString(16)}`, watch, wrap = () => false, first = () => false, guarded, log, say = () => {}, withKey = (key, fn) => fn(), withActions = (actions, left, fn) => fn(), strictSaves = () => false, originalReach = () => true, beasts = null, falls = null, slots = {} }) {
    const { functions, fields, calls = {}, objects: layouts = {} } = SITES[gothic] || { functions: {}, fields: {} };
    // a __fastcall (the object in ECX, the first argument in EDX) needs union.callFast
    const canFast = union.version >= 6 && typeof union.callFast === "function";
    const sites = CALLS.filter(c => functions[c.name] !== undefined && (c.this !== "arrow" && c.this !== "effect" || shots !== null && shots.known()) && (functions[c.name][3] !== 1 || canFast))
        .filter(c => c.made === undefined || made[c.made] !== undefined)
        .map(c => ({ ...c, address: functions[c.name][0], places: functions[c.name][1], fast: functions[c.name][3] === 1, on: false, used: 0 }))
        // a function with fewer arguments in this game (oCGame::Pause of Gothic 1 has none) gets only as many as it has
        .map(s => s.args !== undefined && !s.fast && s.args.length > s.places ? { ...s, args: s.args.slice(0, s.places) } : s);
    const byName = new Map(sites.map(s => [s.name, s]));
    // the call of the game that runs now in the process of the plugins: the original gives its result for the same arguments, `result`
    // when the game has done it already, `run(numbers)` when the game does it now (a place: the numbers may be others)
    let pending = null;
    // The places whose work the game does now. What the game calls there goes to the hooks too, as in the original (EquipItem calls
    // EquipArmor and AddItemEffects), but not the same place again
    const running = new Set();
    const DEEPEST = 8;
    /// the hit whose hooks run now {victim, attacker, ptr}: its parts have the same oSDamageDescriptor. `askedHit`: the game without this
    /// place asks only whether a hit is let through (isHitAllowed of lib/runtime.js)
    const CRY = "oCNpc::OnDamage_Sound", WHOLE_HIT = "oCNpc::OnDamage", askedHit = { on: false, reached: false };
    let hit = null;
    const shotLists = new Map();                             // descriptor of a shot -> the damages of the game when the hit has begun
    const SPL_TRANSFORM = 47;                                // SPL_TrfSheep, the first transformation of Gothic 2
    const SENSES = 3000, LOOKS_AT = 16;                      // cm, characters: among whom one looks for its next enemy
    const QUESTIONS = 120;                                  // in a frame, for each place
    const QUESTION_MS = 250;                                 // how long an answer to a question holds
    const OWN_MS = 2000;                                     // the same for a question about the character alone (IsMonster)
    const OFTEN_MS = 1000;                                   // a place that comes often: the same character asks the hooks so often
    const BUDGET = 3;                                        // ms of a frame for the questions, the scripts and the places that come often
    const AGAIN_MS = 1000, tried = new Map();                // a place that a character tries again and again -> the last answer
    const answered = new Map();                              // a question -> the answer
    const lastOften = new Map();                             // a place that comes often and a character -> when the hooks let the game do it
    // the original engine runs the AI only of the characters near the hero (the spawn manager takes the others out of the world at
    // 50 m): the questions and the messages of the AI of the ones farther away the game answers itself
    const ACTIVE = 4500;
    const far = c => {
        if (!isCharacter(c) || c.isPlayer === true || typeof c.x !== "number") return false;
        const h = objects.player ? objects.player() : null;
        if (h === null || typeof h.x !== "number") return false;
        const dx = c.x - h.x, dy = c.y - h.y, dz = c.z - h.z;
        return dx * dx + dy * dy + dz * dz > ACTIVE * ACTIVE;
    };
    // the time: a clock of whole ms, the sum of many calls is right on the average
    const clock = () => Date.now();
    let depth = 0, spent = 0, cleared = 0, windowAt = 0, skipped = 0;
    const armor = createArmor();
    const canWait = s => s.question === true || s.often === true || s.external !== undefined;
    /// the hooks of the place, the time they take is counted; undefined when the game does it itself
    function timed(s, fn) {
        if (depth === 0 && canWait(s) && spent >= BUDGET) { ++skipped; return undefined; }
        const t = depth === 0 ? clock() : 0;
        ++depth;
        try {
            return fn();
        } finally {
            if (--depth === 0) { const d = clock() - t; spent += d; s.ms = (s.ms || 0) + d; }
            s.calls = (s.calls || 0) + 1;
        }
    }
    const life = createLife({ union, objects, layouts, functions, answers, symbols, textOf, makeText, setText, shots, clock });
    const hitFrame = layouts.oCAniCtrl_Human === undefined ? null : createHitFrame({ union, objects, layout: layouts.oCAniCtrl_Human, log });
    let picture = "";                                        // of the loading that runs now

    // --- the objects that are made for a call: one for each place and its role, used again in the next call (the same place does not run
    // inside of itself)
    const kept = new Map(), texts = new Set();
    function keep(key, size) {
        let p = kept.get(key);
        if (p === undefined) { p = union.alloc(size + 0x40); kept.set(key, p); }
        return p;
    }
    /// a zSTRING at the place: made once, then given another text
    function putText(ptr, value) {
        if (texts.has(ptr)) setText(ptr, String(value)); else { makeText(ptr, String(value)); texts.add(ptr); }
    }
    function object(cls, key) {
        const o = layouts[cls];
        if (o === undefined) return 0;
        const p = keep(`${key} ${cls}`, o.size);
        if (o.vtable) union.u32(p, o.vtable);
        union.u32(p + 4, 1);                                  // the count of the references
        return p;
    }
    const at = (ptr, cls, field) => layouts[cls] !== undefined && layouts[cls][field] !== undefined ? ptr + layouts[cls][field] : 0;
    const set = (ptr, cls, field, v) => { const a = at(ptr, cls, field); if (a !== 0) union.u32(a, v >>> 0); };
    const setText2 = (ptr, cls, field, v) => { const a = at(ptr, cls, field); if (a !== 0) putText(a, v || ""); };
    const getText = (ptr, cls, field) => { const a = at(ptr, cls, field); return a === 0 ? null : textOf(a); };
    const floatBits = v => { const b = new DataView(new ArrayBuffer(4)); b.setFloat32(0, Number(v) || 0, true); return b.getUint32(0, true); };
    const DAMAGES = 8;
    const EV_EQUIPITEM = 14;                                 // oCMsgManipulate::EV_EQUIPITEM

    const messageCalls = new Map();                          // the key of a message -> when its place was asked last
    /// a message of the AI: {subtype, target, text, number, number} of the game
    function message(cls, key, args, ptrOf, self = null, selfPtr = 0) {
        const p = object(cls, key);
        if (p === 0) return 0;
        // oCNpcMessage::IsInUse: the first frame of the work of a message it is not in use yet, the next ones it is (the game asks the
        // place in every frame of an attack or of drawing a weapon)
        const now = Date.now(), last = messageCalls.get(key);
        messageCalls.set(key, now);
        if (objects.messageInUse) objects.messageInUse(p, !newBlow && last !== undefined && now - last < 250);
        const sub = at(p, "zCEventMessage", "subType");
        if (sub !== 0) union.u16(sub, (args[0] | 0) & 0xFFFF);
        const target = ptrOf(args[1]), text = String(args[2] || ""), i0 = args[3] | 0, i1 = args[4] | 0;
        if (cls === "oCMsgWeapon") set(p, cls, "targetMode", i0);
        if (cls === "oCMsgAttack") { set(p, cls, "combo", i0); set(p, cls, "target", target); set(p, cls, "hitAni", objects.blowOf ? objects.blowOf(selfPtr, args[0] | 0) : -1); }
        if (cls === "oCMsgMagic") { set(p, cls, "level", i0); set(p, cls, "manaInvested", i1); set(p, cls, "target", target); }
        if (cls === "oCMsgConversation") { setText2(p, cls, "name", text); set(p, cls, "target", target); set(p, cls, "ani", -1); }
        if (cls === "oCMsgMovement") { set(p, cls, "targetVob", target); setText2(p, cls, "targetName", text); }
        // the item by its name, the slot of the hands (ZS_LEFTHAND...) for the items of the animations
        if (cls === "oCMsgManipulate") {
            setText2(p, cls, "name", text); setText2(p, cls, "slot", String(args[5] || "")); set(p, cls, "flag", i1);
            // EV_EQUIPITEM (AI_EquipArmor): the item is the object of the message, as in the original (a hook reads it)
            // it is an armor, and it is active when the character wears it already (the hook of New Balance then does not put it on again)
            const item = (args[0] | 0) === EV_EQUIPITEM && text !== "" && objects.itemObject
                ? objects.itemObject({ instance: text, count: 1, category: objects.ITM_CAT_ARMOR, equipped: objects.wears ? objects.wears(self, text) : false }, `${key} equip`) : 0;
            set(p, cls, "targetVob", item);
        }
        return p;
    }

    /// An argument of a function of the engine made of the arguments of the game. `back(given)` writes into `given` what a hook has
    /// changed, before the work of the game; `after(result)` what the game has done, for the hooks after it
    function argument(kind, key, self, selfPtr, args, ptrOf, backs) {
        const [what, rest] = kind.split(":");
        if (what === "self") return selfPtr;
        if (what[0] === "=") return Number(kind.slice(1)) >>> 0;
        if (what === "npc") return ptrOf(args[Number(rest)]);
        if (what === "item") { const v = args[Number(rest)]; return v !== null && typeof v === "object" ? objects.itemObject(v, `npc ${self ? self.id : "-"}`) : 0; }
        if (what === "int") return (args[Number(rest)] | 0) >>> 0;
        if (what === "float") return floatBits(args[Number(rest)]);
        if (what === "text") {
            const n = Number(rest), p = keep(`${key} text ${n}`, 0x14);
            putText(p, args[n] === undefined ? "" : args[n]);
            backs.push(given => { given[n] = textOf(p); });
            return p;
        }
        if (what === "place") {
            const p = keep(`${key} place ${rest}`, 0x10);
            for (let i = 0; i < 3; ++i) union.u32(p + i * 4, floatBits(args[Number(rest)  + i]));
            return p;
        }
        // zSVisualFXColl: what the effect has met, where, and the normal there
        if (what === "met") {
            const p = keep(`${key} met`, 0x1C), c = args[Number(rest)];
            union.u32(p, ptrOf(c));
            [c.x, c.y + HAND, c.z, 0, 1, 0].forEach((v, i) => union.u32(p + 4 + i * 4, floatBits(v)));
            return p;
        }
        if (what === "arrow") return shot.vob;
        if (what === "report") return shots.report(key, [1, 2, 3].map(i => Number(args[i]) || 0), shot.vob, ptrOf(args[4]));
        if (what === "msg") return message(rest, key, args, ptrOf, self, selfPtr);
        if (what === "damage") {
            const C = "oSDamageDescriptor", attacker = ptrOf(args[0]);
            // a part of a hit that a hook of the whole hit has now: the same object, with what the hook has written there
            const whole = hit !== null && hit.victim === selfPtr && hit.attacker === attacker;
            const p = whole ? hit.ptr : keep(`${key} damage`, (layouts[C] || { size: 0x100 }).size);
            const first = whole ? () => {} : set;
            if (!whole) { setText2(p, C, "strVisualFX", ""); for (const f of ["fTimeDuration", "fTimeInterval", "fDamagePerInterval"]) set(p, C, f, 0); }
            const d = Array.from({ length: DAMAGES }, (_, i) => args[1 + i] | 0);
            set(p, C, "pVobAttacker", attacker); set(p, C, "pNpcAttacker", attacker);
            // what the attacker fights with: the weapon in his hand, the chance to hit, the true guild
            const spell = args[1 + DAMAGES] | 0, by = args[0], melee = attacker !== 0 && spell === 0 && (by.weaponState === 2 || by.weaponState === 3);
            // A shot, as in the original: the list is empty, the arrow has the damage of the bow and the hook adds the strength or the dexterity
            // itself. In the list of the game are both. An older APK does not tell the arrow: then the list stays full and there is no weapon
            const name = args[4 + DAMAGES], bonus = args[5 + DAMAGES] | 0, inList = new Array(DAMAGES).fill(0);
            let weapon = melee && objects.weaponOf ? objects.weaponOf(attacker) : 0, kinds = args[3 + DAMAGES] | 0;
            if (!whole) shotLists.delete(p);
            if (gothic === "G2" && attacker !== 0 && spell === 0 && typeof name === "string" && name !== "" && objects.munitionOf) {
                // a part of the hit counts from the list that the whole hit has begun with, the rest is what a hook has added since
                const list = shotLists.get(p) || d.slice();
                weapon = objects.munitionOf(name, list.map(v => v === 0 ? 0 : Math.max(0, v - bonus)), by.weaponState === 5, by);
                if (weapon !== 0) {
                    if (!whole) shotLists.set(p, list);
                    list.forEach((v, i) => { inList[i] = v; d[i] -= v; });
                    kinds = list.reduce((a, v, i) => v !== 0 ? a | 1 << i : a, 0);
                }
            }
            set(p, C, "pItemWeapon", weapon);
            // the effect of the spell (the plugins burn by its name), not in an older APK
            const effect = args[6 + DAMAGES], level = args[7 + DAMAGES] | 0, spread = isSpread(effect);
            const fx = spell !== 0 && attacker !== 0 && typeof effect === "string" && effect !== "" && shots !== null && shots.known()
                ? shots.spellEffect(`${key} damage`, effect, attacker, ptrOf(self), { spell: spread ? 0 : spell, level: Math.max(1, level), kinds, damage: args.slice(1, 1 + DAMAGES).reduce((a, b) => a + b, 0) }) : 0;
            set(p, C, "pFXHit", fx);
            first(p, C, "dwFieldsValid", 1 | 2 | (weapon !== 0 ? 8 : 0) | (fx !== 0 ? 16 : 0) | 32 | 64 | 128 | 512);
            if (objects.fight) { if (attacker !== 0) objects.fight(attacker, args[0]); if (isCharacter(self)) objects.fight(ptrOf(self), self); }
            if (!whole && attacker !== 0 && objects.ownDamage) objects.ownDamage(attacker, melee || spell !== 0 || by.weaponState > 1 ? inList : d);
            set(p, C, "nSpellID", spread ? 0 : spell); first(p, C, "nSpellLevel", Math.max(1, level)); set(p, C, "enuModeDamage", kinds);
            const ary = at(p, C, "aryDamage");
            if (ary !== 0) d.forEach((v, i) => union.u32(ary + i * 4, v >>> 0));
            set(p, C, "fDamageTotal", floatBits(d.reduce((a, b) => a + b, 0)));
            first(p, C, "fDamageMultiplier", floatBits(1));
            set(p, C, "bDamageDontKill", args[2 + DAMAGES] | 0);
            first(p, C, "fDamageReal", 0); first(p, C, "fDamageEffective", 0);
            backs.push(given => {
                if (ary !== 0) for (let i = 0; i < DAMAGES; ++i) given[1 + i] = (union.u32(ary + i * 4) | 0) + inList[i];
                const keepAlive = at(p, C, "bDamageDontKill");
                if (keepAlive !== 0) given[2 + DAMAGES] = union.u32(keepAlive) | 0;
            });
            if (key !== (byName.get(WHOLE_HIT) || {}).address) backs.after = r => { set(p, C, "fDamageReal", floatBits(r)); set(p, C, "fDamageEffective", floatBits(r)); };
            return p;
        }
        if (what === "info") {
            const p = object("oCInfo", key), pd = at(p, "oCInfo", "pd");
            if (p === 0 || pd === 0) return p;
            set(pd, "Tpd", "nr", args[0]); set(pd, "Tpd", "important", args[1]); set(pd, "Tpd", "permanent", args[2]); set(pd, "Tpd", "trade", args[3]);
            setText2(pd, "Tpd", "description", args[4]);
            return p;
        }
        if (what === "choice") {
            const p = keep(`${key} choice`, (layouts.oCInfoChoice || { size: 0x18 }).size);
            setText2(p, "oCInfoChoice", "Text", args[0]); set(p, "oCInfoChoice", "Function", args[1]);
            infoOfChoice(key, p, args);
            return p;
        }
        if (what === "saveinfo") {
            const p = object("oCSavegameInfo", key);
            if (p === 0) return 0;
            set(p, "oCSavegameInfo", "m_SlotNr", args[0]); setText2(p, "oCSavegameInfo", "m_Name", args[1]);
            return p;
        }
        return 0;
    }

    /// oCInformationManager::OnChoice: the hooks look for the choice in the list of the info that runs (oCInformationManager.Info,
    /// oCInfo.listChoices) and read its instance. That was 0: New Balance read at 0x58 and its hook was off. The args after the text and
    /// the function: the symbol of the info, the place of the choice in its list, the count of the choices
    function infoOfChoice(key, choice, args) {
        const im = objects.engineObject ? objects.engineObject("infoManager") : 0;
        if (im === 0 || fields.oCInformationManager_Info === undefined) return;
        const info = object("oCInfo", `${key} the info of the choice`);
        if (info === 0) return;
        set(info, "oCInfo", "instance", args[2] === undefined ? -1 : args[2]);
        const count = Math.max(1, Math.min(64, args[4] | 0)), index = Math.max(0, Math.min(count - 1, args[3] | 0));
        const nodes = keep(`${key} the list of the choices`, 8 * count);
        const other = keep(`${key} another choice`, (layouts.oCInfoChoice || { size: 0x18 }).size);
        for (let i = 0; i < count; ++i) {
            union.u32(nodes + 8 * i, i === index ? choice : other);
            union.u32(nodes + 8 * i + 4, i + 1 < count ? nodes + 8 * (i + 1) : 0);
        }
        const list = at(info, "oCInfo", "listChoices");
        if (list !== 0) { union.u32(list, 0); union.u32(list + 4, nodes); }
        union.u32(im + fields.oCInformationManager_Info, info);
    }

    /// the object of the function: the character, an object of the engine, or one that is made of the arguments of the game
    function thisOf(s, self, selfPtr, args, ptrOf, backs) {
        const kind = s.this;
        if (kind === undefined) return selfPtr;
        if (kind === "spell") {
            const C = "oCSpell", p = object(C, s.address);
            if (p === 0) return 0;
            const target = ptrOf(args[1]);
            set(p, C, "spellCaster", selfPtr); set(p, C, "spellCasterNpc", selfPtr);
            set(p, C, "spellTarget", target); set(p, C, "spellTargetNpc", target);
            // a transformation that ends: the hero is in `saveNpc` while he is an animal. The game does not tell which one it was
            const ends = args[0] < 0;
            set(p, C, "saveNpc", ends ? selfPtr : 0);
            set(p, C, "spellID", ends ? SPL_TRANSFORM : args[0]); set(p, C, "spellLevel", args[2]); set(p, C, "manaInvested", args[3]);
            set(p, C, "spellEnabled", 1); set(p, C, "spellStatus", 0);
            return p;
        }
        if (kind === "trigger") {
            const C = "oCTriggerChangeLevel", p = object(C, s.address);
            if (p === 0) return 0;
            setText2(p, C, "levelName", args[0]); setText2(p, C, "startVob", args[1]);
            backs.push(given => {
                const level = getText(p, C, "levelName"), vob = getText(p, C, "startVob");
                if (level !== null) given[0] = level;
                if (vob !== null) given[1] = vob;
            });
            return p;
        }
        if (kind === "arrow") {
            // SetupAIVob: {the arrow, the target, its velocity}; the others: {its name, ..., the target}
            const setup = s.name === SHOOT, at = s.name === HIT ? [1, 2, 3].map(i => Number(args[i]) || 0) : [self.x, self.y + HAND, self.z];
            const target = args[setup ? 1 : args.length - 1], a = self.rotation * Math.PI / 180;
            const way = setup ? [2, 3, 4].map(i => Number(args[i]) || 0) : [Math.cos(a) * SPEED, 0, Math.sin(a) * SPEED];
            shot = shots.arrow(s.name, setup ? args[0] : { instance: String(args[0]), count: 1 }, at, way, selfPtr, ptrOf(target));
            if (shot === null) return 0;
            shots.moves(shot.vob);
            return shot.ai;
        }
        if (kind === "effect") return shots.spellEffect(s.address, String(args[0]), selfPtr, ptrOf(self.target), { spell: isSpread(args[0]) ? 0 : args[2] | 0, visible: s.meets === true });
        if (kind === "mob") return mobOf(s, args);
        if (kind === "anictrl") return objects.ctrlOf(selfPtr);
        if (kind === "item") return argument("item:0", s.address, self, selfPtr, args, ptrOf, backs);
        return objects.engineObject ? objects.engineObject(kind) : 0;
    }

    /// a mob of the game (Interactive) as an oCMobInter of the class that it is: the game gives [name, scheme, state, the number of
    /// the states, the function of the states, the condition, the item to use, the target, the focus name, the key, the code of the
    /// lock, the class]. The hooks of the plugins (the tables of alchemy and of runes of New Balance) read the scheme, the state and
    /// the function there
    function mobOf(s, args) {
        const cls = layouts[args[11]] !== undefined ? args[11] : "oCMobInter";
        const base = layouts.oCMobInter;
        if (base === undefined) return 0;
        const p = keep(`${s.address} mob`, Math.max(0x300, (layouts[cls] || base).size));
        const vt = (layouts[cls] || base).vtable;
        if (vt) union.u32(p, vt);
        union.u32(p + 4, 1);
        setText2(p, "zCObject", "objectName", args[0]); setText2(p, "oCMOB", "name", args[8]);
        setText2(p, "oCMobInter", "sceme", args[1]);
        set(p, "oCMobInter", "state", args[2] | 0); set(p, "oCMobInter", "state_num", args[3] | 0); set(p, "oCMobInter", "state_target", args[2] | 0);
        setText2(p, "oCMobInter", "onStateFuncName", args[4]); setText2(p, "oCMobInter", "conditionFunc", args[5]);
        setText2(p, "oCMobInter", "useWithItem", args[6]); setText2(p, "oCMobInter", "triggerTarget", args[7]);
        if (cls === "oCMobContainer" || cls === "oCMobDoor") { setText2(p, "oCMobLockable", "keyInstance", args[9]); setText2(p, "oCMobLockable", "pickLockStr", args[10]); }
        return p;
    }

    /// a call of a function of the engine: a __fastcall has its first argument in EDX
    const callOf = (s, self, values) => s.fast ? union.callFast(s.entry || s.address, self, values.length > 0 ? values[0] : 0, ...values.slice(1)) : union.call(s.entry || s.address, self, ...values);
    /// the places of 4 bytes on the stack, and what the answer of the original gets: (this, EDX, ...) for a __fastcall
    const howOf = s => s.fast ? { args: Math.max(0, s.places - 1), fastcall: true } : { args: s.places };
    const givenOf = (s, a) => s.fast && s.places === 0 ? a.slice(0, 1) : a;
    /// the character of the call has to be there
    const needsCharacter = s => s.this === undefined || s.this === "spell" || s.this === "trigger" || s.this === "anictrl" || s.this === "arrow" || s.this === "effect" || s.args.includes("self");

    /// before the plugins: their hooks call these answers as the original
    function define() {
        const given = new Map();
        for (const s of sites) {
            // the function of the engine stays what it is for the plugins that call it
            if (s.made !== undefined) continue;
            const before = answers.get(s.address);
            const own = s.name === "oCGame::OpenLoadscreen" ? openLoadscreen : null;
            const how = before ? before.how : howOf(s), fn = (...all) => {
                const a = givenOf(s, all);
                if (pending !== null && pending.address === s.address && pending.values.length === a.length && pending.matches(a)) {
                    if (pending.run !== undefined && !pending.ran) { pending.ran = true; pending.result = pending.run(a) >>> 0; }
                    return pending.result;
                }
                // a part of the work of the place that runs now, for its objects: the game does the place (its numbers stay)
                if (pending !== null && pending.parts !== undefined && pending.parts.has(s.name) && pending.values.length <= a.length && pending.matches(a)) {
                    if (!pending.ran) { pending.ran = true; pending.result = pending.run(pending.values) >>> 0; }
                    return 0;
                }
                if (own !== null) return own(...a);
                // oCNpc::Equip called by a plugin itself (its hook of oCNpc::EV_EquipItem, AI_EquipArmor), not in the place of the game
                if (s.name === "oCNpc::Equip" && objects.equip) return objects.equip(a[0], a[1]);
                // a plugin that kills or knocks out itself (its own damage)
                if (s.name === WHOLE_HIT) { if (askedHit.on) { askedHit.reached = true; return 0; } return blow(a[0], a[1]); }
                if (s.name === CRY) return objects.cry ? objects.cry(a[0]) : 0;
                if (s.name === "oCNpc::DoDie" && objects.fall) return objects.fall(a[0], true, a[1]);
                if (s.name === "oCNpc::DropUnconscious" && objects.fall) return objects.fall(a[0], false, a[2]);
                return before ? before.fn(...a) : 0;
            };
            given.set(s.address, { how, fn });
            union.define(s.address, how, fn);
        }
        life.define(given);
    }

    /// oCGame::OpenLoadscreen(gameStart, world) of the original: the window of the loading with its picture
    function openLoadscreen(self) {
        if (fields.oCGame_load_screen === undefined || self === 0) return 0;
        union.u32(self + fields.oCGame_load_screen, views.make(picture || "LOADING.TGA"));
        return 0;
    }

    /// The places that a plugin has hooked now: the game asks them. Again after every change of the code of the plugins
    function refresh() {
        if (!reaching && gothic === "G2" && objects.reachOf && originalReach()) reaching = wrap(REACH, fightRange);
        for (const s of sites) {
            s.entry = entryOf(union, gothic, s.name, s.address);
            // a hook in the table of the virtual functions
            if (slots[s.name] !== undefined && s.entry === s.address) s.entry = union.u32(slots[s.name]) || s.address;
            const hooked = s.entry !== s.address || union.isPatched(s.address, 5);
            if (hooked === s.on) continue;
            if (s.external !== undefined && !watch(s.external, hooked ? (args, result) => fromScripts(s, args, result) : null)) continue;
            if (s.place !== undefined && !wrap(s.place, hooked ? (self, args, original) => s.made !== undefined ? madePlace(s, self, args, original) : fromPlace(s, self, args, original) : null)) continue;
            if (s.first !== undefined && !first(s.first, hooked ? (self, args) => { blowLands(s, self, args); return undefined; } : null)) continue;
            s.on = hooked;
            if (s.made !== undefined) made[s.made].hooked?.(hooked, hooked ? work => ownWork(s, work) : null);
            if (hooked) log(`the hook of ${s.name} runs ${s.tick ? "for the characters near the hero" : `when ${s.own ? s.own : `the game ${s.external ? `calls ${s.external}` : s.place || s.first ? "does the same" : s.made ? "draws the bags" : s.event === "key:down" ? "gets a key" : s.event === "menu:open" ? "opens a menu" : "opens the loading screen"}`}`}`);
        }
    }

    const isCharacter = c => c !== null && typeof c === "object" && c.valid !== false;

    /// a blow of the hero lands: the hooks of the frame that hits, then the game goes on with its own hit
    function blowLands(s, self, args) {
        if (!s.on || hitFrame === null || running.has(s) || !isCharacter(self) || self.isPlayer !== true || !(self.weaponState >= 2 && self.weaponState <= 3)) return;
        running.add(s);
        const waits = pending;
        pending = null;
        try { guarded(s.name, undefined, () => { if (hitFrame.run(self, isCharacter(args[0]) ? args[0] : null, (...values) => timed(s, () => callOf(s, values[0], values.slice(1))))) ++s.used; }); } finally { pending = waits; running.delete(s); }
    }

    /// a place whose work is a file of this mod: undefined and the game does it when that fails
    function madePlace(s, self, args, original) {
        if (!s.on || !isCharacter(self)) return undefined;
        ++s.used;
        return guarded(s.name, undefined, () => made[s.made].place(self, args, original));
    }

    /// The hook of a made place counts something for itself too (New Balance: what a shot costs, how far the string is drawn). It runs for that after
    /// the work of the game, with the actions of the game that the player holds (`held`), the button of the shot (`left`) and what the character played
    /// (`ani`). What it would begin or draw is left out. Gives back the color of its picture on the screen, null: none
    function ownWork(s, { self, held, left, ani }) {
        if (!s.on || running.has(s) || !isCharacter(self)) return null;
        return guarded(`${s.name} (its numbers)`, null, () => {
            const ptr = objects.paint(self, true), human = objects.humanOf(ptr);
            if (human === 0) return null;
            running.add(s);
            const waits = pending;
            pending = null;
            let color = null;
            try { color = views.colorOf(() => objects.byGame(ani, () => withActions(held, left, () => timed(s, () => callOf(s, human, [0]))))); } finally { pending = waits; running.delete(s); }
            objects.collectOf(ptr);
            return color;
        });
    }

    /// The messages that a hook has posted for a character in its place, as the steps of the game (FightAlgo::Action, 4 bits for each, the
    /// first one in the lowest bits; it has 6 of them). A hook that has posted nothing and has not called the original does not want a blow
    /// now (it has done something else: the spells of a boss): the character waits a moment
    const STEPS = 6, NOTHING = 10, STEP = { forward: 4, left: 5, right: 6, run: 4, parade: 9, strafeL: 7, strafeR: 8, strafes: 15, back: 3, wait: 11 };
    let toldMoves = 0;
    const lastMoves = new Map(), whoIs = c => c.serial === undefined ? c.id : c.serial;    // a character -> its last move {move, steps, at}, for lib/standoff.js
    function stepsOf(self, posted) {
        if (posted.length === 0) return NOTHING;
        const steps = posted.flatMap(m => m === "strafeL" || m === "strafeR" ? [STEP[m], STEP.strafes] : [STEP[m]]).slice(0, STEPS);
        if (toldMoves < 30) { ++toldMoves; log(`[fight] a plugin gives ${self.name || self.instance} the blows ${posted.join(", ")}`); }
        return steps.reduce((sum, v, i) => sum | v << i * 4, 0);
    }

    /// oCNpc::GetFightRange, a place of the game itself: how far a blow of the character reaches. The game adds FIGHT_RANGE_BASE of both
    /// characters; the original counts to the box of the target, and a plugin may change the ranges of a character (objects.reachOf)
    let reaching = false;
    const reaches = new Set();
    function fightRange(self, [target, def, walking]) {
        if (!isCharacter(self) || !isCharacter(target)) return undefined;
        const reach = guarded(REACH, undefined, () => objects.reachOf(self, target, walking !== 0));
        if (reach === undefined) return undefined;
        if (walking === 0 && reaches.size < 24 && (self.isPlayer === true || target.isPlayer === true)) {
            const name = c => c.isPlayer === true ? "the hero" : c.name || c.instance, weapon = self.weaponState === 2 || self.weaponState === 3 ? self.weaponItem : "the fists";
            const key = `${name(self)} ${weapon} ${name(target)}`;
            if (!reaches.has(key)) { reaches.add(key); log(`[range] ${name(self)} (${weapon}) reaches ${name(target)} at ${reach} cm, as in the original engine (the game: ${def})`); }
        }
        return reach;
    }

    /// the original of a call: the same arguments
    const same = values => a => values.every((v, i) => v === (a[i] >>> 0));

    /// a function of the scripts has run: the same function of the engine with the hooks of the plugins
    function fromScripts(s, args, result) {
        if (!s.on || running.has(s) || running.size >= DEEPEST) return undefined;
        if (s.this === undefined && !isCharacter(args[s.self])) return undefined;
        return timed(s, () => guarded(s.name, undefined, () => {
            const painted = [];
            const paint = c => { const p = objects.paint(c, c.isPlayer === true); painted.push(p); return p; };
            const ptrOf = c => isCharacter(c) ? paint(c) : 0;
            const backs = [];
            const self = s.this === undefined ? paint(args[s.self]) : thisOf(s, null, 0, args, ptrOf, backs);
            if (self === 0) return undefined;
            const values = s.args.map(a => argument(a, s.address, null, self, args, ptrOf, backs));
            const native = s.result === "bool" ? (result ? 1 : 0) : result | 0;
            const before = pending, all = [self, ...values];
            pending = { address: s.address, values: all, matches: same(all), result: native >>> 0 };
            let r;
            try {
                r = callOf(s, self, values);
            } finally {
                pending = before;
            }
            // what a hook has changed in the characters goes to the game
            for (const p of painted) objects.collectOf(p);
            ++s.used;
            if (s.result === "void") return undefined;
            const value = s.result === "bool" ? (r !== 0 ? 1 : 0) : r | 0;
            return value === native ? undefined : value;
        }));
    }

    /// the game is at a place: the same function of the engine with the hooks of the plugins. The game does its work when they call the
    /// original (`original()` of the place); a hook that does not call it keeps the game from doing it, and its result is given
    function fromPlace(s, self, args, original) {
        // the game knocks this one out because a plugin has said so: its hooks have done their part already
        if (FALLS.has(s.name) && objects.isFalling && objects.isFalling(self)) return undefined;
        if (s.name === "oCNpc::ChangeAttribute" && ownHit !== null && isCharacter(self) && self.id === ownHit.id) {
            const mine = (args[0] | 0) === 0 && (args[1] | 0) === -ownHit.value;
            if (mine) { ownHit = null; return 0; }
        }
        if (s.name === "oCNpc::ChangeAttribute" && landing !== null && isCharacter(self) && self.id === landing.id && (args[0] | 0) === 0 && (args[1] | 0) < 0) return 0;
        if (s.name === FALL) return fallPlace(s, self, args, original);
        if (s.name === WHOLE_HIT) return wholeHitPlace(s, self, args, original);
        if (s.name === "oCNpc::OnDamage_Hit") return hitPlace(s, self, args, original);
        if (s.others === true && isCharacter(self) && self.isPlayer === true) return undefined;
        if (s.name === SHOOT) return shootPlace(s, self, args, original);
        if (s.name === HIT) return arrowHitPlace(s, self, args, original);
        const body = s.body === undefined ? null : args[s.body];
        const r = isCharacter(body) && objects.inFocus ? objects.inFocus(body, () => fromPlaceOf(s, self, args, original)) : fromPlaceOf(s, self, args, original);
        // the game answers oCNpc::CanUse itself (no hook, or the hooks are skipped): a no only for the numbers of a mod is a yes
        if (r === undefined && s.name === "oCNpc::CanUse" && onlyOwnConditions(self, args[0]) && (original(Array.from(args)) | 0) === 0) return 1;
        // a monster that the game could not let put its fists away, or take its club (lib/beasts.js)
        const failed = beasts === null ? undefined : s.name === "oCNpc::EV_RemoveWeapon" ? beasts.removeFailed : s.name === "oCNpc::EV_DrawWeapon" ? beasts.drawFailed : undefined;
        if (failed !== undefined && beasts.isBeast(self) && ((r === undefined ? original(Array.from(args)) : r) | 0) === 0 && failed(self)) return 1;
        return r;
    }
    /// oCAIArrow::SetupAIVob: the original gives the arrow its velocity, a hook its own one (zCRigidBody::SetVelocity) or takes its weight. The
    /// game shoots it so after the hooks
    let shot = null, told = 0;
    const SHOOT = "oCAIArrow::SetupAIVob", HIT = "oCAIArrow::ReportCollisionToAI", HAND = 130, SPEED = 3000, SLOWEST = 100;
    function shootPlace(s, self, args, original) {
        shot = null;
        const r = fromPlaceOf(s, self, args, () => 1);
        if (r === undefined || shot === null) return undefined;
        const way = shots.velocity(shot.body), falls = shots.falls(shot.body), given = Array.from(args);
        if (way.every(Number.isFinite) && Math.hypot(...way) >= SLOWEST) {
            // a hook aims at the place of the target: in the original that is the middle of a character, here its feet
            const t = args[1], flat = Math.hypot(way[0], way[2]);
            if (isCharacter(t) && flat > 1 && way.some((v, i) => v !== args[2 + i])) way[1] += objects.heightOf(objects.npcObject(t)) / 2 * flat / Math.max(100, Math.hypot(t.x - self.x, t.z - self.z));
            way.forEach((v, i) => { given[2 + i] = v; });
        }
        given[5] = falls ? 1 : 0;
        if ((!falls || given.some((v, i) => i > 1 && i < 5 && v !== args[i])) && told < 20) { ++told; log(`[shot] ${self.name || self.instance} shoots ${falls ? "" : "straight "}with ${Math.round(Math.hypot(...given.slice(2, 5)))} cm/s, a plugin wants it so`); }
        original(given);
        return 1;
    }
    /// oCAIArrow::ReportCollisionToAI: the game does its hit, the hooks see an arrow that has met something. 0 for the game: its way is over
    function arrowHitPlace(s, self, args, original) {
        shot = null;
        const r = fromPlaceOf(s, self, args, (...a) => { const done = original(...a); if (shot !== null) shots.landed(shot, isCharacter(args[4])); return done; });
        if (r === undefined || shot === null) return undefined;
        return shots.isStill(shot.vob) ? 0 : 1;
    }
    /// oCNpc::OnDamage: a hook that does not call the original has stopped the hit (a dodge, a friend, a boss that is safe now)
    let stopped = 0;
    function wholeHitPlace(s, self, args, original) {
        let ran = false;
        const r = fromPlaceOf(s, self, args, (...a) => { ran = true; return original(...a); });
        if (r !== undefined && !ran && stopped < 40 && isCharacter(self) && isCharacter(args[0])) {
            ++stopped;
            const nameOf = c => c.isPlayer === true ? "the hero" : c.name || c.instance;
            log(`[hit] a plugin does not let ${nameOf(args[0])} hurt ${nameOf(self)}`);
        }
        return r;
    }
    /// oCNpc::OnDamage_Hit: a hook that takes the health itself (New Balance) does not call the original. The game learned nothing of the hit
    /// then: no stumble, no blood, no sound, no words of the others. So the game does its hit after it, without its loss of health
    let ownHit = null, hits = 0, heroHits = 0;
    function hitPlace(s, self, args, original) {
        ownHit = null;
        const before = isCharacter(self) ? self.health : 0;
        let ran = false;
        let r;
        if (objects.hit && before > 0 && isCharacter(args[0])) objects.hit({ victim: self, by: args[0], spares: (args[2 + DAMAGES] | 0) !== 0 });
        try { r = fromPlaceOf(s, self, args, (...a) => { ran = true; return original(...a); }); }
        finally { if (objects.hit) objects.hit(null); }
        if (r === undefined || !isCharacter(self)) return r;
        const down = self.dead === true || self.unconscious === true, lost = before - self.health;
        const byHero = isCharacter(args[0]) && args[0].isPlayer === true;
        if (byHero ? ++heroHits <= 120 : self.isPlayer === true && ++hits <= 40) {
            // what the damage comes from, for the blows of the hero: a blow that misses its chance does only a small part
            const talent = byHero ? { 2: 1, 3: 2, 4: 3, 5: 4 }[args[0].weaponState] : undefined;
            const chance = talent !== undefined && objects.chanceOf ? objects.chanceOf(objects.npcObject(args[0]), talent) : undefined;
            const nameOf = c => !isCharacter(c) ? "?" : c.isPlayer === true ? "the hero" : c.name || c.instance;
            log(`[hit] ${nameOf(args[0])} hits ${nameOf(self)}: health ${before} -> ${self.health}${self.dead === true ? ", dead" : self.unconscious === true ? ", unconscious" : ""}${ran ? " (the game takes it)" : lost === 0 ? " (the plugin took nothing)" : ""}${byHero ? `; strength ${args[0].strength}, dexterity ${args[0].dexterity}${chance === undefined ? "" : `, chance to hit ${chance} %`}` : ""}`);
        }
        const change = byName.get("oCNpc::ChangeAttribute");
        if (ran || down || lost <= 0 || change === undefined || !change.on) return r;
        const value = original(Array.from(args)) | 0;
        if (value > 0) ownHit = { id: self.id, value };
        return value;
    }
    /// oCNpc::CreateFallDamage (lib/falls.js): the game gives the speed at the end of a fall, the original the way of it in cm, and only after a
    /// deep fall. A hook that does it itself (New Balance) sends the damage to the character as a message. The game lands the character then (the
    /// animation, the voice) and its own damage is left out
    const FALL = "oCNpc::CreateFallDamage";
    let landing = null, sent = null, toldFalls = 0;
    function fallPlace(s, self, args, original) {
        const change = byName.get("oCNpc::ChangeAttribute");
        if (falls === null || !isCharacter(self) || self.dead === true || change === undefined || !change.on || !isDeep(self)) return undefined;
        const values = falls.of(self.guild), way = wayOf(Number(args[0]) || 0), before = self.health;
        if (values === null) return undefined;
        objects.fallsFrom(objects.paint(self, true), values.height, values.damage);
        const outer = sent, list = sent = [];
        let ran = false, r;
        try { r = fromPlaceOf(s, self, [way], () => { ran = true; return original(Array.from(args)); }); } finally { sent = outer; }
        if (r === undefined) return undefined;
        if (!ran) {
            landing = self;
            try { original(Array.from(args)); } finally { landing = null; }
        }
        for (const [ptr, damage] of list) takeDamage(ptr, damage);
        if (toldFalls < 20) { ++toldFalls; log(`[hit] ${self.isPlayer === true ? "the hero" : self.name || self.instance} has fallen ${Math.round(way)} cm: health ${before} -> ${self.health}${ran ? " (the game takes it)" : ""}`); }
        return r;
    }
    /// zCEventManager::OnMessage with an oCMsgDamage: oCNpc::OnDamage with its hooks. A damage that is only a sum belongs to its kind
    function damaged(ptr, damage) { if (sent !== null) sent.push([ptr, damage]); else takeDamage(ptr, damage); }
    function takeDamage(ptr, damage) {
        const D = layouts.oSDamageDescriptor, c = objects.character(ptr);
        if (D === undefined || !isCharacter(c) || c.dead === true) return;
        const places = Array.from({ length: DAMAGES }, (_, i) => damage + D.aryDamage + i * 4);
        if (places.every(p => union.i32(p) === 0)) {
            const kind = union.u32(damage + D.enuModeDamage), total = Math.round(union.f32(damage + D.fDamageTotal));
            if (!(total > 0)) return;
            union.u32(places[Math.max(0, Math.min(DAMAGES - 1, 31 - Math.clz32(kind || 1)))], total);
        }
        const s = byName.get(WHOLE_HIT);
        if (s !== undefined && s.on) guarded(s.name, 0, () => callOf(s, ptr, [damage])); else blow(ptr, damage);
    }

    /// oCNpc::OnDamage called by a plugin: a blow of its own, the game knows nothing of it. The original takes the health in
    /// oCNpc::OnDamage_Hit (with its hooks), then the character falls or feels it
    let blows = 0, toldBlows = 0;
    function blow(victim, damage) {
        const c = objects.character(victim), C = "oSDamageDescriptor";
        if (!isCharacter(c) || c.dead === true || damage === 0 || layouts[C] === undefined || blows >= 4) return 0;
        const attacker = union.u32(damage + layouts[C].pNpcAttacker), by = objects.character(attacker), s = byName.get("oCNpc::OnDamage_Hit");
        const spares = layouts[C].bDamageDontKill !== undefined && union.u32(damage + layouts[C].bDamageDontKill) !== 0;
        ++blows;
        const outer = objects.hit(isCharacter(by) ? { victim: c, by, spares } : null), before = c.health, waits = pending;
        pending = null;
        try {
            objects.collectOf(victim);
            objects.repaint(c, true);
            if (s !== undefined && s.on) guarded(s.name, 0, () => callOf(s, victim, [damage]));
            else {
                let sum = 0;
                for (let i = 0; i < DAMAGES; ++i) { const d = union.i32(damage + layouts[C].aryDamage + i * 4); if (d > 0) { const p = objects.protectionOf(victim, i); sum += p < 0 ? 0 : Math.max(0, d - p); } }
                if (sum > 0) objects.takeHealth(victim, sum, spares, attacker);
            }
            objects.collectOf(victim);
            // the one who falls has his sound of the game. A hook may keep him silent (New Balance: a stream of fire hits many times in a second)
            const cry = byName.get(CRY);
            if (c.health < before && c.dead !== true && c.unconscious !== true) {
                if (cry !== undefined && cry.on) guarded(cry.name, 0, () => callOf(cry, victim, [damage]));
                else if (objects.cry) objects.cry(victim);
            }
        } finally {
            pending = waits;
            objects.hit(outer);
            --blows;
        }
        if (c.health < before && isCharacter(by) && c.isPlayer !== true && c.dead !== true && c.unconscious !== true) feels(by, c);
        if (toldBlows < 40) { ++toldBlows; log(`[hit] a plugin hits ${c.isPlayer === true ? "the hero" : c.name || c.instance}: health ${before} -> ${c.health}${c.dead === true ? ", dead" : ""}`); }
        return 0;
    }
    const PERC_DAMAGE = 8, FEELS_MS = 200;                    // PERC_ASSESSDAMAGE; one damage may be told twice, by oCNpc::OnDamage and by the plugin
    const feltAt = new Map();
    function feels(by, c) {
        if (!isCharacter(by) || !isCharacter(c) || c.isPlayer === true || c.dead === true || c.unconscious === true) return;
        const key = c.serial === undefined ? c.id : c.serial, now = clock();
        if (now - (feltAt.get(key) || -FEELS_MS) < FEELS_MS) return;
        if (feltAt.size > 200) feltAt.clear();
        feltAt.set(key, now);
        objects.tell("UNION_SINGLE_PERC", by, c, PERC_DAMAGE);
    }
    /// an effect of a plugin has met a character (lib/flights.js): oCNpc::OnDamage of the engine with its hooks. `kind` the bits of oEDamageType
    function hurt(victim, attacker, damage, kind, spell = 0) {
        const C = "oSDamageDescriptor", s = byName.get(WHOLE_HIT), size = (layouts[C] || {}).size;
        if (s === undefined || size === undefined || !(damage > 0)) return 0;
        const p = keep("flight damage", size), at = Math.max(0, Math.min(DAMAGES - 1, 31 - Math.clz32(kind || 1)));
        for (let i = 0; i < size; i += 4) union.u32(p + i, 0);
        const by = objects.character(attacker);
        if (isCharacter(by)) objects.repaint(by, true);
        objects.repaint(objects.character(victim), true);
        for (const f of ["pVobAttacker", "pNpcAttacker"]) set(p, C, f, attacker);
        set(p, C, "dwFieldsValid", 1 | 2 | 32 | 64 | 128 | 512); set(p, C, "enuModeDamage", kind); set(p, C, "nSpellID", spell); set(p, C, "nSpellLevel", 1);
        union.u32(p + layouts[C].aryDamage + at * 4, Math.round(damage));
        set(p, C, "fDamageTotal", floatBits(damage)); set(p, C, "fDamageMultiplier", floatBits(1));
        return guarded(s.name, 0, () => callOf(s, victim, [p]));
    }
    const STATES = "oCNpc_States::DoAIState", FIGHTS = "oCNpc::Fighting";
    function fromPlaceOf(s, self, args, original) {
        if (!s.on || running.has(s) || running.size >= DEEPEST || (needsCharacter(s) && !isCharacter(self))) return undefined;
        // while a world is being loaded there is no hero yet, and this hook asks him (it would be turned off after its faults)
        if (s.withHero && objects.hasHero && !objects.hasHero()) return undefined;
        if (s.name === STATES) {
            if (far(self)) return undefined;
            const known = life.rhythm(self, args, depth === 0 && spent >= BUDGET);
            if (known !== null) return known;
        }
        if (s.name === FIGHTS) {
            const time = clock();
            if (far(self) || life.rests(self, time) || spent >= BUDGET && depth === 0) { ++skipped; return undefined; }
            const before = trace.list, asked = trace.list = [];
            let r;
            try { r = timed(s, () => askPlace(s, self, args, original)); } finally { trace.list = before; }
            life.fought(self, time, asked.filter(([at]) => at !== s.address).length);
            return r;
        }
        if (canWait(s) && far(self)) { ++skipped; return undefined; }
        // the same for a small place that the scripts call for the whole world at once (60 overlays after the loading took more than a
        // second: every character that the plugins see for the first time has to be made by them)
        if (s.near && isCharacter(self) && self.isPlayer !== true && (far(self) || spent >= BUDGET)) { ++skipped; return undefined; }
        let again = null;
        if (s.again === true && isCharacter(self) && self.isPlayer !== true) {
            again = `${s.address} ${self.serial === undefined ? self.id : self.serial} ${args[0]} ${args[1]} ${args[8]} ${args[2]}`;
            const last = tried.get(again);
            if (last !== undefined && clock() - last.at < AGAIN_MS) { ++skipped; return s.result === "void" ? undefined : last.r; }
        }
        let question = null;
        if (s.question) {
            // of an arrow and a spell also the name and the target: the same two may meet with another one
            const who = c => isCharacter(c) ? (c.serial === undefined ? c.id : c.serial) : typeof c === "string" ? c : "-";
            const asks = s.this === "arrow" || s.this === "effect" ? args : s.args.map(a => args[Number(a.split(":")[1])]);
            question = `${s.address} ${who(self)} ${asks.map(who).join(" ")}`;
            const known = answered.get(question);
            if (known !== undefined && clock() - known.at <= (s.every || (s.args.length === 0 ? OWN_MS : QUESTION_MS))) return known.r;
            if (s.asked >= QUESTIONS) return undefined;
            s.asked = (s.asked || 0) + 1;
        }
        // a message of the AI that goes on in every frame: when the hooks have let the game do it, the next frames of the same
        // character go to them only every OFTEN_MS (they act at its start), the game does the rest itself
        if (s.blow && isCharacter(self) && self.isPlayer === true) return heroBlow(s, self, args, original);
        let often = null, letGame = false;
        if (s.often && isCharacter(self)) {
            often = `${s.address} ${self.serial === undefined ? self.id : self.serial}`;
            const at = lastOften.get(often);
            if (at !== undefined && clock() - at < OFTEN_MS) { ++skipped; return undefined; }
            const game = original;
            original = (...a) => { letGame = true; return game(...a); };
        }
        const r = timed(s, () => askPlace(s, self, args, original));
        if (again !== null) { if (tried.size > 512) tried.clear(); tried.set(again, { r, at: clock() }); }
        if (question !== null && r !== undefined) answered.set(question, { r, at: clock() });
        if (often !== null) { if (letGame) lastOften.set(often, clock()); else lastOften.delete(often); }
        return r;
    }

    // --- a blow of the hero, or his parade. The game asks the place for every press of the button. The original engine works through one message for a
    // whole series and its hooks see each blow in it (New Balance takes the stamina there): here they get a new message for each blow
    // that the game has begun. A hook that begins nothing has refused the blow (no stamina), the game leaves it then
    let newBlow = false, tired = false;
    const REFUSED = { blow: "refused" };
    /// the attack that runs in the model now: its name and how far it is. A blow of the series moves it inside of the animation
    const attackOf = c => { const a = c.animation ? (c.animation() || []).find(([name]) => /ATTACK|PARADE/i.test(name)) : undefined; return a === undefined ? null : `${a[0]} ${a[1]}`; };
    function heroBlow(s, self, args, original) {
        const ask = game => {
            newBlow = true;
            try { const r = askPlace(s, self, args, game); tired = r === REFUSED; return r; } finally { newBlow = false; }
        };
        const before = attackOf(self);
        if (before === null) { const r = ask(original); return tired ? 0 : r; }
        if (tired) { ask(() => 1); return tired ? 0 : original(args); }
        const r = original(args);
        if (attackOf(self) !== before) ask(() => 1);
        return r;
    }

    function askPlace(s, self, args, original) {
        return guarded(s.name, undefined, () => {
            const painted = [], characters = [];
            // the hero whole, with his AIVAR: the hooks of the items read the values of a mod there (New Balance: AIVAR 92, the stamina,
            // a condition of its armors)
            const paint = c => { const p = objects.paint(c, s.deep === true || c.isPlayer === true); painted.push(p); characters.push(c); return p; };
            const ptrOf = c => isCharacter(c) ? paint(c) : 0;
            const backs = [];
            const selfPtr = isCharacter(self) ? paint(self) : 0;
            // who is around a character that looks for its next enemy
            if (s.result === "npc") painted.push(...objects.listAround(selfPtr, SENSES, true, LOOKS_AT));
            const made = thisOf(s, self, selfPtr, args, ptrOf, backs), thisPtr = s.life === true ? life.self(s.name, self, made, args) : made;
            if (thisPtr === 0) return undefined;
            // the hook reads the function in the item itself. The scripts do not tell it with the other fields: without it no letter opened, no potion worked
            if (s.name === USES) objects.usesFunction(thisPtr, args[1], original(args));
            const kinds = s.args.map(a => a.split(":"));
            const values = [...s.args.map(a => argument(a, s.address, self, selfPtr, args, ptrOf, backs)), ...(s.life === true ? life.values(s.name) : [])];
            const all = [thisPtr, ...values];
            // the original of the place: the same objects, the numbers may be others
            const free = kind => kind === "int" || kind === "float";
            const matches = a => a[0] >>> 0 === thisPtr && kinds.every(([kind], i) => free(kind) || all[i + 1] === (a[i + 1] >>> 0));
            const run = a => {
                // what the hooks have done before goes to the game, and what the game has done comes back for the rest of them
                for (const p of painted) objects.collectOf(p);
                const given = Array.from(args);
                kinds.forEach(([kind, n], i) => {
                    if (kind === "int") given[Number(n)] = a[i + 1] | 0;
                    if (kind === "float") { const b = new DataView(new ArrayBuffer(4)); b.setUint32(0, a[i + 1] >>> 0, true); given[Number(n)] = b.getFloat32(0, true); }
                });
                for (const back of backs) back(given);
                running.add(s);
                try {
                    let r = original(given) | 0;
                    if (r === 0 && s.name === "oCNpc::CanUse") r = onlyOwnConditions(self, given[0]) ? 1 : 0;
                    if (backs.after) backs.after(r);
                    if (s.gives !== undefined) return ptrOf(args[s.gives]);
                    if (s.result === "npc") return ptrOf(objects.byNumber(r));
                    return r;
                } finally {
                    running.delete(s);
                    // what the game has put on for the hero (EquipArmor), for a script that takes it off later in this frame
                    if (isCharacter(self) && self.isPlayer === true) armor.seen(self);
                    for (const c of characters) if (isCharacter(c)) (objects.repaint || objects.paint)(c, c.isPlayer === true);
                }
            };
            // the menu of the original engine opens with the key Escape in CGameManager::HandleEvent, and there the plugins find out
            // whether the game may be saved. The menu of OpenGothic opens in its own way (a button on the screen)
            if (s.name === "CGameManager::Write_Savegame") withKey(ESCAPE, () => key(ESCAPE));
            const call = { address: s.address, values: all, matches, ran: false, result: 0, run, parts: s.parts === undefined ? undefined : new Set(s.parts) };
            // the armor of the hero before a hook of him: a script that takes the armor off in this frame (Mdl_SetVisualBody with
            // NO_ARMOR) gets back the one he had then, not the one of the start of the frame
            if (isCharacter(self) && self.isPlayer === true) armor.seen(self);
            const outerHit = hit;
            if (s.name === WHOLE_HIT) hit = { victim: thisPtr, attacker: values[0] === 0 ? 0 : union.u32(at(values[0], "oSDamageDescriptor", "pNpcAttacker")), ptr: values[0] };
            const before = pending, began = objects.begun ? objects.begun() : 0;
            pending = call;
            // the hero: what the hook does with the game's work is told in the log, with the functions of the engine that it calls
            // the player talks to a character: the hook of oCNpc::CanBeTalkedTo has that character, it is told when it says no
            const talk = s.name === "oCNpc::CanBeTalkedTo" && isCharacter(self);
            const tell = ((s.parts !== undefined || s.must === true || s.name === "oCNpc::CanUse" || s.this === "mob") && isCharacter(self) && self.isPlayer === true || talk) && (s.told || 0) < (s.this === "mob" ? 40 : 12);
            const traceBefore = trace.list, posted = [];
            if (tell) trace.list = [];
            const stood = s.name === "oCNpc::BeamTo" ? [self.x, self.y, self.z] : null;
            const toggles = s.name === "oCNpc::Equip" && objects.isActive !== undefined, wasActive = toggles && objects.isActive(values[0]);
            let r;
            try {
                const own = () => { if (!call.ran) { call.ran = true; call.result = run(all) >>> 0; } return call.result; };
                // in a hook of a mob or of a hit the game takes the character off the mob and stops its animations itself
                const atWork = (s.this === "mob" || s.name === "oCNpc::Interrupt") && objects.atWork ? objects.atWork : fn => fn();
                r = atWork(() => s.life === true ? life.around(s.name, self, selfPtr, args, own, () => callOf(s, thisPtr, values), thisPtr) : s.moves === true ? objects.posting(selfPtr, posted, () => callOf(s, thisPtr, values)) : s.hands === true && objects.holding ? objects.holding(thisPtr, () => callOf(s, thisPtr, values), () => call.ran) : s.this === "anictrl" ? objects.animated([selfPtr, ...values.filter((v, i) => kinds[i][0] === "npc")], () => callOf(s, thisPtr, values)) : s.often === true && objects.inMessage ? objects.inMessage(() => callOf(s, thisPtr, values)) : callOf(s, thisPtr, values));
            } finally {
                hit = outerHit;
                pending = before;
                if (tell) {
                    const asked = trace.list.filter(([at]) => at !== s.address).map(([at, v]) => `${engineName(at)}=${v | 0}`);
                    trace.list = traceBefore;
                    // a mob: its scheme, the name and the function of its states (LAB, the table of alchemy: POTIONALCHEMY)
                    const thing = s.this === "mob" ? { instance: `${args[1]} ${args[0] || args[8]}${args[4] ? ` ${args[4]}` : ""}, state ${args[2]}` }
                        : args.find(a => a !== null && typeof a === "object" && typeof a.instance === "string");
                    // a question: only a no of the hooks, it takes the item off
                    const question = s.name === "oCNpc::CanUse" || talk;
                    if (!question || (r | 0) === 0) {
                        s.told = (s.told || 0) + 1;
                        const what = question ? `says no${call.ran ? ` (the game: ${call.result | 0})` : ""}` : call.ran ? "the game did it" : "the game did not do it";
                        log(`the hook of ${s.name} for ${talk ? `${self.name || self.instance || "a character"} (the hero talks to it)` : "the hero"}${thing ? ` (${thing.instance})` : ""}: ${what}${s.this === "mob" ? `, it gives ${r | 0}` : ""}${asked.length ? `; it called ${asked.slice(0, 16).join(", ")}` : ""}`);
                    }
                }
            }
            // a plugin may keep the game from saving (New Balance saves only at the places of its scripts, unless "save anywhere"
            // is on): its hook does not call the game then, and the player is told, the game was silent before
            // The player who has asked for a savegame gets it all the same (the game has its own conditions: no dialog, no cutscene),
            // with [Union] bPluginMayStopSaving=1 the plugin has the last word, as on a PC
            const refused = SAVES.has(s.name) && !call.ran, strict = refused && strictSaves();
            if (refused) {
                log(`the hook of ${s.name} did not let the game save: ${strict ? "the game is not saved" : "it is saved all the same"}`);
                if (strict) say("A plugin does not allow saving here");
            }
            // A hook that has done oCNpc::Equip itself: it has put the rune into the spell book of the engine (a ring, an amulet or a belt: its
            // effects) and has marked the item. There is no such book here, the mark tells what the game has to do
            if (toggles && !call.ran && objects.isActive(values[0]) !== wasActive) {
                if (tell) log(`${args[0].instance}: the plugin has ${wasActive ? "taken it off" : "put it on"} itself, the game does it too`);
                call.ran = true; call.result = run(all) >>> 0;
            }
            // The original comes to oCNpc::Equip only with things that are worn, the others are used (oCNpc::UseItem). The game comes here with
            // all of them: a hook that knows nothing of such a thing does not keep the player from using it (a claw, a tusk with a function of its own)
            if (toggles && !call.ran && isUsed(args[0])) { call.ran = true; call.result = run(all) >>> 0; }
            for (const p of painted) objects.collectOf(p);
            // a hook that goes its own way in the world of the old engine and has not moved the character: the game does it
            if (stood !== null && !call.ran && Math.hypot(self.x - stood[0], self.y - stood[1], self.z - stood[2]) < 50) {
                log(`the hook of ${s.name} did not take ${self.name || self.instance} to ${args[0]}: the game does it`);
                call.ran = true; call.result = run(all) >>> 0;
            }
            ++s.used;
            if (s.life === true) return life.gives(s.name, call.ran, call.result | 0, args, r | 0, self, thisPtr);
            if ((s.must || refused && !strict) && !call.ran) { call.ran = true; call.result = run(all) >>> 0; }
            // a message of the AI that the hook has done itself: its own animations of the model of the old engine are not here, the
            // game plays its own, and its result tells whether the message is over
            if (newBlow && !call.ran && objects.begun && objects.begun() === began) return REFUSED;
            if ((s.often || s.hands) && !call.ran) { call.ran = true; call.result = run(all) >>> 0; return call.result | 0; }
            if (s.moves === true) {
                const steps = call.ran ? call.result | 0 : stepsOf(self, posted);    // the game may have steps too (lib/fightmoves.js)
                if (lastMoves.size > 500) lastMoves.clear();
                lastMoves.set(whoIs(self), { move: args[1] | 0, steps, at: Date.now() });
                return steps;
            }
            if (s.gives !== undefined) return 1;
            if (s.meets === true) {
                const meets = shots.meets(thisPtr);         // without a class it is the original: a blast hits around itself
                return reachOf(meets === undefined ? isSpread(args[0]) : meets === 1);
            }
            if (s.result === "npc") return objects.numberOf(objects.character(r >>> 0));
            if (s.result === "void") return call.ran ? call.result | 0 : 0;
            return s.result === "bool" ? (r !== 0 ? 1 : 0) : r | 0;
        });
    }

    /// key:down: the hooks of CGameManager::HandleEvent and oCGame::HandleEvent get the key of DirectInput (DIK_*), in a world only.
    /// The first one that gives 1 has used it (the original of both gives 0: the game does the keys itself)
    function key(dik) {
        if (dik === 0) return false;
        const game = objects.gamePtr();
        // The scripts are bound to the plugins with the world and its hero. A key in the main menu before that ran into nothing (New Balance
        // writes a variable of the scripts), and the hook was off for the whole game
        if (game === 0 || objects.hasHero && !objects.hasHero()) return false;
        for (const [name, self] of [["CGameManager::HandleEvent", () => objects.engineObject ? objects.engineObject("gameManager") : 0], ["oCGame::HandleEvent", () => game]]) {
            const s = byName.get(name);
            if (s === undefined || !s.on) continue;
            const used = guarded(s.name, 0, () => {
                const p = self();
                if (p === 0) return 0;
                ++s.used;
                return union.call(s.address, p, dik) | 0;
            });
            if (used !== 0) return true;
        }
        return false;
    }

    /// menu:open: the menu of the game with this name is the active one (zCMenu::GetActive), and the hooks of zCMenu::HandleEvent get a key that
    /// is none: they look at the name. In the main menu too, no world is needed
    let menuPtr = 0, activeMenu = false;
    function menu(name) {
        const s = byName.get("zCMenu::HandleEvent"), layout = layouts.zCMenu;
        if (s === undefined || !s.on || layout === undefined || layout.name === undefined) return false;
        guarded(s.name, null, () => {
            if (menuPtr === 0) { menuPtr = union.alloc(layout.size); union.u32(menuPtr, layout.vtable); makeText(menuPtr + layout.name, ""); }
            setText(menuPtr + layout.name, String(name).toUpperCase());
            activeMenu = true;
            try { union.call(s.address, menuPtr, 0); ++s.used; } finally { activeMenu = false; }
        });
        return true;
    }

    /// In every frame of the plugins, after they have run: the hooks of oCNpc::ProcessNpc for the hero and the characters around him. The
    /// original does it for each of them in every frame; here one of them has its turn after HERO_MS or OTHER_MS (FIGHT_MS for the
    /// ones that attack the hero: the special attacks of a boss follow its animation), and no more begin when TICK_MS of the frame are over (the hero is always the first). `every` ms for the hero, 0: not at all
    const HERO_MS = 100, OTHER_MS = 300, FIGHT_MS = 50, TICK_MS = 4, OWED_MOST = 40, FAULTS = 3, TURN_MOST = 1000;
    const turnAt = new Map();                                // a character -> its last turn
    let faults = 0, tickOwed = 0, hadTurns = false;
    function turns(every = HERO_MS) {
        const s = byName.get("oCNpc::ProcessNpc");
        if (s === undefined || !s.on || every <= 0 || !objects.inFrame || objects.hasHero && !objects.hasHero()) {
            if (hadTurns && s !== undefined && !s.on && objects.normalSpeeds) { hadTurns = false; objects.normalSpeeds(); }
            return;
        }
        hadTurns = true;
        const begin = clock();
        // a turn that has taken long is paid back in the next frames, but the others do not wait for seconds
        if (tickOwed > 0) { tickOwed -= TICK_MS; return; }
        for (const ptr of objects.inFrame()) {
            const c = objects.character(ptr);
            if (!isCharacter(c) || c.dead === true || c.health <= 0) continue;
            const key = c.serial === undefined ? c.id : c.serial, last = turnAt.get(key), hero = c.isPlayer === true;
            const pause = hero ? every : objects.fights && objects.fights(ptr) ? FIGHT_MS : Math.max(OTHER_MS, every);
            if (last !== undefined && begin - last < pause) continue;
            if (clock() - begin >= TICK_MS) break;
            turnAt.set(key, begin);
            const at = clock();
            guarded(s.name, undefined, () => {
                try {
                    // it counts the time of its poisons, effects and pauses with the length of a frame: that is the time since its last turn here
                    const turn = () => union.call(s.address, ptr);
                    if (last !== undefined && objects.frameOf) objects.frameOf(Math.min(TURN_MOST, begin - last), turn); else turn();
                    if (objects.speedOf) objects.speedOf(ptr);
                } catch (e) {
                    // one character may be in a state that is not here; the same again and again is a function that does not work
                    if (++faults >= FAULTS || /too long/i.test(e.message)) throw e;
                    log(`the hook of ${s.name} for ${c.name || c.instance || "a character"} has stopped: ${e.message}`);
                }
            });
            ++s.used;
            s.calls = (s.calls || 0) + 1;
            s.ms = (s.ms || 0) + clock() - at;
        }
        tickOwed = Math.min(OWED_MOST, Math.max(0, clock() - begin - TICK_MS));
        if (turnAt.size > 300) for (const [k, t] of turnAt) if (begin - t > 5000) turnAt.delete(k);
    }

    /// New Balance puts in only pictures with a number (LOADING_OLDWORLD_01), and its LOADING.TGA is empty: a savegame of a world that has one
    /// picture (LOADING_ORCCITY) was loaded with a black screen. The game takes this one when it has it, else LOADING.TGA stays
    function ownPicture(e) {
        const world = String(e.world || "").replace(/\.ZEN$/i, "").toUpperCase();
        return world === "" || String(e.picture || "").toUpperCase() !== "LOADING.TGA" ? e.picture : `LOADING_${world}.TGA`;
    }

    /// game:loading {world, gameStart, picture}: the hooks of oCGame::OpenLoadscreen may put another picture into the window
    function loading(e) {
        const s = byName.get("oCGame::OpenLoadscreen");
        if (s === undefined || !s.on || fields.oCGame_load_screen === undefined) return;
        guarded(s.name, null, () => {
            const game = objects.gamePtr();
            if (game === 0) return;
            // the world is given as a value: the function lets its copy go itself
            const text = union.alloc(32);
            makeText(text, String(e.world || ""));
            picture = String(e.picture || "");
            union.u32(game + fields.oCGame_load_screen, 0);
            try {
                // gameStart is 0: the original gives 1 only at the start of the program, before the menu, and a hook may do nothing
                // then (UNION_ABI of New Balance). The loadings of OpenGothic are all in the game: a new game, a savegame, another world
                union.call(s.address, game, 0, ...union.ints(text, 5));
            } finally {
                union.free(text);
                picture = "";
            }
            ++s.used;
            const view = union.u32(game + fields.oCGame_load_screen);
            const back = view === 0 ? "" : views.backOf(view);
            if (back !== "" && back !== String(e.picture || "").toUpperCase()) {
                log(`the picture of the loading of ${e.world} from the hooks of oCGame::OpenLoadscreen: ${back}`);
                e.picture = back;
            }
        });
        e.picture = ownPicture(e);
    }

    /// a change of the code of a plugin at a place that the game asks
    const isServed = ([address, size]) => sites.some(s => s.on && address < s.address + 5 && address + size > s.address) || Object.keys(calls).some(name => address < calls[name] + 5 && address + size > calls[name] && (reaching && name.startsWith(FIGHT_RANGE) || sites.some(s => s.on && s.name === name)));

    /// the process of the plugins has stopped: the game does not ask any more
    function stop() {
        if (reaching) wrap(REACH, null);
        reaching = false;
        for (const s of sites) {
            if (s.on && s.external !== undefined) watch(s.external, null);
            if (s.on && s.place !== undefined) wrap(s.place, null);
            if (s.on && s.first !== undefined) first(s.first, null);
            if (s.on && s.made !== undefined) made[s.made].hooked?.(false);
            s.on = false;
        }
    }

    /// a new frame: the questions are asked again
    function nextFrame() {
        const now = clock();
        ownHit = null;
        if (objects.settleAll) objects.settleAll();
        if (now - cleared >= OWN_MS) { answered.clear(); lastOften.clear(); cleared = now; }
        for (const s of sites) s.asked = 0;
        spent = 0;
        armor.nextFrame();
        if (windowAt === 0) windowAt = now;
        if (now - windowAt < 5000) return;
        const busy = sites.filter(s => s.ms > 0).sort((a, b) => b.ms - a.ms);
        const total = busy.reduce((n, s) => n + s.ms, 0);
        if (total >= 250 || skipped > 0)
            log(`the hooks of the plugins took ${total} ms in ${now - windowAt} ms: ${busy.slice(0, 6).map(s => `${s.name} ${s.calls} times ${s.ms} ms`).join(", ")}` +
                (skipped > 0 ? `; the game did ${skipped} of them itself (more than ${BUDGET} ms in a frame)` : ""));
        for (const s of sites) { s.ms = 0; s.calls = 0; }
        skipped = 0;
        windowAt = now;
    }

    return {
        define, blow, hurt, damaged, feels, moveOf: c => lastMoves.get(whoIs(c)), askedHit, isOn: name => byName.get(name) !== undefined && byName.get(name).on === true, refresh, stop, isServed, loading, key, menu, activeMenu: () => activeMenu ? menuPtr : 0, nextFrame, turns,
        /// the armor that the hero wears, for Mdl_SetVisualBody (lib/armor.js)
        armor,
        /// {name, on, used} of every place
        list: () => sites.map(({ name, on, used, external, event }) => ({ name, on, used, by: external || event })),
        nameOf: address => { const s = sites.find(x => x.address === address); return s === undefined ? null : s.name; }
    };
}

exports.createHooks = createHooks;
exports.CALLS = CALLS;
