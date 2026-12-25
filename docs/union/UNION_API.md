<!-- made by tools/union/api_list.py, the whole list is in union_api.csv -->

## Gothic II (with the addon)

### What each plugin needs

`ready` of `all`: functions that the mod answers or runs already. `own code`: missing ones that could run as they are in the program.

| Plugin | functions | ready | own code | to write | hooks | places | fields |
|---|--:|--:|--:|--:|--:|--:|--:|
| DMUSIC8 | 23 | 8 | 2 | 13 | 1 | 7 | 0 |
| ENGINEFIXES | 51 | 9 | 13 | 29 | 5 | 76 | 18 |
| FIXSOUNDMANAGER | 6 | 4 | 0 | 2 | 2 | 0 | 0 |
| FREEAIM | 47 | 9 | 14 | 24 | 2 | 37 | 19 |
| GOTHIC1_FIX | 1 | 0 | 0 | 1 | 0 | 0 | 0 |
| HACKCHEST | 29 | 6 | 6 | 17 | 0 | 27 | 1 |
| IMPROVEWEAPONDAMAGEASSIGNMENT | 3 | 3 | 0 | 0 | 2 | 6 | 2 |
| MSAPISYNTHDIALOGS | 10 | 4 | 3 | 3 | 1 | 9 | 1 |
| SOUNDDIALOGFOCUS | 3 | 1 | 0 | 2 | 0 | 42 | 2 |
| SPLASHDAMAGE | 19 | 4 | 9 | 6 | 1 | 8 | 2 |
| UNFUCKEDFLYINGCREATURES | 6 | 4 | 1 | 1 | 0 | 9 | 6 |
| UNIONPLUGIN_ACROBATICSWITCH_V3 | 7 | 2 | 1 | 4 | 0 | 7 | 1 |
| UNION_ABI | 982 | 83 | 358 | 541 | 191 | 0 | 668 |
| UNION_ADV_INVENTORY | 99 | 47 | 29 | 23 | 1 | 0 | 54 |
| UNION_HOTBAR_1.0K | 68 | 40 | 12 | 16 | 0 | 138 | 18 |
| UNION_QUICKLOOT | 71 | 28 | 21 | 22 | 1 | 0 | 23 |
| UNION_TIMEDOVERLAYS | 12 | 7 | 3 | 2 | 0 | 5 | 1 |
| UNION_WISP_H | 46 | 17 | 12 | 17 | 0 | 0 | 11 |
| UNION_XP_BAR | 47 | 41 | 4 | 2 | 0 | 0 | 14 |
| ZBUGFIXES | 29 | 10 | 10 | 9 | 14 | 51 | 10 |
| ZFASTSAVELOADGAME | 14 | 5 | 6 | 3 | 4 | 38 | 1 |
| ZMARKITEMS | 38 | 23 | 9 | 6 | 7 | 0 | 17 |
| ZMISCUTILS | 54 | 16 | 19 | 19 | 10 | 0 | 25 |
| ZNOFRIENDLYFIRE | 14 | 10 | 4 | 0 | 0 | 18 | 0 |
| ZPARSEREXTENDER | 171 | 29 | 74 | 68 | 14 | 0 | 101 |
| ZTORCHCONTROL | 47 | 15 | 14 | 18 | 4 | 0 | 14 |
| ZUNIONUTILS | 23 | 9 | 8 | 6 | 1 | 75 | 11 |
| ZUTILITIES | 168 | 49 | 78 | 41 | 2 | 0 | 92 |
| ZVIEWEXTENDER | 79 | 25 | 39 | 15 | 0 | 0 | 65 |

### Fields of the objects

834 in all, the first 80. `NB`: New Balance (`UNION_ABI`) needs it too.

