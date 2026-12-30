#!/usr/bin/env python3
"""mods/union/lib/tables.js: what the mod "union" knows of the programs of the game, for both games by the same names.

    python3 -I tools/union/engine_tables.py <gothic-api> <union_api.csv> <Gothic2.exe> <GothicMod.exe> <out: tables.js>

own        the functions that run as they are in the program, when the objects are in the memory of the plugins: the ones of the list
           (api_list.py, "own code") with everything that they call, and the functions that tell the class of an object
fields     the places of the fields in the objects
classes    the address of the zCClassDef of a class, and the one of its base
functions  the addresses of the functions that the mod answers (lib/objects.js), WANTED below
Only numbers are taken from the programs, no code."""
import csv, importlib.util, os, re, sys

here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("api_list", os.path.join(here, "api_list.py"))
api = importlib.util.module_from_spec(spec)
spec.loader.exec_module(api)

FIELDS = {
    "oCNpc": "objectName refCtr globalVobTreeNode trafoObjToWorld bbox3D bsphere3D homeWorld type groundPoly visual idx name slot effect npcType variousFlags attribute hitChance protection damage damagetype guild level "
             "fighttactic fmode wounded mad startAIState aiscriptvars bodyStateInterruptableOverride noFocus experience_points experience_points_next_level learn_points parserEnd bloodEnabled talents invSlot tmpVobList "
             "enemy instanz weaponmode anictrl human_ai mag_book inventory2 trader tradeNpc interactMob interactItem focus_vob activeOverlays timedOverlays state attitude tmp_attitude voice voiceIndex senses_range vobList talkOther "
             "mds_name model_scale fightRangeBase fightRangeFist fightRangeG fallDownHeight fallDownDamage",
    "oCItem": "objectName refCtr trafoObjToWorld bbox3D bsphere3D homeWorld type idx name nameID hitp hp_max mainflag flags weight value damageTypes damageTotal damage wear protection nutrition cond_atr cond_value change_atr change_value "
              "magic on_equip on_unequip onState owner ownerGuild disguiseGuild visual visual_change effectName visual_skin scemeName material munition spell range mag_circle description text count instanz c_manipulation "
              "last_manipulation magic_value amount next",
    "oCNpcInventory": "contents npcContainer titleText invMode selectedItem offset maxSlotsCol maxSlotsColScr maxSlotsRow maxSlotsRowScr right frame inventory owner packAbility",
    "oCGame": "world csman camVob viewport singleStep game_drawall game_testmode showPlayerStatus hpBar manaBar swimBar focusBar infoman wldTimer game_text pause_screen array_view",
    "oCWorld": "voblist voblist_npcs voblist_items",
    "oCInformationManager": "DlgStatus DlgTrade DlgChoice Npc Player IsDone Mode",
    "oCAniCtrl_Human": "npc model walkmode hitAniID actionMode",
    "oCAIHuman": "npc walkmode",
    "oCMobInter": "objectName refCtr trafoObjToWorld bbox3D homeWorld type name focusOverride hp damage isDestroyed moveable takeable state state_num state_target useWithItem sceme triggerTarget",
    "oCMobLockable": "keyInstance pickLockStr locked",
    "oCMobContainer": "contains containList",
    "CGameManager": "savegameManager gameSession initScreen vidScreen",
    "zCTimer": "factorMotion frameTimeFloat totalTimeFloat frameTimeFloatSecs totalTimeFloatSecs lastTimer frameTime totalTime minFrameTime",
    "zCRnd_D3D": "vid_xdim vid_ydim vid_bpp",
    "zCClassDef": "className baseClassName scriptClassName baseClassDef classFlags classSize",
    "zCOptionSection": "secName entryList",
    "zCOptionEntry": "changed varName varValue varValueTemp ccbList",
}
CLASSES = ("zCObject zCVob oCVob oCNpc oCItem oCMOB oCMobInter oCMobLockable oCMobContainer oCMobDoor oCMobFire oCMobBed oCMobSwitch oCMobWheel oCMobLadder zCWorld oCWorld zCEventManager zCModel zCVisual zCAIBase zCAIPlayer "
           "oCAniCtrl_Human oCAIHuman oCGame zCTexture oCSpell oCVisualFX zCCamera zCAICamera").split()
