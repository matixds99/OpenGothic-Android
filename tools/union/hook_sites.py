#!/usr/bin/env python3
"""mods/union/lib/sites.js: the functions of the engine where the game asks the hooks of the plugins (lib/hooks.js), for both games.

    python3 -I tools/union/hook_sites.py <gothic-api> <out: sites.js>

functions  name: [address, the places of 4 bytes on the stack, the arguments]
fields     the places of the fields that the answers of the original write, and the sizes of the classes (Class_size)
files      the files of the engine (lib/files.js): the functions that make them, and the tables of the virtual functions of
           zFILE_VDFS and zFILE_FILE in the order of the program: [name(arguments), address, places on the stack, what it gives]
Only numbers are taken from the headers of gothic-api (Names.txt and the offsets in the comments of the classes), no code."""
import os, re, sys

GAMES = {"G2": "Gothic_II_Addon", "G1": "Gothic_I_Classic"}
# name (two functions of one name: "name#more"): a part of the signature that tells which of the functions with the name it is ("" when there is one)
SITES = {
    "oCGame::OpenLoadscreen": "",
    "oCNpc::GetAttitude": "", "oCNpc::GetPermAttitude": "", "oCNpc::IsDead": "", "oCNpc::CanSee": "", "oCNpc::GetTalentSkill": "",
    "oCNpc::GetTrueGuild": "", "oCNpc::EquipItem": "", "oCNpc::CanUse": "", "oCNpc::AssessEnemy_S": "",
    "oCNpc::AssessPlayer_S": "", "oCNpc::AssessBody_S": "", "oCNpc::IsInFightFocus": "",
    "oCAIArrow::SetupAIVob": "", "oCAIArrow::CanThisCollideWith": "", "oCAIArrow::ReportCollisionToAI": "", "oCVisualFX::CanThisCollideWith": "",
    "oCNpc::GetNextEnemy": "",
    "oCNpc::FindNextFightAction": "", "oCNpc::FightAttackMelee": "",
    "oCAniCtrl_Human::HitCombo": "", "oCAniCtrl_Human::CanParade": "", "oCAniCtrl_Human::StartParadeEffects": "",
    "oCNpc::Equip": "", "oCNpc::EquipArmor": "", "oCNpc::EquipWeapon": "", "oCNpc::EquipFarWeapon": "", "oCNpc::UnequipItem": "",
    "oCNpc::AddItemEffects": "", "oCNpc::RemoveItemEffects": "", "oCNpc::ChangeAttribute": "",
    "oCNpc::IsHostile": "", "oCNpc::CanSense": "", "oCNpc::FreeLineOfSight": "(class zCVob *)", "oCNpc::IsMonster": "",
    "oCNpc::CanDrawWeapon": "", "oCNpc::DoDie": "", "oCNpc::DoTakeVob": "", "oCNpc::DoShootArrow": "",
    "oCNpc::EV_DrawWeapon": "", "oCNpc::EV_RemoveWeapon": "", "oCNpc::EV_AttackForward": "", "oCNpc::EV_AttackLeft": "",
    "oCNpc::EV_AttackRight": "", "oCNpc::EV_AttackRun": "", "oCNpc::EV_Parade": "", "oCNpc::EV_ShootAt": "", "oCNpc::EV_CastSpell": "",
    "oCNpc::EV_PlayAni": "", "oCNpc::EV_StandUp": "", "oCNpc::EV_GotoVob": "", "oCNpc::EV_UseItemToState": "",
    "oCNpc::OnDamage": "(struct oCNpc::oSDamageDescriptor &)", "oCNpc::OnDamage_Script": "", "oCNpc::OnDamage_Hit": "", "oCNpc::OnDamage_Anim": "", "oCNpc::OnDamage_Events": "", "oCNpc::OnDamage_Sound": "",
    "oCNpc::DropUnconscious": "", "oCNpc::CreateFallDamage": "", "oCSpell::Invest": "", "oCSpell::Cast": "", "oCSpell::EndTimedEffect": "",
    "oCAniCtrl_Human::TurnDegrees": "", "oCNpc::EV_RobustTrace": "", "oCNpc::RbtGotoFollowPosition": "", "oCNpc::PutInInv": "(class oCItem *)",
    "oCGame::LoadGame": "", "oCGame::LoadSavegame": "", "CGameManager::Write_Savegame": "", "oCSavegameManager::SetAndWriteSavegame": "",
    "oCGame::CallScriptInit": "", "oCTriggerChangeLevel::TriggerTarget": "", "oCInformationManager::CollectChoices": "",
    "zCViewDialogChoice::AddChoice": "", "oCInformationManager::OnChoice": "(class oCInfoChoice *)", "oCInformationManager::OnTradeBegin": "",
    "oCDocumentManager::Show": "", "oCSpawnManager::SummonNpc": "",
    "oCNpc::DoDropVob": "", "oCNpc::RemoveOverlay": "", "oCNpc::IsHuman": "", "oCNpc::BeamTo": "", "oCNpc::EquipBestWeapon": "",
    "oCNpc::CanBeTalkedTo": "", "oCNpc::OpenDeadNpc": "", "oCNpc::ProcessNpc": "", "oCGame::Pause": "", "oCGame::Unpause": "", "oCGame::CloseLoadscreen": "",
    "oCMobInter::CanInteractWith": "", "oCMobInter::StartInteraction": "", "oCMobInter::StopInteraction": "",
    "oCMobInter::CallOnStateFunc": "", "oCMobInter::CanChangeState": "", "oCMobInter::HasUseWithItem": "",
    "oCMobLockable::PickLock": "", "oCMobContainer::Open": "",
    "oCNpc::EV_InsertInteractItem": "", "oCNpc::EV_ExchangeInteractItem": "", "oCNpc::EV_DestroyInteractItem": "",
    "oCNpc::EV_EquipItem": "", "oCMobInter::InterruptInteraction": "", "oCSpawnManager::DeleteNpc": "",
    "CGameManager::HandleEvent": "", "oCGame::HandleEvent": "", "oCGame::CallScriptStartup": "", "zCMenu::HandleEvent": "",
    # 0.9.71: the life of the characters (lib/life.js), and the functions that these hooks ask on their way
    "oCNpc_States::DoAIState": "", "oCNpc::Interrupt": "", "oCAIHuman::GetEnemyThreat": "", "oCSpawnManager::CheckInsertNpc": "", "oCSpawnManager::UseDeadNpcRoutinePos": "",
    "oCSpawnManager::CanDeadNpcBeRemoved": "", "oCNpc::IsScriptStateAIEnabled": "", "oCNpc::RbtReset": "", "oCNpc::IsConditionValid": "",
    "zCEventManager::IsEmpty": "", "zCVob::GetSectorNameVobIsIn": "",
    # 0.9.72: what the hooks of a spell call (lib/spells.js)
    "oCSpell::CallScriptInvestedMana": "", "oCSpell::SetReleaseStatus": "", "oCSpell::DoLogicInvestEffect": "", "oCSpell::StopTargetEffects": "",
    "oCSpell::CastSpecificSpell": "",
    # what a plugin calls for a thing of its own in the world (lib/things.js), and where a fighter begins it (lib/life.js)
    "oCNpc::Fighting": "", "zCModel::DoAniEvents": "", "zCVisual::LoadVisual": "", "zCParticleFX::Load": "", "zCWorld::AddVob": "",
    "zCVob::RemoveVobFromWorld": "", "zCVob::RotateWorld": "", "zCVob::SetVisual": "(class zCVisual *)", "zCVob::SetVisual#text": "zSTRING", "zCWorld::TraceRayNearestHit": "zCArray", "zCWorld::TraceRayNearestHit#vob": "&,class zCVob *",
    # 0.9.84: the aim with the bow, the acrobatic roll, the signs of the items, a spell that has met a character, the focus of the hero
    "oCAIHuman::BowMode": "", "zCRigidBody::SetVelocity": "", "oCItem::RenderItem": "(class zCWorld *", "oCVisualFX::ProcessCollision": "", "oCNpc::FocusCheck": "",
    # 0.9.98: whom the particles of a spell hit: the class that the hook of a plugin gives to the effect (lib/shots.js)
    "oCVisualFX::SetCollisionEnabled": "", "zCVob::SetCollisionClass": "",
    # 0.9.116: the function that an item runs when it is used
    "oCItem::GetStateEffectFunc": "",
    # 0.9.73: a boss that goes to another place at once looks for room there
    "oCVob::SearchNpcPosition": "",
}
# Union can change the calls of a function in the program instead of its begin (Hook_CallPatch, all of them): one CALL of the program for each
# function that is hooked so, found with `objdump -d` of Gothic2.exe 2.6 (fix). None for Gothic 1 yet
CALLS = {"G2": {"oCNpc::AssessPlayer_S": 0x75E13D, "oCNpc::AssessEnemy_S": 0x75E151, "oCNpc::AssessBody_S": 0x75E177,
                "oCNpc::SetFightRangeBase": 0x6A5528, "oCNpc::SetFightRangeFist": 0x6AAB48, "oCNpc::SetFightRangeG": 0x6A554D,
                "oCSpawnManager::CheckInsertNpc": 0x777BA7, "oCNpc::OnDamage_Sound": 0x6665D0}, "G1": {}}