| Name | plugins | uses | writes | ready | NB |
|---|--:|--:|--:|:-:|:-:|
| `oCGame::singleStep` | 12 | 111 | 0 |  | yes |
| `zCObject::objectName` | 9 | 83 | 53 |  | yes |
| `oCItem::amount` | 9 | 55 | 12 |  | yes |
| `zCView::childs` | 8 | 34 | 33 |  | yes |
| `zCView::textLines` | 8 | 22 | 22 |  | yes |
| `zCView::textMaxLength` | 8 | 11 | 11 |  | yes |
| `zCView::posCurrent` | 7 | 40 | 40 |  | yes |
| `zCView::posOpenClose` | 7 | 40 | 40 |  | yes |
| `oCNpc::attribute` | 6 | 695 | 303 | yes | yes |
| `zCVob::bbox3D.mins` | 6 | 68 | 18 |  | yes |
| `zCObject::refCtr` | 6 | 42 | 34 |  | yes |
| `zCVob::bbox3D.maxs` | 6 | 34 | 13 |  | yes |
| `zCVob::trafoObjToWorld` | 5 | 276 | 53 |  | yes |
| `oCItem::mainflag` | 5 | 59 | 0 |  | yes |
| `oCNpc::interactItem` | 5 | 49 | 3 |  | yes |
| `oCNpc::interactMob` | 5 | 41 | 0 |  | yes |
| `zCOptionEntry::ccbList` | 5 | 39 | 39 |  |  |
| `zCOptionSection::entryList` | 5 | 33 | 7 |  |  |
| `zCOptionEntry::varName` | 5 | 13 | 13 |  |  |
| `zCOptionEntry::varValue` | 5 | 13 | 13 |  |  |
| `zCOptionEntry::varValueTemp` | 5 | 13 | 13 |  |  |
| `oCNpc::aryDamageEffective` | 5 | 12 | 2 |  | yes |
| `oCNpcMessage::targetVobName` | 5 | 6 | 6 |  | yes |
| `zCVob::type` | 5 | 6 | 0 |  | yes |
| `oCNpc::enemy` | 4 | 544 | 2 | yes | yes |
| `oCNpc::anictrl` | 4 | 419 | 1 |  | yes |
| `oCNpc::human_ai` | 4 | 212 | 0 |  | yes |
| `zCWorld::traceRayReport.foundIntersection` | 4 | 163 | 3 |  | yes |
| `zCView::vsizey` | 4 | 58 | 0 | yes | yes |
| `zCView::vsizex` | 4 | 50 | 0 | yes | yes |
| `oCNpc::inventory2` | 4 | 42 | 0 | yes | yes |
| `oCItem::instanz` | 4 | 14 | 0 |  |  |
| `zCVob::homeWorld` | 4 | 14 | 0 |  | yes |
| `zCVob::bsphere3D.center` | 4 | 12 | 12 |  | yes |
| `zCVob::lightDirectionStat` | 4 | 12 | 12 |  | yes |
| `zCVob::touchVobList` | 4 | 12 | 12 |  | yes |
| `zCVob::vobLeafList` | 4 | 12 | 12 |  | yes |
| `oCNpcInventory::inventory` | 4 | 7 | 0 |  | yes |
| `oCNpcInventory::packAbility` | 4 | 7 | 0 |  | yes |
| `oCMsgManipulate::name` | 4 | 6 | 6 |  | yes |
| `oCMsgManipulate::slot` | 4 | 6 | 6 |  | yes |
| `oCItem::scemeName` | 4 | 5 | 3 |  | yes |
| `oCNpc::fmode` | 3 | 432 | 4 | yes | yes |
| `oCNpc::guild` | 3 | 376 | 25 |  | yes |
| `oCNpc::aiscriptvars` | 3 | 330 | 74 | yes | yes |
| `oCNpc::aryDamage` | 3 | 108 | 38 |  | yes |
| `oCNpc::level` | 3 | 81 | 2 | yes | yes |
| `oCGame::game_testmode` | 3 | 46 | 5 |  | yes |
| `zCView::vposy` | 3 | 32 | 0 | yes | yes |
| `zCEventManager::messageList` | 3 | 29 | 4 |  | yes |
| `zCView::vposx` | 3 | 23 | 0 | yes | yes |
| `zTBBox3D::maxs` | 3 | 20 | 20 |  | yes |
| `oCInformationManager::Npc` | 3 | 19 | 0 |  | yes |
| `oCItem::cond_atr` | 3 | 17 | 0 | yes | yes |
| `oCNpc::focus_vob` | 3 | 14 | 0 |  | yes |
| `zTBBox3D::mins` | 3 | 14 | 14 |  | yes |
| `oCItem::damageTotal` | 3 | 11 | 2 |  | yes |
| `oCNpc::activeOverlays` | 3 | 11 | 0 |  | yes |
| `oCGame::savegameManager` | 3 | 10 | 0 |  | yes |
| `zCVob::globalVobTreeNode` | 3 | 10 | 0 |  | yes |
| `zCView::alpha` | 3 | 9 | 2 |  | yes |
| `zCRenderer::vid_xdim` | 3 | 4 | 0 |  | yes |
| `zCView::backTex` | 3 | 4 | 2 |  | yes |
| `oCGame::pause_screen` | 3 | 3 | 0 |  |  |
| `oCItem::description` | 3 | 3 | 3 |  | yes |
| `oCItem::effectName` | 3 | 3 | 3 |  | yes |
| `oCItem::file` | 3 | 3 | 3 |  | yes |
| `oCItem::name` | 3 | 3 | 3 |  | yes |
| `oCItem::nameID` | 3 | 3 | 3 |  | yes |
| `oCItem::visual_change` | 3 | 3 | 3 |  | yes |
| `oCNpc::variousFlags` | 2 | 95 | 25 |  | yes |
| `oCNpcInventory::owner` | 2 | 46 | 0 |  | yes |
| `oCGame::hpBar` | 2 | 39 | 0 |  | yes |
| `oCSpell::spellID` | 2 | 36 | 0 |  | yes |
| `oCAniCtrl_Human::_s_walk` | 2 | 34 | 0 |  | yes |
| `oCItem::munition` | 2 | 34 | 17 |  | yes |
| `oCItem::damageTypes` | 2 | 33 | 0 |  | yes |
| `oCNpc::mag_book` | 2 | 28 | 0 |  | yes |
| `oCVisualFX::queuedCollisions` | 2 | 27 | 9 |  | yes |
| `oCNpc::inventory2.contents` | 2 | 26 | 0 |  | yes |

### Functions that are missing

1231 in all, the first 80. `NB`: New Balance (`UNION_ABI`) needs it too.