# objects of the engine that every plugin finds behind a variable: {variable: class}
GLOBALS = {"zrenderer": "zCRnd_D3D", "zsound": "zCSndSys_MSS", "zmusic": "zCMusicSys_DirectMusic", "zarcFactory": "zCArchiverFactory", "zfactory": "oCObjectFactory", "gameMan": "CGameManager",
           "zoptions": "zCOption", "zgameoptions": "zCOption", "parser": "zCParser", "ztimer": "zCTimer", "zresMan": "zCResourceManager", "zsndMan": "zCSoundManager"}
# the virtual functions of these do nothing and give 0
SILENT = ("oCGame", "oCWorld", "oCNpc", "oCItem", "zCInput_Win32", "zCRnd_D3D", "zCSndSys_MSS", "zCMusicSys_DirectMusic", "zCArchiverFactory", "zCResourceManager", "zCModel", "zCEventManager", "zCSkyControler_Outdoor")
# functions with other functions inside that are not in the list of the plugins, but are safe
MORE_OWN = ("zSTRING::`vector deleting destructor'", "zSTRING::`scalar deleting destructor'")
# a variable of the scripts in the memory of the plugins, lib/symbols.js: these only read and write its fields
MORE_NAMES = re.compile(r"zCPar_Symbol::(HasFlag|SetFlag|GetParent|SetParent|GetInstanceAdr|SetInstanceAdr|GetNext|ArrayCheck|GetStackPos|SetStackPos|SetValue|GetValue|GetOffset|SetOffset|GetClassOffset|SetClassOffset)$|zCArray(Sort)?<.*>::zCArray(Sort)?(<.*>)?$"
                        # the bars of the screen, on the windows of lib/views.js, and the clock of the world
                        r"|[oz]CViewStatusBar::(?!~).*|oCWorldTimer::(IsDay|IsNight|GetFullTime|GetSkyTime|IsLater|IsLaterEqual|IsTimeBetween|GetPassedTime|AddTime)$")