# the objects that are made for the hooks (lib/hooks.js): the fields of the class itself, its size and its table of virtual functions.
# The fields of the base zCEventMessage (subType) are in its own row
OBJECTS = {
    "zCEventMessage": "subType", "oCMsgDamage": "descDamage", "oCMsgWeapon": "targetMode ani", "oCMsgAttack": "combo target hitAni",
    "oCMsgMagic": "what level manaInvested target activeSpell", "oCMsgConversation": "text name target ani",
    "oCMsgMovement": "targetName targetVob targetMode ani", "oCMsgState": "function", "oCMsgManipulate": "name slot targetVob flag",
    "oCSpell": "effect manaTimer spellInitDone spellEnergy manaInvestTime isMultiEffect spellCaster spellCasterNpc spellTarget spellTargetNpc saveNpc manaInvested spellLevel spellStatus spellID spellEnabled",
    "oSDamageDescriptor": "dwFieldsValid pVobAttacker pNpcAttacker pFXHit pItemWeapon nSpellID nSpellLevel enuModeDamage enuModeWeapon aryDamage fDamageTotal fDamageMultiplier strVisualFX fTimeDuration fTimeInterval fDamagePerInterval bDamageDontKill fDamageReal fDamageEffective",
    "oCInfo": "name pd told instance listChoices", "Tpd": "npc nr important description trade permanent", "oCInfoChoice": "Text Function",
    "oCTriggerChangeLevel": "levelName startVob", "oCSavegameInfo": "m_SlotNr m_Name m_WorldName",
    # a mob (lib/hooks.js `this: "mob"`): the name of the object, the focus name, the fields of oCMobInter and of the locks
    "zCObject": "objectName", "oCMOB": "name", "zCMenu": "name",
    "oCMobInter": "triggerTarget useWithItem sceme conditionFunc onStateFuncName state state_num state_target",
    "oCMobLockable": "keyInstance pickLockStr", "oCMobContainer": "contains", "oCMobDoor": "addName", "oCMobFire": "fireSlot",
    # an arrow in flight and its body, the effect of a spell, what they have met (lib/shots.js)
    "oCAIArrow": "arrow owner removeVob targetNPC", "oCAIArrowBase": "collisionOccured vob hasHit", "oCVisualFX": "origin inflictor target fxName",
    "zCCollisionReport": "m_oContactPoint m_poCollObject0 m_poCollObject1", "zCCollisionObject": "m_pvClientData", "zCRigidBody": "v", "zCVob": "rigidBody visual visualAlpha homeWorld", "zCWorld": "traceRayReport",
    "zCPolygon": "vertex material polyNumVert", "zCMaterial": "matGroup", "zCSndFX_MSS": "",
    "zCModel": "homeVob occuredAniEvents",
    # the blow of a character and its frame that hits (lib/hitframe.js); the bits of the blow are in the 4 bytes before comboNr
    "oCAniCtrl_Human": "comboNr lastHitAniFrame hitAniID hitTarget comboInfo",
    "oCMobBed": "addName", "oCMobLadder": "Interacting", "oCMobSwitch": "", "oCMobWheel": "",
}
# the virtual functions with an answer in lib/shots.js: the effects and the sounds that a plugin makes itself. {class: [names]}
EFFECTS = {"oCVisualFX": "Open SetOrigin SetTarget SetInflictor GetOrigin GetTarget GetInflictor Init InvestNext SetLevel GetLevel Cast Stop Kill Play CanBeDeleted IsFinished IsLooping "
                         "SetByScript SetDuration Reset SetCollisionEnabled SetCollisionCandidates SetDamage SetDamageType GetDamage GetDamageType IsASpell SetSpellType GetSpellType "
                         "SetSpellCat GetSpellCat GetSpellTargetTypes SetSpellTargetTypes GetSendsAssessMagic SetSendsAssessMagic GetIsProjectile SetIsProjectile",
           "zCSndSys_MSS": "LoadSoundFX LoadSoundFXScript PlaySound PlaySound3D StopSound StopAllSounds GetPlayingTimeMSEC IsSoundActive UpdateSound3D",
           "zCSndFX_MSS": "GetPlayingTimeMSEC IsLooping GetIsFixed SetVolume SetLooping SetIsFixed"}