| Name | plugins | uses | own code | NB |
|---|--:|--:|:-:|:-:|
| `zCMemPoolBase::Free` | 16 | 48 | yes | yes |
| `zCObject::CheckInheritance` | 14 | 754 | yes | yes |
| `zCObject::Release` | 12 | 692 |  | yes |
| `zCClassDef::ObjectCreated` | 11 | 242 |  | yes |
| `oCNpc::GetModel` | 10 | 542 |  | yes |
| `zCVob::GetPositionWorld` | 9 | 1261 | yes | yes |
| `oCItem::HasFlag` | 9 | 517 | yes | yes |
| `zCVob::GetEM` | 9 | 515 |  | yes |
| `zCList<zCScanDirFileHandler>::Insert` | 9 | 23 | yes |  |
| `zCOption::ChangeDir` | 9 | 9 |  | yes |
| `zCClassDef::ObjectDeleted` | 8 | 117 | yes | yes |
| `oCNpcInventory::UnpackAllItems` | 8 | 38 |  | yes |
| `zCPolygon::LightClippedPoly` | 8 | 20 | yes |  |
| `zCPlayerGroup::GetNearestPlayerToVob` | 8 | 15 | yes |  |
| `zCVob::SetPositionWorld` | 7 | 226 |  | yes |
| `zCOption::WriteString` | 7 | 86 |  |  |
| `oCNpc::GetAnictrl` | 6 | 290 | yes | yes |
| `zCView::Printwin` | 6 | 163 |  | yes |
| `oCNpc::GetFocusVob` | 6 | 62 | yes | yes |
| `zCOption::GetEntryByName` | 6 | 6 |  |  |
| `zCOption::GetSectionByName` | 6 | 6 |  |  |
| `zCVob::GetVisual` | 5 | 156 | yes | yes |
| `zCParser::SetInstance` | 5 | 128 | yes | yes |
| `zCParser::GetSymbol` | 5 | 71 | yes | yes |
| `zCList<oCNews>::Insert` | 5 | 70 | yes |  |
| `zTBBox3D::zTBBox3D` | 5 | 25 | yes | yes |
| `zCObject::zCObject` | 5 | 22 | yes | yes |
| `oCNpc::GetNextEnemy` | 5 | 20 |  | yes |
| `oCItem::RenderItem` | 5 | 18 |  | yes |
| `zCOptionEntry::zCOptionEntry` | 5 | 13 | yes |  |
| `zCLightMap::CalcLightmapOriginUpRight` | 5 | 11 | yes |  |
| `zCEventMessage::zCEventMessage` | 5 | 9 | yes | yes |
| `oCNpcMessage::oCNpcMessage` | 5 | 6 | yes | yes |
| `zCPar_Symbol::SetValue` | 4 | 653 | yes | yes |
| `oCNpc::GetFocusNpc` | 4 | 150 |  | yes |
| `oCNpc::IsUnconscious` | 4 | 116 | yes | yes |
| `zCConsole::Register` | 4 | 91 | yes | yes |
| `zCModel::GetActiveAni` | 4 | 47 | yes | yes |
| `oCNpc::ApplyOverlay` | 4 | 33 |  | yes |
| `zCWorld::GetActiveSkyControler` | 4 | 28 | yes | yes |
| `zCTexture::Load` | 4 | 27 |  | yes |
| `oCNpc::GetLeftHand` | 4 | 14 |  | yes |
| `oCNpc::IsInInv` | 4 | 14 |  | yes |
| `zCEventMover::_GetClassDef` | 4 | 13 | yes |  |
| `oCNpc::IsInInv` | 4 | 12 |  | yes |
| `oCNpc::RemoveFromInv` | 4 | 11 |  | yes |
| `zCPar_SymbolTable::GetNumInList` | 4 | 11 | yes | yes |
| `oCWorld::CreateVob` | 4 | 7 |  | yes |
| `oCNpc::SetByScriptInstance` | 4 | 4 |  |  |
| `zCModel::GetAniIDFromAniName` | 3 | 526 | yes | yes |
| `zCModel::GetAniFromAniID` | 3 | 298 | yes | yes |
| `zCParser::GetInstance` | 3 | 283 | yes | yes |
| `zCParser::GetParameter` | 3 | 257 | yes | yes |
| `zCParser::CallFunc` | 3 | 151 |  | yes |
| `zCWorld::AddVob` | 3 | 91 |  | yes |
| `oCAniCtrl_Human::InitAnimations` | 3 | 82 |  | yes |
| `zCModel::StartAni` | 3 | 78 |  | yes |
| `oCNpc::RemoveOverlay` | 3 | 74 |  | yes |
| `oCNpc::GetSpellBook` | 3 | 72 | yes | yes |
| `oCNpcInventory::GetAmount` | 3 | 71 |  | yes |
| `oCNpc::GetBodyState` | 3 | 67 | yes | yes |
| `oCMag_Book::GetSelectedSpell` | 3 | 53 |  | yes |
| `oCNpc::GetEquippedArmor` | 3 | 52 |  | yes |
| `zCWorld::TraceRayNearestHit` | 3 | 51 |  | yes |
| `zCInput::IsBinded` | 3 | 43 |  | yes |
| `oCNpc::PutInInv` | 3 | 39 |  | yes |
| `oCVisualFX::CreateAndPlay` | 3 | 33 |  | yes |
| `zCOption::InsertChangeHandler` | 3 | 32 |  | yes |
| `oCNpc::GetSlotItem` | 3 | 32 |  | yes |
| `oCItem::SetLightingSwell` | 3 | 25 | yes | yes |
| `oCNpc_States::IsInState` | 3 | 24 | yes | yes |
| `zCVob::SetTrafoObjToWorld` | 3 | 21 |  | yes |
| `oCNpc::GetProtectionByIndex` | 3 | 21 | yes | yes |
| `oCGame::GetPortalRoomManager` | 3 | 20 | yes | yes |
| `oCNpc::GetRightHand` | 3 | 20 |  | yes |
| `zTBBox3D::GetCenter` | 3 | 19 | yes | yes |
| `oCMsgConversation::oCMsgConversation` | 3 | 19 | yes | yes |
| `zCVob::GetDistanceToVob2` | 3 | 15 | yes | yes |
| `oCNpc::EquipWeapon` | 3 | 14 |  | yes |
| `oCItem::GetName` | 3 | 10 | yes | yes |

### Functions that are hooked

234 in all, the first 50. `NB`: New Balance (`UNION_ABI`) needs it too.