# name: a part of the signature that tells which of the functions with the name it is ("" when there is one)
WANTED = {
    "oCObjectFactory::CreateItem": "", "oCObjectFactory::CreateNpc": "", "oCObjectFactory::CreateWorld": "", "oCWorld::CreateVob": "", "oCItem::InitByScript": "", "zCView::InsertBack": "zCTexture *", "zCInput_Win32::GetState": "", "zCView::DefPrintwin": "", "zSCtrlValue::~zSCtrlValue": "", "zCObject::Release": "", "zCObject::SetObjectName": "", "zCClassDef::ObjectCreated": "zCObject *,class zCClassDef *)", "zCClassDef::ObjectDeleted": "zCObject *,class zCClassDef *)",
    "oCNpc::oCNpc": "", "oCItem::GetInstance": "", "zCOption::Save": "", "zERROR::Warning": "", "zERROR::Message": "", "zERROR::Fault": "", "Game_PlaySound": "", "GetCharFromDIK": "", "_GetDefaultBinding": "", "zCInput::BindOption": "", "oCGame::GetHeroStatus": "", "oCNpc::ClearVobList": "", "oCNpc::CreateVobList": "(float)", "zCModel::StartAni": "", "zCVob::SetCollDet": "", "zCVob::SetCollDetStat": "", "zCVob::SetCollDetDyn": "", "zCWorld::TraceRayNearestHit": "", "oCAniCtrl_Human::InitAnimations": "", "oCAniCtrl_Human::Reset": "",
    "oCNpcInventory::IsEmpty": "", "oCNpcInventory::IsIn": "", "oCNpc::CheckModelOverlays": "", "oCNpc::ClearFocusVob": "", "oCNpc::SetBodyState": "", "oCNpc::RemoveEffect": "", "oCNpc::SetEnemy": "", "oCNpc::CanSense": "",
    "oCNpc::GetAngles": "", "oCNpcMessage::SetHighPriority": "", "oCMsgDamage::oCMsgDamage": "oSDamageDescriptor", "oCNpc::AssessDamage_S": "", "oCNpc_States::GetStateInfo": "", "oCVisualFX::CreateAndPlay": "", "zCParticleFX::SearchParticleEmitter": "",
    "zCVob::zCVob": "(void)", "oCVob::oCVob": "(void)", "oCItemContainer::oCItemContainer": "(void)", "oCNpc_States::oCNpc_States": "(void)", "oCNewsMemory::oCNewsMemory": "(void)", "oCMagFrontier::oCMagFrontier": "(void)", "TNpcAIState::TNpcAIState": "(void)", "TNpcSlot::TNpcSlot": "(void)",
    "oCNpcTalent::oCNpcTalent": "(void)", "oCItem::oCItem": "(void)", "oCMobInter::oCMobInter": "(void)", "oCMobLockable::oCMobLockable": "(void)", "oCMobLockable::SetLocked": "", "oCMobContainer::oCMobContainer": "(void)", "oCMOB::oCMOB": "(void)", "zCObject::zCObject": "(void)", "oCRtnManager::SetDailyRoutinePos": "", "oCNpcInventory::Close": "", "zCVob::SetVobName": "", "oCNpc::InMobInteraction": "", "oCMobInter::IsAvailable": "", "oCMobInter::GetFreePosition": "", "oCMobInter::GetUseWithItem": "", "oCMobInter::IsInteractingWith": "", "oCMobInter::IsInState": "", "oCMobInter::GetScemeName": "", "oCMobInter::GetTransitionNames": "",
    "zCWorld::TraceRayFirstHit": "", "zCAICamera::SetTargetList": "",
    "zCSession::GetWorld": "", "zCSession::GetCameraVob": "", "zCSession::GetViewport": "", "zCSession::GetCamera": "", "oCGame::GetTime": "", "oCGame::SetTime": "", "zCView::Render": "", "oCNpc::CloseInventory": "", "oCNpc::ClearEM": "",
    "zCModel::StopAni": "", "zCModel::FadeOutAni": "", "oCNpc::StopAllVoices": "", "oCNpc::StopRunningOU": "", "oCNpc::SetInteractMob": "", "oCNpc::KillActiveSpells": "", "oCMobInter::Reset": "", "oCAniCtrl_Human::HitInterrupt": "",
    "zCParser::GetSymbol": "", "zCParser::GetSymbolInfo": "class zCPar_Symbol *", "zCParser::GetIndex": "", "zCParser::GetParser": "", "zCParser::GetInstance": "(int,int)", "zCParser::GetBaseClass": "",
    "zCPar_Symbol::GetValue": "zSTRING", "zCPar_Symbol::SetValue": "zSTRING",
    "zCClassDef::zCClassDef": "zSTRING const &,class zSTRING const &,", "zCClassDef::~zCClassDef": "",
    "zCVob::GetEM": "", "zCEventManager::OnMessage": "", "oCAniCtrl_Human::StopTurnAnis": "", "oCMOB::GetModel": "", "zCVob::GetTrafoModelNodeToWorld": "", "oCNpc::oSDamageDescriptor::operator=": "", "zCVob::SetPositionWorld": "", "zCVob::GetHomeWorld": "",
    "oCNpc::GetModel": "", "oCNpc::GetFocusNpc": "", "oCNpc::GetFocusVob": "", "oCNpc::GetNextEnemy": "", "oCNpc::GetEquippedArmor": "", "oCNpc::GetSlotItem": "", "oCNpc::GetRightHand": "", "oCNpc::GetLeftHand": "",
    "oCNpc::IsInInv": "", "oCNpc::RemoveFromInv": "", "oCNpc::PutInInv": "", "oCNpc::CreateItems": "", "oCNpc::IsMunitionAvailable": "", "oCNpc::HasMunitionInHand": "", "oCNpc::ApplyOverlay": "", "oCNpc::RemoveOverlay": "", "oCNpc::ApplyTimedOverlayMds": "",
    "oCNpc::ChangeAttribute": "", "oCNpc::SetAttribute": "", "oCNpc::GetTalentSkill": "", "oCNpc::IsHostile": "", "oCNpc::IsMonster": "", "oCNpc::IsDead": "", "oCNpc::IsUnconscious": "", "oCNpc::GetInstanceName": "",
    "oCNpc::GetName": "", "oCNpc::HasTorch": "", "oCNpc::FreeLineOfSight": "", "oCNpc::IsInFightRange": "", "oCNpc::IsInFightFocus": "", "oCNpc::GetBodyState": "", "oCNpc::IsAIState": "", "oCNpc::GetInteractMob": "", "oCNpc::IsSelfPlayer": "",
    "oCNpc::DoTakeVob": "", "oCNpc::GetAnictrl": "", "oCNpc::GetPermAttitude": "", "oCNpc::GetGuildAttitude": "",
    "oCNpcInventory::UnpackAllItems": "", "oCNpcInventory::UnpackCategory": "", "oCNpcInventory::GetAmount": "", "oCNpcInventory::GetItem": "", "oCNpcInventory::GetNumItemsInCategory": "",
    "oCItem::GetName": "", "oCItem::GetInstanceName": "", "oCItem::GetInstance": "", "oCItem::GetValue": "", "oCItem::GetDescription": "",
    "zCModel::HasAppliedModelProtoOverlay": "zSTRING const &", "zCModel::IsAnimationActive": "",
    "zCOption::GetSectionByName": "", "zCOption::GetEntryByName": "", "zCOption::GetSection": "", "zCOption::WriteString": "", "zCOption::ChangeDir": "", "zCOption::InsertChangeHandler": "",
    "zCInput::GetControlValueByName": "", "zCInput::GetNameByControlValue": "", "zCInput::IsBinded": "", "zERROR::Report": "", "zCView::Printwin": "", "zCConsole::Register": "", "zCConsole::AddEvalFunc": "", "zCTexture::Load": "zSTRING &", "oCGame::GetSelfPlayerVob": "", "oCGame::GetGameWorld": "", "oCGame::GetSpawnManager": "",
    "oCNpc::SetTalentSkill": "", "oCNpc::RemoveFromSlot": "zSTRING", "oCNpc::PutInSlot": "zSTRING", "oCNpc::CanUse": "", "oCNpc::TurnToEnemy": "", "oCNpc::StopFaceAni": "", "oCNpc::BeamTo": "", "zCModel::GetAniFromAniID": "", "zCModel::IsAniActive": "", "oCAniCtrl_Human::IsWalking": "", "oCAniCtrl_Human::IsJumpStanding": "", "zCWorld::GetActiveSkyControler": "", "CGameManager::MenuEnabled": "", "vidGetFPSRate": "", "oCNpc::AssessQuietSound_S": "", "oCNpc::AssessFightSound_S": "", "oCItemContainer::GetContents": "", "zCVob::SetSleeping": "", "oCViewStatusBar::oCViewStatusBar": "(void)", "oCViewStatusBar::Init": "", "oCZoneMusic::GetHerostatus": "",
    "zCMenu::GetActive": "",
    "zCInput_Win32::GetMouseButtonPressedLeft": "", "zCInput_Win32::GetMousePos": "", "zCInput_Win32::GetMouseButtonPressedRight": "", "oCNpc_States::StartAIState": "", "zCVob::SetVisual": "zCVisual *",
    "zCBspLeaf::zCBspLeaf": "",
    "zCParticleFX::Load": "", "zCParticleFX::CreateParticles": "(void)", "zCModel::SearchNode": "",
    "oCAniCtrl_Human::IsInCombo": "", "oCAniCtrl_Human::IsInPostHit": "",
    "oCNpc::DropAllInHand": "", "oCNpcFocus::SetFocusMode": "", "oCNpc::SetFocusVob": "", "oCNpc::CheckAllCanUse": "", "oCNpc::CheckPutbackTorch": "", "zCEventManager::KillMessages": "", "oCNpc::AvoidShrink": "", "zCModel::RemoveAllVobFX": "", "zCVob::ResetXZRotationsWorld": "", "oCNpc::AssessDefeat_S": "", "zCVob::SetHeadingYWorld": "", "zCVob::SetHeadingWorld": "", "zCVob::SetHeadingAtWorld": "",
    "oCNpc::Equip": "", "oCNpc::EquipItem": "", "oCNpc::EquipWeapon": "", "oCNpc::EquipArmor": "", "oCNpc::UnequipItem": "", "oCNpc::StandUp": "", "oCNpc::CanSee": "", "oCNpc::CreatePassivePerception": "", "oCNpc::HasInHand": "", "oCNpc::SetTalentValue": "", "oCAniCtrl_Human::IsStanding": "", "oCAniCtrl_Human::GetWeaponString": "", "oCSpawnManager::SummonNpc": "", "oCSpawnManager::SpawnNpc": "", "oCSpawnManager::DeleteNpc": "",
    "oCWorldTimer::GetTimeString": "", "oCWorldTimer::GetDay": "", "oCWorldTimer::GetTime": "", "zCParser::CallFunc": "", "zCParser::SetInstance": "", "oCInformationManager::GetInformationManager": "", "oCInformationManager::HasFinished": "",
}