FIELDS = {"oCGame": "load_screen", "oCInformationManager": "Info", "zFILE_FILE": "dir drive filename ext complete_path complete_directory error file_handle file_mode",
          "zFILE_VDFS": "vdfHandle"}
SIZES = ("zFILE_FILE", "zFILE_VDFS")
# the functions that make a file of the engine (Names.txt) and the classes whose table of virtual functions is written, most derived first
MAKE = ("zCObjectFactory::CreateZFile", "zFILE_VDFS::zFILE_VDFS", "zFILE_FILE::zFILE_FILE", "zFILE_VDFS::~zFILE_VDFS", "zFILE_FILE::~zFILE_FILE")
VTABLES = {"zFILE_VDFS": ("zFILE_VDFS", "zFILE_FILE", "zFILE"), "zFILE_FILE": ("zFILE_FILE", "zFILE")}


def api_args(sig):
    """How many places of 4 bytes the arguments take on the stack (as in engine_tables.py)"""
    inner = sig[sig.index("(")+1:sig.rindex(")")]
    if inner.strip() in ("", "void"):
        return 0
    n, d, cur, parts = 0, 0, "", []
    for c in inner:
        d += c in "<("; d -= c in ">)"
        if c == "," and d == 0:
            parts.append(cur); cur = ""
        else:
            cur += c
    parts.append(cur)
    for p in parts:
        p = p.strip()
        n += 5 if p.endswith("zSTRING") else 3 if re.search(r"zCArray<.*>$", p) else 3 if p.endswith("zVEC3") else 2 if p in ("double", "__int64") else 1
    return n