| Name | plugins | uses | NB |
|---|--:|--:|:-:|
| `oCSavegameManager::GetSlotDirName` | 5 | 6 |  |
| `CGameManager::HandleCancelKey` | 2 | 2 | yes |
| `zFILE_FILE::SetPath` | 2 | 2 | yes |
| `zFILE_FILE::SetDrive` | 2 | 2 | yes |
| `zFILE_FILE::SetDir` | 2 | 2 | yes |
| `zFILE_FILE::SetFilename` | 2 | 2 | yes |
| `zFILE_FILE::SetExt` | 2 | 2 | yes |
| `zFILE_FILE::SetFile` | 2 | 2 | yes |
| `zFILE_FILE::DirStepInto` | 2 | 2 | yes |
| `zFILE_FILE::FileMove` | 2 | 2 | yes |
| `zFILE_FILE::FileCopy` | 2 | 2 | yes |
| `zCOption::WriteString` | 2 | 2 | yes |
| `zCMover::Archive` | 2 | 2 |  |
| `oCAniCtrl_Human::StartParadeEffects` | 2 | 2 | yes |
| `oCGame::UpdatePlayerStatus` | 2 | 2 | yes |
| `oCGame::HandleEvent` | 2 | 2 | yes |
| `oCItemContainer::DrawItemInfo` | 2 | 2 | yes |
| `oCItemContainer::Draw` | 2 | 2 | yes |
| `oCNpcInventory::Close` | 2 | 2 | yes |
| `oCNpcInventory::GetAmount` | 2 | 2 | yes |
| `oCNpcInventory::GetPackedItemInfo` | 2 | 2 | yes |
| `oCItem::GetStateEffectFunc` | 2 | 2 |  |
| `oCMobContainer::Open` | 2 | 2 | yes |
| `oCNpc::EV_UseItemToState` | 2 | 2 |  |
| `oCNpc::EV_PlaySound` | 2 | 2 | yes |
| `zCEventManager::OnMessage` | 2 | 2 | yes |
| `_GetDefaultBinding` | 1 | 4 |  |
| `zCMusicSys_DirectMusic::SetVolume` | 1 | 3 |  |
| `zCAICamera::SetMode` | 1 | 2 | yes |
| `oCNpc::GetWeapon` | 1 | 2 |  |
| `CGameManager::PreMenu` | 1 | 1 | yes |
| `CGameManager::Write_Savegame` | 1 | 1 | yes |
| `CGameManager::HandleEvent` | 1 | 1 | yes |
| `oCSavegameManager::SetAndWriteSavegame` | 1 | 1 | yes |
| `oCTriggerChangeLevel::TriggerTarget` | 1 | 1 | yes |
| `oCViewStatusBar::SetMaxRange` | 1 | 1 | yes |
| `zCBinkPlayer::ToggleSound` | 1 | 1 |  |
| `zCBuffer::GetPos` | 1 | 1 |  |
| `zCBuffer::GetSize` | 1 | 1 |  |
| `zSTRING::operator[]` | 1 | 1 |  |
| `zFILE_FILE::FileDelete` | 1 | 1 |  |
| `zFILE_VDFS::Read` | 1 | 1 |  |
| `zERROR::Report` | 1 | 1 | yes |
| `zCOption::Load` | 1 | 1 | yes |
| `zCOption::Save` | 1 | 1 | yes |
| `zCOption::WriteString` | 1 | 1 |  |
| `zCArray<zCOptionEntry *>::GetSafe` | 1 | 1 |  |
| `zCViewProgressBar::zCViewProgressBar` | 1 | 1 | yes |
| `zCViewProgressBar::HandleChange` | 1 | 1 | yes |
| `zCViewStatusBar::SetMaxRange` | 1 | 1 | yes |

### Variables

82 in all, the first 25. `NB`: New Balance (`UNION_ABI`) needs it too.

| Name | plugins | uses | NB |
|---|--:|--:|:-:|
| `oCNpc::player` | 20 | 5573 | yes |
| `zoptions` | 19 | 1183 | yes |
| `ogame` | 18 | 1785 | yes |
| `zSTRING::s_MemPool` | 16 | 18 | yes |
| `zinput` | 15 | 1384 | yes |
| `screen` | 11 | 912 | yes |
| `s_ListPool` | 9 | 30 | yes |
| `zfactory` | 8 | 11 |  |
| `GFX_WHITE` | 6 | 106 | yes |
| `zrenderer` | 6 | 63 | yes |
| `zsound` | 5 | 99 | yes |
| `oCNpcFocus::focus` | 4 | 20 | yes |
| `keybuffer` | 4 | 19 | yes |
| `hWndApp` | 4 | 10 | yes |
| `parser` | 4 | 7 |  |
| `zCConsole::cur_console` | 3 | 35 | yes |
| `GFX_RED` | 3 | 35 | yes |
| `zgameoptions` | 3 | 15 | yes |
| `gameMan` | 2 | 30 | yes |
| `oCGame::s_bUseOldControls` | 2 | 22 | yes |
| `GFX_GREEN` | 2 | 19 | yes |
| `s_ListSortPool` | 2 | 16 | yes |
| `zCMusicSystem::s_musicSystemDisabled` | 2 | 7 | yes |
| `zCParticleFX::s_emitterPresetList` | 2 | 7 | yes |
| `oCNpc::game_mode` | 2 | 5 | yes |

### New Balance (`UNION_ABI`): the classes that it uses

