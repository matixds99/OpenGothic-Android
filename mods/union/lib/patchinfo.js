// What the known .patch files of the modifications mean in OpenGothic. A patch changes the code of the old engine (Gothic2.exe); in
// OpenGothic the engine is another one, so the patch is one of
//   engine   a fix of the old engine (its renderer, its memory, its files): not needed
//   same     OpenGothic does so already
//   own      OpenGothic has its own way of the same thing (not compared in every detail)
//   unused   the modification never gets to the case of the patch
//   mod      a rule of the game: the mod makes it (lib/patchrules.js), `rule` names it
//   missing  not in OpenGothic
// The names are the ones of the patches (#patch [Name]); what they do was read from their code with the names of the functions of
// gothic-api. Patches that are not here are written into the memory of the plugins, as before.
"use strict";

const engine = note => ({ kind: "engine", note });

const KNOWN = {
    // AB_Patch.patch of New Balance (most of it from Returning 2.0)
    "RETURNING2_DISABLE HP/MP REGEN": { kind: "same", note: "oCNpc::Regenerate is off: OpenGothic regenerates only by ATR_REGENERATEHP and ATR_REGENERATEMANA of the scripts, New Balance sets neither" },
    "RETURNING2_1": { kind: "own", note: "the shields and oCNpc::UnequipItem of Returning 2.0: OpenGothic has its own shields (ZS_LEFTARM, ZS_SHIELD)" },
    "RETURNING2_2": { kind: "own", note: "the shield in oCNpc::SetWeaponMode2" },
    "RETURNING2_3": { kind: "own", note: "the shield in oCNpc::SetWeaponMode2" },
    "RETURNING2_4": { kind: "own", note: "the shield in oCNpc::EquipWeapon" },
    "RETURNING2_5": { kind: "own", note: "the shield in oCNpc::EquipWeapon" },
    "RETURNING2_6": { kind: "own", note: "the shield in oCNpc::EquipWeapon" },
    "RETURNING2_7": { kind: "own", note: "oCNpc::EquipArmor checks what the character can still use" },
    "RETURNING2_8": { kind: "own", note: "the names of the slots of the shields" },
    "RETURNING2_9": { kind: "own", note: "the shield in oCNpc::EquipWeapon" },
    "RETURNING2_10_STR_CROSSBOW": { kind: "mod", rule: "crossbowStrength", note: "a crossbow hits by the strength, not by the dexterity" },
    "RETURNING2_11_STR_CROSSBOW": { kind: "mod", rule: "crossbowStrength", note: "a crossbow hits by the strength, not by the dexterity" },
    "MOUNT1": { kind: "unused", note: "riding of Returning 2.0 (ATR_REGENERATEMANA = 12345): nothing in New Balance sets it" },
    "MOUNT2": { kind: "unused", note: "riding of Returning 2.0 (ATR_REGENERATEMANA = 12345): nothing in New Balance sets it" },
    "FIRST1": { kind: "missing", note: "a rule of the protections in oCNpc::OnDamage_Hit, by the true guild of the victim" },
    "FIRST2": { kind: "missing", note: "a rule of the protections in oCNpc::OnDamage_Hit, by the true guild of the victim" },
    "FIRST3": { kind: "missing", note: "a rule of the protections in oCNpc::OnDamage_Hit, by the true guild of the victim" },
    "PC_HERO_NO_EQUIP_BEST_WEAPON": { kind: "same", note: "OpenGothic never gives the hero the best weapon by itself" },
    "PC_HERO_NO_EQUIP_BEST_WEAPON1": { kind: "same", note: "OpenGothic never gives the hero the best weapon by itself" },
    "DAM_DEX_OWNERGUILD": { kind: "mod", rule: "dexterityWeapons", note: "a weapon with ownerGuild = 123 (the rapiers, the daggers of the thieves) hits by the dexterity" },
    "DAM_DEX_OWNERGUILD_123": { kind: "mod", rule: "dexterityWeapons", note: "a weapon with ownerGuild = 123 (the rapiers, the daggers of the thieves) hits by the dexterity" },
    "OCGAME_RENDER_PRECACHING_TIME": engine("the time for the textures of the old renderer"),
    "ZFILE_VDFS_OPEN_UNSIGNED": engine("the files of the volumes of the old engine"),
    "SAFENPCCLEANUP": engine("a crash of the old engine when a character goes"),
    "ZLARGEPARTICLESLIMIT": engine("the number of the particles of the old renderer"),

    // the other patches of New Balance (System/*.patch of AB_Scripts.vdf) and of _New_Balance_PL.patch
    "COM_SKYFIX": engine("the sky of the old renderer"),
    "DISABLE_TEXTURES_CHECK": engine("a check of the textures of the old engine"),
    "FIX NPC STACK LEAKING": engine("the stack of the old machine of the scripts, OpenGothic has its own"),
    "EXPANDED_SAVE_SLOTS": { kind: "missing", note: "100 savegames: OpenGothic has the slots of the menu of the scripts" },
    "FIX ZCVOB::ENDMOVEMENT UNLINK FUCKUP": engine("the links of the objects in the old engine"),
    "ZCEVENTMANAGER_DOFRAMEACTIVITY_FIX": engine("the messages of the objects of the old engine"),
    "ZCUTBINSAFEHASH": engine("the reading of the savegames of the old engine"),
    "ZDOCUMENTLEAKFIX": engine("a leak of the memory of the old engine"),
    "ZDONTDELETEMONSTERS": { kind: "own", note: "the monsters stay at a change of the world: OpenGothic keeps every world with its characters" },
    "ZEMITPARTICLESINSTANTLY": engine("the particles of the old renderer"),
    "ZFALLONVOBFIX": engine("falling on objects in the old engine"),
    "ZSAVEMENUITEMLEAKFIX": engine("a leak of the memory of the menu of the old engine"),
    "ZUSEROOTPOSLOCALSET": engine("the animations of the old engine"),
    "ZVIEWOPENPOSFIX": engine("the windows of the old engine"),
    "DISABLE CAMERA MOTIONFACTOR": engine("the camera of the old engine"),
    "DISABLE SIGHTVALUE F1-F4 CHANGE": engine("the keys F1-F4 of the old engine change the distance of the view"),
    "FIX ANIMATED TEXTURE SYSTEM": engine("the animated textures of the old renderer"),
    "FIX INTERACTION DUPLICATES": engine("the objects in the hands in the old engine (SystemPack)"),
};