def clean(sig):
    """the arguments of Names.txt as the headers write them: (zSTRING const&)"""
    args = sig[sig.index("(")+1:sig.rindex(")")].replace("class ", "").replace("struct ", "").replace("enum ", "")
    return "(" + ",".join(" ".join(a.replace("&", " &").replace("*", " *").split()).replace(" &", "&").replace(" *", "*")
                          for a in args.split(",") if a.strip() not in ("", "void")) + ")"


def class_body(here, cls):
    """the text of the class in its header, from { to its }"""
    for f in sorted(os.listdir(os.path.join(here, "API"))):
        text = open(os.path.join(here, "API", f), encoding="latin1").read()
        m = re.search(r"\b(?:class|struct) " + cls + r"\b[^;{]*\{", text)
        if m is None:
            continue
        depth, at = 1, m.end()
        while depth > 0:
            depth += {"{": 1, "}": -1}.get(text[at], 0)
            at += 1
        return text[m.end():at]
    raise SystemExit(f"{cls} is not found in the headers")


def virtuals(body):
    """the virtual functions of a class as it declares them: [(name, (args), what it gives, address or 0)]"""
    out = []
    for m in re.finditer(r"virtual\s+([^;(]*?)\s*(~?\w+)\s*\(([^)]*)\)\s*(?:const\s*)?(?:zCall\(\s*0x([0-9A-Fa-f]+)\s*\)|zPureCall)?", body):
        args = "(" + ",".join(" ".join(a.split()) for a in m.group(3).split(",") if a.strip() not in ("", "void")) + ")"
        out.append((m.group(2), args, " ".join(m.group(1).split()), int(m.group(4), 16) if m.group(4) else 0))
    return out