| Class | functions | fields | uses |
|---|--:|--:|--:|
| `oCNpc` | 305 | 94 | 9423 |
| `oCAniCtrl_Human` | 51 | 138 | 1267 |
| `zCVob` | 50 | 19 | 4401 |
| `oCVisualFX` | 9 | 58 | 467 |
| `oCItem` | 27 | 26 | 1142 |
| `oCNpc_States` | 23 | 26 | 182 |
| `zCView` | 29 | 16 | 4028 |
| `zSTRING` | 31 | 0 | 62699 |
| `oCSpell` | 12 | 19 | 191 |
| `zCModel` | 22 | 7 | 1480 |
| `oCMag_Book` | 25 | 4 | 123 |
| `oCItemContainer` | 9 | 17 | 107 |
| `oCGame` | 10 | 15 | 724 |
| `zCWorld` | 12 | 12 | 543 |
| `zCParser` | 19 | 1 | 6902 |
| `oCNpcFocus` | 5 | 12 | 39 |
| `zCParticleEmitter` | 1 | 16 | 79 |
| `oCMobInter` | 7 | 10 | 26 |
| `zCAIPlayer` | 5 | 11 | 174 |
| `oCSpawnManager` | 12 | 3 | 90 |
| `zCAICamera` | 5 | 10 | 91 |
| `oCInformationManager` | 6 | 8 | 295 |
| `zCParticleFX` | 10 | 4 | 155 |
| `zTBBox3D` | 11 | 2 | 104 |
| `oCAIHuman` | 12 | 1 | 103 |
| `oCSavegameInfo` | 6 | 7 | 28 |
| `zCObject` | 8 | 4 | 1675 |
| `oCNpcInventory` | 9 | 3 | 211 |
| `zCPolyStrip` | 3 | 9 | 33 |
| `zCOption` | 11 | 0 | 1105 |
| `CGameManager` | 7 | 3 | 32 |
| `zCWaypoint` | 6 | 3 | 166 |
| `zCWayNet` | 7 | 2 | 90 |
| `zCModelAni` | 4 | 5 | 50 |
| `zCPar_Symbol` | 8 | 0 | 1428 |
| `oCMsgConversation` | 4 | 4 | 49 |
| `zFILE_FILE` | 2 | 6 | 16 |
| `oCRtnManager` | 8 | 0 | 28 |
| `zCMenuItem` | 4 | 4 | 23 |
| `zCVobSound` | 3 | 5 | 8 |

## Gothic

### What each plugin needs

`ready` of `all`: functions that the mod answers or runs already. `own code`: missing ones that could run as they are in the program.

| Plugin | functions | ready | own code | to write | hooks | places | fields |
|---|--:|--:|--:|--:|--:|--:|--:|
| DMUSIC8 | 21 | 7 | 3 | 11 | 0 | 3 | 0 |
| ENGINEFIXES | 48 | 7 | 12 | 29 | 6 | 68 | 21 |
| FIXSOUNDMANAGER | 5 | 3 | 0 | 2 | 0 | 0 | 0 |
| FREEAIM | 46 | 8 | 14 | 24 | 1 | 1 | 18 |
| GOTHIC1_FIX | 34 | 2 | 15 | 17 | 5 | 18 | 9 |
| HACKCHEST | 1 | 0 | 0 | 1 | 0 | 0 | 0 |
| IMPROVEWEAPONDAMAGEASSIGNMENT | 3 | 3 | 0 | 0 | 2 | 0 | 2 |
| MSAPISYNTHDIALOGS | 10 | 4 | 3 | 3 | 1 | 0 | 1 |
| SOUNDDIALOGFOCUS | 3 | 1 | 0 | 2 | 0 | 0 | 2 |
| SPLASHDAMAGE | 19 | 4 | 11 | 4 | 1 | 0 | 2 |
| UNFUCKEDFLYINGCREATURES | 6 | 4 | 1 | 1 | 0 | 0 | 5 |
| UNIONPLUGIN_ACROBATICSWITCH_V3 | 7 | 2 | 1 | 4 | 0 | 1 | 1 |
| UNION_ADV_INVENTORY | 97 | 48 | 24 | 25 | 2 | 0 | 53 |
| UNION_HOTBAR_1.0K | 66 | 39 | 10 | 17 | 0 | 53 | 17 |
| UNION_QUICKLOOT | 66 | 28 | 20 | 18 | 1 | 0 | 23 |
| UNION_TIMEDOVERLAYS | 12 | 7 | 2 | 3 | 0 | 4 | 4 |
| UNION_WISP_H | 48 | 16 | 13 | 19 | 0 | 24 | 10 |
| UNION_XP_BAR | 44 | 41 | 2 | 1 | 0 | 0 | 14 |
| ZBUGFIXES | 31 | 11 | 10 | 10 | 2 | 6 | 9 |
| ZFASTSAVELOADGAME | 10 | 2 | 4 | 4 | 2 | 1 | 1 |
| ZMARKITEMS | 35 | 23 | 7 | 5 | 3 | 0 | 14 |
| ZMISCUTILS | 53 | 16 | 16 | 21 | 1 | 0 | 25 |
| ZNOFRIENDLYFIRE | 13 | 9 | 4 | 0 | 0 | 2 | 0 |
| ZPARSEREXTENDER | 156 | 28 | 70 | 58 | 11 | 0 | 97 |
| ZTORCHCONTROL | 42 | 15 | 11 | 16 | 2 | 0 | 14 |
| ZUNIONUTILS | 52 | 16 | 19 | 17 | 12 | 38 | 50 |
| ZUTILITIES | 153 | 48 | 68 | 37 | 3 | 0 | 90 |
| ZVIEWEXTENDER | 76 | 25 | 33 | 18 | 7 | 0 | 50 |

### Fields of the objects

312 in all, the first 80. `NB`: New Balance (`UNION_ABI`) needs it too.