def main():
    root, table, exe2, exe1, out = sys.argv[1:6]
    # the functions of the original code and the answers that lib/engines.js has by hand
    written = {int(h, 16) for h in re.findall(r"\b0x[0-9A-F]{6}\b", open(os.path.join(os.path.dirname(out), "engines.js"), encoding="utf-8").read())}
    rows = list(csv.DictReader(open(table, encoding="utf-8")))
    text = ['// made by tools/union/engine_tables.py from the headers of gothic-api (Copyright 2025 Gratt & Union Team, BSD 3-Clause: ../LICENSE-gothic-api.txt)\n// and the programs of the game: only numbers, no code', '"use strict";', ""]
    for key, exe in (("G2", exe2), ("G1", exe1)):
        game = api.Game(key, root)
        prog = api.Program(exe, game, (set(), [], set()))
        own = set()
        for r in rows:
            if r["game"] == key and r["kind"] == "call" and r["own_code"] == "yes":
                own.add(int(r["address"], 16))
        own |= {a for a in game.funcs if game.names[a].endswith("::_GetClassDef")}
        own |= {a for a, sig in game.sigs.items() if api.CODE[key][0] <= a < api.CODE[key][1] and any(n in sig for n in MORE_OWN)}
        own |= {a for a in game.funcs if MORE_NAMES.match(game.names[a])}
        todo, all_own = list(own), set()
        while todo:
            a = todo.pop()
            if a in all_own or not api.CODE[key][0] <= a < api.CODE[key][1]:
                continue
            all_own.add(a)
            todo.extend(prog.body(a)[0])
        fields = {}
        for cls, names in FIELDS.items():
            have = {}
            for o, s, owner, name, typ in game.layout(cls):
                have.setdefault(name, o)
            fields[cls] = {n: have[n] for n in names.split() if n in have}
            fields[cls]["size"] = max((o+s for o, s, *_ in game.layout(cls)), default=0)
        defs = {game.names[a][:-len("::classDef")]: a for a in game.names if game.names[a].endswith("::classDef")}
        classes = {}
        for c in sorted(set(CLASSES) | {b for c in CLASSES for b in game.bases(c)}):
            if c in defs:
                base = next((b for b in game.bases(c)[1:] if b in defs), None)
                classes[c] = [defs[c], defs[base] if base else 0]
        vt = {}
        for a, sig in game.sigs.items():
            m = re.match(r"const (\w+)::`vftable'$", sig.strip())
            if m and m.group(1) in CLASSES + ["oCNpcInventory", "zCOptionSection", "oCItemContainer", "oCNpc_States", "oCNewsMemory", "oCMagFrontier", "TNpcSlot", "oCNpcTalent"]:
                vt.setdefault(m.group(1), a)
            elif m and m.group(1) in SILENT + tuple(GLOBALS.values()):
                vt.setdefault(m.group(1), a)
        functions = {}
        for name, part in WANTED.items():
            found = [a for a in game.starts if game.names[a] == name and part in game.sigs[a]]
            if found:
                functions[name] = []
                for a in found:
                    sig = game.sigs[a]
                    # a class that is given back as a value has a place for it before the arguments; a static function has no object
                    value = re.match(r"(?:\w+: )?(?:virtual )?(?:static )?class (\w+) __", sig) is not None
                    args = api_args(sig)+(1 if value else 0)
                    functions[name].append([a, args if "__cdecl" not in sig.split("(")[0] else -args-1, sig[sig.index("("):sig.rindex(")")+1].replace("class ", "").replace("struct ", "").replace("enum ", "")])
        # variable: [address, is it a pointer, the table of the virtual functions or 0]
        variables = {}
        for name, cls in GLOBALS.items():
            at = next((a for a, sig in game.sigs.items() if re.search(r"\b%s$" % name, sig) and "(" not in sig), 0)
            if at: variables[name] = [at, 1 if "*" in game.sigs[at] else 0, vt.get(cls, 0), max((o+s for o, s, *_ in game.layout(cls)), default=0x100)]
        quiet = {}
        for cls in SILENT:
            if cls not in vt: continue
            at = vt[cls]-prog.base
            while True:
                f = int.from_bytes(prog.img[at:at+4], "little")
                if f not in game.sigs or f not in game.funcs: break
                sig = game.sigs[f]
                if f not in all_own and "~" not in sig and "deleting" not in sig and "_purecall" not in sig:
                    quiet[f] = [api_args(sig)+(1 if re.match(r"(?:\w+: )?(?:virtual )?class (\w+) __", sig) else 0), 1 if re.search(r"\bfloat __thiscall", sig) else 0]
                at += 4
        # the functions without a value that the plugins of the list call and nobody answers: they are left out
        done = all_own | set(quiet) | {a for f in functions.values() for a, *_ in f} | written
        empty = []
        for r in rows:
            if r["game"] != key or r["kind"] != "call": continue
            a = int(r["address"], 16)
            sig = game.sigs.get(a, "")
            if a in done or a not in game.funcs or "(" not in sig: continue
            back = re.match(r"(?:\w+: )?(?:static )?(?:virtual )?(.*?) ?__(?:thiscall|cdecl|stdcall|fastcall) ", sig)
            if back is None: continue
            back = back.group(1).strip()
            # 0: nothing, a number or a pointer; 1: a vector, 2: a text, 3: a number with a fraction, 4: the object itself, a constructor. Other objects are left alone
            kind = {"class zVEC3": 1, "class zSTRING": 2, "float": 3, "double": 3}.get(back, 0)
            parts = game.names[a].split("::")
            if back == "" and "::~" not in sig: kind = 4 if len(parts) > 1 and parts[-1].split("<")[0] == parts[-2].split("<")[0] else 0
            if kind == 0 and re.match(r"(class|struct|union) ", back) and "*" not in back: continue
            done.add(a)
            n = api_args(sig) + (1 if kind in (1, 2) else 0)            # the place for the object that is given back comes first
            empty.append([a, n if "__cdecl" not in sig.split("(")[0] else -n-1, game.names[a], kind])
        # the numbers of the animations that a character has: {place: name}, an array has one for every kind of weapon
        ani = [[o, n.lstrip("_").upper(), s // 4] for o, s, owner, n, typ in game.layout("oCAniCtrl_Human") if re.match(r"_?[st]_", n)]
        num = lambda v: "0x%X" % v
        text.append(f"exports.{key} = {{")
        text.append("    fields: {")
        for c, f in fields.items():
            text.append(f"        {c}: {{ " + ", ".join(f"{n}: {num(o)}" for n, o in f.items()) + " },")
        text.append("    },")
        text.append("    vtables: { " + ", ".join(f"{c}: {num(a)}" for c, a in sorted(vt.items())) + " },")
        text.append("    classes: { " + ", ".join(f"{c}: [{num(a)}, {num(b)}]" for c, (a, b) in classes.items()) + " },")
        text.append("    // variable: [address, 1: it is a pointer to the object, the table of the virtual functions, the size]")
        text.append("    variables: { " + ", ".join(f"{n}: [{num(a)}, {p}, {num(b)}, {num(c)}]" for n, (a, p, b, c) in variables.items()) + " },")
        text.append("    // virtual functions that do nothing: [address, places on the stack, 1: it gives a float]")
        text.append("    silent: [" + ", ".join(f"[{num(a)}, {n}, {f}]" for a, (n, f) in sorted(quiet.items())) + "],")
        text.append("    // [address, the places of 4 bytes on the stack (-n-1: n places of a function without an object, the caller takes them away), the arguments]")
        text.append("    functions: {")
        for n, f in functions.items():
            text.append(f'        "{n}": [' + ", ".join(f'[{num(a)}, {k}, "{s}"]' for a, k, s in f) + "],")
        text.append("    },")
        text.append("    // functions that nobody answers: [address, places on the stack, the name, what they give back when it is not 0: 1 a vector, 2 a text, 3 a fraction, 4 the object]")
        text.append("    empty: [")
        for a, n, name, kind in sorted(empty): text.append(f'        [{num(a)}, {n}, "{name}"' + (f", {kind}" if kind else "") + "],")
        text.append("    ],")
        text.append("    // the animations of oCAniCtrl_Human: [place, name, how many]")
        text.append("    animations: [")
        for i in range(0, len(ani), 8): text.append("        " + ", ".join(f'[{num(o)}, "{n}", {c}]' for o, n, c in ani[i:i+8]) + ",")
        text.append("    ],")
        text.append("    own: [")
        line = sorted(all_own)
        for i in range(0, len(line), 16):
            text.append("        " + ", ".join(num(a) for a in line[i:i+16]) + ",")
        text.append("    ]")
        text.append("};")
        print(key, "silent", len(quiet), "variables", {n: v[2] for n, v in variables.items()})
        print(key, "empty", len(empty), "animations", len(ani))
        print(key, "own", len(all_own), "functions", sum(len(f) for f in functions.values()), "missing", [n for n in WANTED if n not in functions], "vtables", len(vt), "classes", len(classes))
    open(out, "w", encoding="utf-8").write("\n".join(text)+"\n")


def api_args(sig):
    """How many places of 4 bytes the arguments take on the stack; __fastcall has the first two (the object is one) in registers"""
    if "__fastcall" in sig.split("(")[0]:
        return max(0, api_args(sig.replace("__fastcall", "__thiscall"))-(2 if "static" in sig else 1))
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


if __name__ == "__main__":
    main()