def vtable(here, chain, sigs):
    """The slots of the table: the virtual functions of the base, then the new ones of each class. MSVC puts the functions of one name
    together, where the first one is declared, in the opposite order (Exists(zSTRING const&) before Exists())"""
    slots = []
    for cls in reversed(chain):
        new = [v for v in virtuals(class_body(here, cls)) if not v[0].startswith("~") and all(s[:2] != v[:2] for s in slots)]
        if not slots:
            slots.append(("~", "(unsigned int)", "void*", 0))
        order = []
        for v in new:
            if v[0] not in order:
                order.append(v[0])
        for name in order:
            slots += reversed([v for v in new if v[0] == name])
    table = []
    for name, args, gives, _ in slots:
        address = 0
        for cls in chain:
            if name == "~":
                found = [a for a, s in sigs if re.search(re.escape(cls) + r"::`(scalar|vector) deleting destructor'", s)]
                address = found[0] if found else 0
            else:
                found = [v[3] for v in virtuals(class_body(here, cls)) if v[0] == name and v[1] == args and v[3]]
                address = found[0] if found else 0
            if address:
                break
        if not address:
            raise SystemExit(f"{chain[0]}::{name}{args} has no function")
        places = api_args(args) + (1 if gives == "zSTRING" else 0) if name != "~" else 1
        table.append(f'["{name}{args}", 0x{address:X}, {places}, "{gives}"]')
    return table