| Name | plugins | uses | writes | ready | NB |
|---|--:|--:|--:|:-:|:-:|
| `oCGame::singleStep` | 11 | 20 | 0 |  |  |
| `oCItem::amount` | 9 | 27 | 8 |  |  |
| `zCObject::objectName` | 9 | 24 | 21 |  |  |
| `zCView::childs` | 8 | 30 | 30 |  |  |
| `zCView::textLines` | 8 | 20 | 20 |  |  |
| `zCView::textMaxLength` | 8 | 10 | 10 |  |  |
| `zCView::posCurrent` | 7 | 36 | 36 |  |  |
| `zCView::posOpenClose` | 7 | 36 | 36 |  |  |
| `zCVob::bbox3D.maxs` | 7 | 20 | 12 |  |  |
| `zCVob::bbox3D.mins` | 7 | 18 | 12 |  |  |
| `zCOptionEntry::ccbList` | 5 | 39 | 39 |  |  |
| `zCOptionSection::entryList` | 5 | 33 | 7 |  |  |
| `oCNpc::attribute` | 5 | 19 | 1 | yes |  |
| `zCOptionEntry::varName` | 5 | 13 | 13 |  |  |
| `zCOptionEntry::varValue` | 5 | 13 | 13 |  |  |
| `zCOptionEntry::varValueTemp` | 5 | 13 | 13 |  |  |
| `zCObject::refCtr` | 5 | 10 | 9 |  |  |
| `zCVob::trafoObjToWorld` | 4 | 39 | 0 |  |  |
| `oCItem::instanz` | 4 | 16 | 0 |  |  |
| `zCVob::lightDirectionStat` | 4 | 12 | 12 |  |  |
| `zCVob::touchVobList` | 4 | 12 | 12 |  |  |
| `zCVob::vobLeafList` | 4 | 12 | 12 |  |  |
| `oCNpc::enemy` | 4 | 10 | 2 | yes |  |
| `oCNpcMessage::targetVobName` | 4 | 5 | 5 |  |  |
| `zCVob::type` | 4 | 5 | 0 |  |  |
| `oCNpc::interactMob` | 4 | 4 | 0 |  |  |
| `oCNpc::inventory2` | 3 | 22 | 0 | yes |  |
| `oCItem::mainflag` | 3 | 15 | 0 |  |  |
| `oCNpc::anictrl` | 3 | 14 | 0 |  |  |
| `oCNpc::focus_vob` | 3 | 11 | 0 |  |  |
| `oCNpc::interactItem` | 3 | 9 | 0 |  |  |
| `zCView::vsizey` | 3 | 7 | 0 | yes |  |
| `zCVob::homeWorld` | 3 | 6 | 0 |  |  |
| `oCNpc::aryDamageEffective` | 3 | 4 | 0 |  |  |
| `oCNpcInventory::packAbility` | 3 | 4 | 0 |  |  |
| `zCView::vsizex` | 3 | 4 | 0 | yes |  |
| `oCGame::pause_screen` | 3 | 3 | 0 |  |  |
| `oCItem::scemeName` | 3 | 3 | 2 |  |  |
| `oCMsgManipulate::name` | 3 | 3 | 3 |  |  |
| `oCMsgManipulate::slot` | 3 | 3 | 3 |  |  |
| `oCNpc::human_ai` | 3 | 3 | 0 |  |  |
| `zCBBox3DSorterBase::nodeList` | 2 | 10 | 8 |  |  |
| `zCWorld::globalVobTree` | 2 | 10 | 10 |  |  |
| `oCNpc::activeOverlays` | 2 | 9 | 0 |  |  |
| `zCWorld::traceRayReport.foundIntersection` | 2 | 9 | 6 |  |  |
| `oCInformationManager::DlgTrade` | 2 | 8 | 0 |  |  |
| `zCBBox3DSorterBase::handles` | 2 | 8 | 8 |  |  |
| `zCView::vposy` | 2 | 8 | 0 | yes |  |
| `zCWorld::zoneActiveList` | 2 | 8 | 8 |  |  |
| `zCWorld::zoneLastClassList` | 2 | 8 | 8 |  |  |
| `oCItem::cond_value` | 2 | 7 | 0 | yes |  |
| `oCNpc::guild` | 2 | 7 | 0 |  |  |
| `zCView::vposx` | 2 | 7 | 0 | yes |  |
| `oCViewDialogItemContainer::Value` | 2 | 6 | 2 |  |  |
| `zCBspTree::portalList` | 2 | 6 | 6 |  |  |
| `zCBspTree::renderLightList` | 2 | 6 | 6 |  |  |
| `zCBspTree::renderVobList` | 2 | 6 | 6 |  |  |
| `zCBspTree::sectorList` | 2 | 6 | 6 |  |  |
| `zCBspTree::vobFarPlane` | 2 | 6 | 6 |  |  |
| `zCWorld::activeVobList` | 2 | 6 | 6 |  |  |
| `zCWorld::perFrameCallbackList` | 2 | 6 | 6 |  |  |
| `zCWorld::traceRayReport.foundPolyNormal` | 2 | 6 | 6 |  |  |
| `zCWorld::traceRayTempIgnoreVobList` | 2 | 6 | 6 |  |  |
| `zCWorld::traceRayVobList` | 2 | 6 | 6 |  |  |
| `zCWorld::walkList` | 2 | 6 | 6 |  |  |
| `zCWorld::zoneGlobalList` | 2 | 6 | 6 |  |  |
| `oCInformationManager::Player` | 2 | 5 | 0 |  |  |
| `oCNpc::aiscriptvars` | 2 | 5 | 2 | yes |  |
| `zCBspTree::bspTreeMode` | 2 | 5 | 5 |  |  |
| `zCView::alpha` | 2 | 5 | 0 |  |  |
| `oCInformationManager::Npc` | 2 | 4 | 0 |  |  |
| `oCItem::cond_atr` | 2 | 4 | 0 | yes |  |
| `zCEventManager::messageList` | 2 | 4 | 0 |  |  |
| `zCRenderer::vid_xdim` | 2 | 4 | 0 |  |  |
| `oCGame::game_testmode` | 2 | 3 | 0 |  |  |
| `oCItem::damageTotal` | 2 | 3 | 0 |  |  |
| `oCItemContainer::selectedItem` | 2 | 3 | 0 |  |  |
| `oCMenuSavegame::m_selSlot` | 2 | 3 | 2 |  |  |
| `oCNpc::level` | 2 | 3 | 0 | yes |  |
| `oCNpc::trader` | 2 | 3 | 0 |  |  |

### Functions that are missing