/// the .patch files of the modifications in System/ of a volume: the program of 0.9.8 does not list them, the mod looks for them
const KNOWN_FILES = ["AB_PATCH.PATCH", "COM_SKYFIX.PATCH", "DISABLEMESHLIBTEXTURESCHECK.PATCH", "FIXNPCSTACKLEAKING.PATCH", "SAVESLOT_EXPANSION.PATCH",
    "VOB_DISPLACEBUGFIX.PATCH", "ZCEVENTMANAGER_DOFRAMEACTIVITY_FIX.PATCH", "ZCUTBINSAFEHASH.PATCH", "ZDOCUMENTLEAKFIX.PATCH", "ZDONTDELETEMONSTERS.PATCH",
    "ZEMITPARTICLESINSTANTLY.PATCH", "ZFALLONVOBFIX.PATCH", "ZSAVEMENUITEMLEAKFIX.PATCH", "ZUSEROOTPOSLOCALSET.PATCH", "ZVIEWOPENPOSFIX.PATCH"];

/// {kind, note, rule} of a patch by its name, null: not known (the #engine block of the patch has said for which game it is)
function knownPatch(name) {
    return KNOWN[String(name).trim().toUpperCase()] || null;
}

exports.knownPatch = knownPatch;
exports.KNOWN_FILES = KNOWN_FILES;