def main():
    root, out = sys.argv[1:3]
    text = ['// made by tools/union/hook_sites.py from the headers of gothic-api (Copyright 2025 Gratt & Union Team, BSD 3-Clause: ../LICENSE-gothic-api.txt):',
            '// only numbers, no code', '"use strict";', ""]
    for key, folder in GAMES.items():
        here = os.path.join(root, "ZenGin", folder)
        sigs = []
        for line in open(os.path.join(here, "Names.txt"), encoding="latin1"):
            m = re.match(r"0x([0-9A-Fa-f]{8})\s+(.*\S)", line)
            if m and "(" in m.group(2):
                sigs.append((int(m.group(1), 16), m.group(2)))
        text.append(f"exports.{key} = {{")
        text.append("    functions: {")
        for name, part in SITES.items():
            found = [(a, s) for a, s in sigs if re.search(r"[ *]" + re.escape(name.split("#")[0]) + r"\(", s) and part in s]
            if len(found) == 0:
                print(f"{key}: {name} is not in the game")
                continue
            if len(found) != 1:
                raise SystemExit(f"{key}: {name} is found {len(found)} times")
            a, s = found[0]
            args = s[s.index("("):s.rindex(")")+1].replace("class ", "").replace("struct ", "").replace("enum ", "")
            # a __fastcall has the object in ECX and the first argument in EDX: the 4th number is 1 then
            fast = ", 1" if "__fastcall" in s else ""
            text.append(f'        "{name}": [0x{a:X}, {api_args(s)}, "{args}"{fast}],')
        text.append("    },")
        text.append("    // a CALL of the function in the program: a plugin may change the calls and not the begin of the function")
        text.append(("    calls: { " + ", ".join(f'"{n}": 0x{a:X}' for n, a in CALLS[key].items()) + " },").replace("{  }", "{ }"))
        fields = []
        for cls, names in FIELDS.items():
            header = open(next(os.path.join(here, "API", f) for f in os.listdir(os.path.join(here, "API"))
                               if re.search(r"\bclass " + cls + r"\b[^;]*\{", open(os.path.join(here, "API", f), encoding="latin1").read())), encoding="latin1").read()
            body = header[re.search(r"\bclass " + cls + r"\b[^;]*\{", header).end():]
            for n in names.split():
                m = re.search(r"\b" + n + r"\b[^;]*;\s*//\s*sizeof \w+\s+offset (\w+)h", body)
                if m is None:
                    raise SystemExit(f"{key}: {cls}::{n} is not found")
                fields.append(f"{cls}_{n}: 0x{int(m.group(1), 16):X}")
        for cls in SIZES:
            ends = [int(o, 16) + int(z, 16) for z, o in re.findall(r"//\s*sizeof (\w+)h\s+offset (\w+)h", class_body(here, cls))]
            fields.append(f"{cls}_size: 0x{max(ends):X}")
        text.append("    fields: { " + ", ".join(fields) + " },")
        text.append("    // class: {vtable, size, the places of the fields}")
        text.append("    objects: {")
        for cls, names in OBJECTS.items():
            body = class_body(here, cls)
            own = {}
            for t, n, z, o in re.findall(r"([\w:<>* ]+?)\s*\b(\w+)(?:\[[^\]]*\])?\s*;\s*//\s*sizeof (\w+)h\s+offset (\w+)h", body):
                own.setdefault(n, int(o, 16))
            ends = [int(o, 16) + int(z, 16) for z, o in re.findall(r"//\s*sizeof (\w+)h\s+offset (\w+)h", body)] or [0]
            missing = [n for n in names.split() if n not in own]
            if missing:
                print(f"{key}: {cls}: {missing} are not in the game")
            vt = next((a for a, s in sigs if s.strip().endswith(f"{cls}::`vftable'")), 0)
            vt = vt or next((int(m.group(1), 16) for m in [re.search(r"0x([0-9A-Fa-f]{8})\s+const " + re.escape(cls) + r"::`vftable'", open(os.path.join(here, "Names.txt"), encoding="latin1").read())] if m), 0)
            parts = ", ".join(f"{n}: 0x{own[n]:X}" for n in names.split() if n in own)
            text.append(f"        {cls}: {{ vtable: 0x{vt:X}, size: 0x{max(ends):X}, {parts} }},")
        text.append("    },")
        text.append("    // class: {function: [address, places on the stack]}, and the parser of the effects")
        text.append("    effects: {")
        for cls, names in EFFECTS.items():
            rows = [f'"{n}{a}": [0x{at:X}, {api_args(a)}]' for n, a, gives, at in virtuals(class_body(here, cls)) if n in names.split() and at]
            text.append(f"        {cls}: {{ " + ", ".join(rows) + " },")
        parser = next(int(m.group(1), 16) for m in [re.search(r"0x([0-9A-Fa-f]{8}) .*oCVisualFX::fxParser", open(os.path.join(here, "Names.txt"), encoding="latin1").read())])
        text.append(f"        fxParser: 0x{parser:X},")
        # who is in a box of the world, and the room in the list for them (zCArray<zCVob*>::AllocDelta)
        near, room = (next(a for a, s in sigs if n in s) for n in ("zCBspBase::CollectVobsInBBox3D(", "zCArray<class zCVob *>::AllocDelta("))
        text.append(f"        inBox: 0x{near:X}, room: 0x{room:X},")
        # the classes of a collision: who is in the box of the effect, or only what the thing itself hits
        names = open(os.path.join(here, "Names.txt"), encoding="latin1").read()
        box, shot = (int(m.group(1), 16) if m else 0 for m in (re.search(r"0x([0-9A-Fa-f]{8}) .*" + n + "::s_oCollObjClass", names) for n in ("zCCollObjectBoxPassThrough", "zCCollObjectProjectile")))
        text.append(f"        collision: {{ box: 0x{box:X}, projectile: 0x{shot:X} }}")
        text.append("    },")
        text.append("    files: {")
        made = []
        for name in MAKE:
            found = [(a, s) for a, s in sigs if re.search(r"[ *]" + re.escape(name) + r"\(", s)]
            if not found:
                raise SystemExit(f"{key}: {name} is not found")
            for a, s in found:
                made.append(f'"{name}{clean(s)}": [0x{a:X}, {api_args(s)}]')
        text.append("        make: { " + ", ".join(made) + " },")
        for cls, chain in VTABLES.items():
            text.append(f"        {cls}: [" + ", ".join(vtable(here, chain, sigs)) + "],")
        text.append("    }")
        text.append("};")
        text.append("")
    open(out, "w", encoding="utf-8").write("\n".join(text))


if __name__ == "__main__":
    main()