539 in all, the first 80. `NB`: New Balance (`UNION_ABI`) needs it too.

| Name | plugins | uses | own code | NB |
|---|--:|--:|:-:|:-:|
| `zCMemPoolBase::Free` | 15 | 21 | yes |  |
| `zCObject::CheckInheritance` | 13 | 85 | yes |  |
| `zCObject::Release` | 11 | 80 |  |  |
| `oCItem::HasFlag` | 10 | 100 | yes |  |
| `zCPolygon::SetMapping` | 10 | 76 | yes |  |
| `zCPolygon::GetLightStatAtPos` | 9 | 69 |  |  |
| `zCClassDef::ObjectDeleted` | 8 | 52 | yes |  |
| `oCNpc::GetModel` | 8 | 27 |  |  |
| `zCClassDef::ObjectCreated` | 8 | 18 |  |  |
| `zCVob::GetPositionWorld` | 8 | 17 | yes |  |
| `zCVob::GetEM` | 7 | 16 |  |  |
| `oCNpcInventory::UnpackAllItems` | 7 | 13 |  |  |
| `oCNpcInventory::Insert` | 6 | 13 |  |  |
| `zCOption::GetEntryByName` | 6 | 6 |  |  |
| `zCOption::GetSectionByName` | 6 | 6 |  |  |
| `zCRnd_D3D::GetTexturePortableBinaryVersion` | 5 | 26 | yes |  |
| `zCOptionEntry::zCOptionEntry` | 5 | 13 | yes |  |
| `zCObject::zCObject` | 5 | 9 | yes |  |
| `zTBBox3D::zTBBox3D` | 5 | 8 | yes |  |
| `zCVob::SetPositionWorld` | 5 | 8 |  |  |
| `zCParser::GetSymbol` | 4 | 27 | yes |  |
| `zCVob::GetVisual` | 4 | 14 | yes |  |
| `oCNpc::GetFocusVob` | 4 | 9 | yes |  |
| `zCEventCore::`scalar deleting destructor'` | 4 | 8 |  |  |
| `operator new` | 4 | 8 | yes |  |
| `oCItem::RenderItem` | 4 | 7 |  |  |
| `oCNpc::GetAnictrl` | 4 | 7 | yes |  |
| `oCNpc::IsUnconscious` | 4 | 7 | yes |  |
| `oCNpcMessage::oCNpcMessage` | 4 | 5 | yes |  |
| `zCEventMessage::zCEventMessage` | 4 | 4 | yes |  |
| `oCNpc::GetVecNormalFromBBox` | 3 | 31 |  |  |
| `zCOption::WriteString` | 3 | 28 |  |  |
| `zCTexture::Load` | 3 | 25 |  |  |
| `oCNpc::GetFocusNpc` | 3 | 24 |  |  |
| `zCConsole::Register` | 3 | 17 | yes |  |
| `zCWorld::GetActiveSkyControler` | 3 | 8 | yes |  |
| `oCNpc::GetLeftHand` | 3 | 7 |  |  |
| `zCView::Printwin` | 3 | 7 |  |  |
| `zCWorld::AddVob` | 3 | 6 |  |  |
| `oCAIHuman::PC_ActionMove` | 3 | 6 |  |  |
| `zCCamera::Project` | 3 | 4 | yes |  |
| `oCNpc::IsInInv` | 3 | 4 |  |  |
| `oCNpc::RemoveFromInv` | 3 | 4 |  |  |
| `oCMag_Book::GetSelectedSpell` | 3 | 3 |  |  |
| `zCVob::zCVob` | 3 | 3 |  |  |
| `oCNpcFocus::IsInRange` | 3 | 3 | yes |  |
| `oCNpc::ApplyOverlay` | 3 | 3 |  |  |
| `oCNpc::PutInInv` | 3 | 3 |  |  |
| `oCWorld::CreateVob` | 3 | 3 |  |  |
| `zCParser::GetInstance` | 2 | 89 | yes |  |
| `zCParser::GetParameter` | 2 | 64 | yes |  |
| `zCInput::IsBinded` | 2 | 29 |  |  |
| `zCOption::InsertChangeHandler` | 2 | 15 |  |  |
| `oCVob::GetInstanceName` | 2 | 15 | yes |  |
| `zCModel::GetActiveAni` | 2 | 12 | yes |  |
| `zCParser::SetInstance` | 2 | 10 | yes |  |
| `oCViewDialogStealContainer::RemoveSelectedItem` | 2 | 10 |  |  |
| `oCNpc::GetEquippedArmor` | 2 | 9 |  |  |
| `zCModel::GetAniFromAniID` | 2 | 6 | yes |  |
| `oCAIHuman::PC_Turnings` | 2 | 6 |  |  |
| `oCItem::SetLightingSwell` | 2 | 6 | yes |  |
| `oCItem::GetDescription` | 2 | 6 | yes |  |
| `zCCamera::GetTransform` | 2 | 5 |  |  |
| `zCRenderer::DrawTile` | 2 | 5 |  |  |
| `zCVob::GetDistanceToVob` | 2 | 5 | yes |  |
| `zCWorld::GetBspTree` | 2 | 5 | yes |  |
| `oCNpc::UnequipItem` | 2 | 5 |  |  |
| `oCNpc::IsDead` | 2 | 5 | yes |  |
| `oCNpc::IsInInv` | 2 | 5 |  |  |
| `zCFont::GetFontData` | 2 | 5 | yes |  |
| `zCPar_SymbolTable::GetNumInList` | 2 | 5 | yes |  |
| `zMAT4::GetTranslation` | 2 | 4 | yes |  |
| `zTBBox3D::GetCenter` | 2 | 4 | yes |  |
| `zCMemPoolBase::Alloc` | 2 | 4 | yes |  |
| `zCModel::StartAni` | 2 | 4 |  |  |
| `zCVob::GetSectorNameVobIsIn` | 2 | 4 | yes |  |
| `zCBBox3DSorterBase::zTBoxSortHandle::~zTBoxSortHandle` | 2 | 4 |  |  |
| `oCGame::GetPortalRoomManager` | 2 | 4 | yes |  |
| `oCNpcInventory::SwitchToCategory` | 2 | 4 |  |  |
| `oCItem::CreateVisual` | 2 | 4 |  |  |

### Functions that are hooked

59 in all, the first 50. `NB`: New Balance (`UNION_ABI`) needs it too.

| Name | plugins | uses | NB |
|---|--:|--:|:-:|
| `oCSavegameManager::GetSlotDirName` | 5 | 6 |  |
| `zCArray<zTWedgeColl>::AllocDelta` | 2 | 2 |  |
| `oCItem::RenderItem` | 2 | 2 |  |
| `oCVisualFX::ProcessQueuedCollisions` | 1 | 4 |  |
| `vidGetFPSRate` | 1 | 4 |  |
| `zCCollisionDetector::DetectCollisions` | 1 | 4 |  |
| `oCItem::RenderItem` | 1 | 4 |  |
| `zCRenderer::GetCacheAlphaPolys` | 1 | 4 |  |
| `zCWorld::Render` | 1 | 2 |  |
| `oCItemContainer::TransferItem` | 1 | 2 |  |
| `oCNpcInventory::Insert` | 1 | 2 |  |
| `oCItem::MultiSlot` | 1 | 2 |  |
| `oCNpc::EquipItem` | 1 | 2 |  |
| `oCNpc::UnequipItem` | 1 | 2 |  |
| `oCNpc::GetWeapon` | 1 | 2 |  |
| `oCNpc::Equip` | 1 | 2 |  |
| `oCNpc::RemoveFromSlot` | 1 | 2 |  |
| `oCNpc::EV_DropVob` | 1 | 2 |  |
| `oCViewDialogTrade::OnTransferLeft` | 1 | 2 |  |
| `oCViewDialogTrade::OnTransferRight` | 1 | 2 |  |
| `zCCSSyncBlock::IsFinished` | 1 | 1 |  |
| `zCBuffer::GetPos` | 1 | 1 |  |
| `zCBuffer::GetSize` | 1 | 1 |  |
| `zFILE_FILE::SetPath` | 1 | 1 |  |
| `zFILE_FILE::SetDrive` | 1 | 1 |  |
| `zFILE_FILE::SetDir` | 1 | 1 |  |
| `zFILE_FILE::SetFilename` | 1 | 1 |  |
| `zFILE_FILE::SetExt` | 1 | 1 |  |
| `zFILE_FILE::SetFile` | 1 | 1 |  |
| `zFILE_FILE::DirStepInto` | 1 | 1 |  |
| `zFILE_FILE::FileMove` | 1 | 1 |  |
| `zFILE_FILE::FileCopy` | 1 | 1 |  |
| `zCOption::WriteString` | 1 | 1 |  |
| `zCOption::WriteString` | 1 | 1 |  |
| `zCInput::BindOption` | 1 | 1 |  |
| `zCInput_Win32::KeyPressed` | 1 | 1 |  |
| `zCInput_Win32::KeyToggled` | 1 | 1 |  |
| `sysEvent` | 1 | 1 |  |
| `zCAIPlayer::CheckEnoughSpaceMoveLeft` | 1 | 1 |  |
| `zMAT4::operator/=` | 1 | 1 |  |
| `zCVob::OnTrigger` | 1 | 1 |  |
| `zCWorld::LoadWorld` | 1 | 1 |  |
| `oCAniCtrl_Human::StartParadeEffects` | 1 | 1 |  |
| `oCItemContainer::GetNextContainerLeft` | 1 | 1 |  |
| `oCItemContainer::Draw` | 1 | 1 |  |
| `oCItemContainer::OpenPassive` | 1 | 1 |  |
| `oCMobInter::CallOnStateFunc` | 1 | 1 | yes |
| `oCNpc::CollectFocusVob` | 1 | 1 |  |
| `oCNpc::GetEquippedRangedWeapon` | 1 | 1 |  |
| `oCNpc::TurnToEnemy` | 1 | 1 |  |

### Variables

50 in all, the first 25. `NB`: New Balance (`UNION_ABI`) needs it too.

| Name | plugins | uses | NB |
|---|--:|--:|:-:|
| `oCNpc::player` | 20 | 382 |  |
| `zoptions` | 19 | 290 |  |
| `ogame` | 17 | 149 |  |
| `zrenderer` | 17 | 48 |  |
| `hWndApp` | 15 | 19 |  |
| `zSTRING::s_MemPool` | 15 | 17 |  |
| `zinput` | 14 | 145 |  |
| `zfactory` | 8 | 11 |  |
| `GFX_WHITE` | 5 | 7 |  |
| `oCNpcFocus::focus` | 4 | 14 |  |
| `zsound` | 3 | 21 |  |
| `parser` | 3 | 4 |  |
| `zgameoptions` | 2 | 9 |  |
| `zCConsole::cur_console` | 2 | 8 |  |
| `GFX_RED` | 2 | 7 |  |
| `s_ListSortPool` | 2 | 6 |  |
| `keybuffer` | 2 | 4 |  |
| `ztimer` | 2 | 3 |  |
| `oCNpc::dontArchiveThisNpc` | 2 | 3 |  |
| `s_TreePool` | 2 | 2 |  |
| `oCNpcFocus::focuslist` | 2 | 2 |  |
| `zerr` | 1 | 12 |  |
| `gameMan` | 1 | 11 |  |
| `zCParser::enableParsing` | 1 | 10 |  |
| `zMAT3::s_identity` | 1 | 7 |  |
