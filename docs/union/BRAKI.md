# Braki: czego wtyczkom i Kronikom brakuje w OpenGothic

Plik robi `tools/union/missing.py`, nie zmieniaj go ręcznie. Są tu tylko nazwy i adresy funkcji `Gothic2.exe` z gothic-api.

## Ile już jest

| Kto | Co | Razem | Jest | Brak | Gra robi to inaczej, zbędne lub odłożone |
|---|---|--:|--:|--:|--:|
| Kroniki (skrypty) | wywoływane funkcje | 133 | 70 | 44 | 19 |
| Kroniki (skrypty) | haki | 102 | 40 | 40 | 22 |
| UNION_ABI.DLL | wywoływane funkcje | 951 | 620 | 326 | 5 |
| UNION_ABI.DLL | haki | 319 | 116 | 191 | 12 |

## Wspólne miejsca

Funkcje, w które wpina się więcej niż jeden z nich.

| Funkcja | Kto i adres | Stan |
|---|---|---|
| `CGameManager::Read_Savegame` | Kroniki (skrypty) `0x42A040`; UNION_ABI.DLL `0x42A27E` | Kroniki (skrypty): jest; UNION_ABI.DLL: brak |
| `CGameManager::Write_Savegame` | Kroniki (skrypty) `0x42A2D0`; UNION_ABI.DLL `0x42A2D0`; UNION_ABI.DLL `0x42A5CC` | Kroniki (skrypty): jest; UNION_ABI.DLL: część |
| `oCAIArrow::ReportCollisionToAI` | Kroniki (skrypty) `0x6A1A0A`; UNION_ABI.DLL `0x6A1530`; UNION_ABI.DLL `0x6A1A16` | Kroniki (skrypty): brak; UNION_ABI.DLL: część |
| `oCAIHuman::ChangeCamModeBySituation` | Kroniki (skrypty) `0x69D415`; UNION_ABI.DLL `0x69CD60` | Kroniki (skrypty): brak; UNION_ABI.DLL: brak |
| `oCAniCtrl_Human::HitCombo` | Kroniki (skrypty) `0x6B0260`; UNION_ABI.DLL `0x6B0260` | Kroniki (skrypty): brak; UNION_ABI.DLL: jest |
| `oCGame::ChangeLevel` | Kroniki (skrypty) `0x6C7290`; Kroniki (skrypty) `0x6C7ACB`; UNION_ABI.DLL `0x6C752B` | Kroniki (skrypty): jest; UNION_ABI.DLL: brak |
| `oCGame::ConsoleEvalFunc` | Kroniki (skrypty) `0x6CFDF8`; UNION_ABI.DLL `0x6CE57D`; UNION_ABI.DLL `0x6CE5F6` | Kroniki (skrypty): jest; UNION_ABI.DLL: brak |
| `oCGame::UpdatePlayerStatus` | Kroniki (skrypty) `0x6C316B`; Kroniki (skrypty) `0x6C31D6`; Kroniki (skrypty) `0x6C356C`; UNION_ABI.DLL `0x6C3140` | Kroniki (skrypty): część; UNION_ABI.DLL: brak |
| `oCInformationManager::OnTradeBegin` | Kroniki (skrypty) `0x662E60`; UNION_ABI.DLL `0x662E60` | Kroniki (skrypty): brak; UNION_ABI.DLL: jest |
| `oCItem::GetStateEffectFunc` | Kroniki (skrypty) `0x712B8D`; UNION_ABI.DLL `0x712B80` | Kroniki (skrypty): brak; UNION_ABI.DLL: brak |
| `oCItem::RenderItem` | Kroniki (skrypty) `0x713AC0`; UNION_ABI.DLL `0x713AC0` | Kroniki (skrypty): brak; UNION_ABI.DLL: jest |
| `oCItemContainer::Draw` | Kroniki (skrypty) `0x707C99`; UNION_ABI.DLL `0x7076B0` | Kroniki (skrypty): brak; UNION_ABI.DLL: brak |
| `oCItemContainer::DrawItemInfo` | Kroniki (skrypty) `0x706E40`; UNION_ABI.DLL `0x706E40` | Kroniki (skrypty): jest; UNION_ABI.DLL: brak |
| `oCItemContainer::OpenPassive` | Kroniki (skrypty) `0x7086D0`; UNION_ABI.DLL `0x7086D0` | Kroniki (skrypty): działa inaczej; UNION_ABI.DLL: brak |
| `oCNpc::DoDie` | Kroniki (skrypty) `0x736898`; UNION_ABI.DLL `0x736760` | Kroniki (skrypty): brak; UNION_ABI.DLL: jest |
| `oCNpc::EV_AttackFinish` | Kroniki (skrypty) `0x751AF0`; UNION_ABI.DLL `0x752273` | Kroniki (skrypty): jest; UNION_ABI.DLL: brak |
| `oCNpc::OpenDeadNpc` | Kroniki (skrypty) `0x762996`; Kroniki (skrypty) `0x762A18`; UNION_ABI.DLL `0x762970` | Kroniki (skrypty): działa inaczej; UNION_ABI.DLL: jest |
| `oCNpc::PutInInv` | Kroniki (skrypty) `0x749393`; UNION_ABI.DLL `0x749350` | Kroniki (skrypty): brak; UNION_ABI.DLL: jest |
| `oCNpcContainer::CreateList` | Kroniki (skrypty) `0x70B6B5`; UNION_ABI.DLL `0x70B570` | Kroniki (skrypty): działa inaczej; UNION_ABI.DLL: brak |
| `oCNpcInventory::HandleEvent` | Kroniki (skrypty) `0x70F251`; UNION_ABI.DLL `0x70E040`; UNION_ABI.DLL `0x70ED7E` | Kroniki (skrypty): działa inaczej; UNION_ABI.DLL: brak |
| `oCNpcInventory::Insert` | Kroniki (skrypty) `0x70C8A8`; UNION_ABI.DLL `0x70C730` | Kroniki (skrypty): jest; UNION_ABI.DLL: brak |
| `oCViewDialogTrade::OnTransferRight` | Kroniki (skrypty) `0x68BBA6`; UNION_ABI.DLL `0x68BB10` | Kroniki (skrypty): brak; UNION_ABI.DLL: nic nie da |
| `oCNpc::ChangeAttribute` | Kroniki (skrypty) `0x72FF60`; UNION_ABI.DLL `0x72FF60` | Kroniki (skrypty): jest; UNION_ABI.DLL: jest |
| `oCNpc::CreateFallDamage` | Kroniki (skrypty) `0x681DA0`; UNION_ABI.DLL `0x681DA0` | Kroniki (skrypty): jest; UNION_ABI.DLL: jest |
| `oCNpc::DropUnconscious` | Kroniki (skrypty) `0x735FAB`; UNION_ABI.DLL `0x735EB0` | Kroniki (skrypty): jest; UNION_ABI.DLL: jest |
| `oCNpc::GetNextEnemy` | Kroniki (skrypty) `0x734F4D`; UNION_ABI.DLL `0x734E30` | Kroniki (skrypty): jest; UNION_ABI.DLL: jest |
| `oCNpc::OnDamage` | Kroniki (skrypty) `0x6660E0`; UNION_ABI.DLL `0x6660E0`; UNION_ABI.DLL `0x6665D1` | Kroniki (skrypty): jest; UNION_ABI.DLL: jest |
| `oCNpc::OnDamage_Script` | Kroniki (skrypty) `0x66E220`; UNION_ABI.DLL `0x66E220` | Kroniki (skrypty): jest; UNION_ABI.DLL: jest |
| `oCNpc::UnequipItem` | Kroniki (skrypty) `0x7326C0`; UNION_ABI.DLL `0x7326C0` | Kroniki (skrypty): jest; UNION_ABI.DLL: jest |
| `oCSavegameManager::SetAndWriteSavegame` | Kroniki (skrypty) `0x439105`; UNION_ABI.DLL `0x4390E0` | Kroniki (skrypty): jest; UNION_ABI.DLL: jest |

## Kroniki (skrypty): brakujące haki

### Obrażenia i walka (3)

| Funkcja | Adres | Skrypt |
|---|---|---|
| `oCAniCtrl_Human::HitCombo` | `0x6B0260` | _HOOK_OCNPC_EV_ATTACKFORWARD_HITCOMBO_NPC |
| `oCAIArrow::ReportCollisionToAI` | `0x6A1A0A` (+0x4DA) | ARROWCOLLISION_HOOK |
| `oCNpc::DoDie` | `0x736898` (+0x138) | OCNPC__DODIE_HOOK |

### Ekwipunek, przedmioty i handel (12)

| Funkcja | Adres | Skrypt |
|---|---|---|
| `oCItem::GetDescription` | `0x7120E0` | OCITEM__GETDESCRIPTION_HOOK |
| `oCItem::RenderItem` | `0x713AC0` | OCITEM__RENDERITEM_HOOK |
| `oCNpcInventory::UnpackItemsInCategory` | `0x710A20`, `0x710F4D` (+0x52D), `0x710F6C` (+0x54C) | OCNPCINVENTORY__UNPACKITEMSINCATEGORY_END_HOOK, OCNPCINVENTORY__UNPACKITEMSINCATEGORY_START_HOOK |
| `oCItem::GetStateEffectFunc` | `0x712B8D` (+0xD) | OCITEM__GETSTATEEFFECTFUNC_HOOK |
| `oCItem::InitByScript` | `0x711D8F` (+0x1BF) | OCITEM__INITBYSCRIPT_HOOK |
| `oCItemContainer::Draw` | `0x707C99` (+0x5E9) | OCITEMCONTAINER__DRAW_HOOK |
| `oCNpc::OpenDeadNpc` | `0x762996` (+0x26) | OCNPC__OPENDEADNPC_HOOK |
| `oCNpc::PutInInv` | `0x749393` (+0x43) | OCNPC__PUTININV_HOOK |
| `oCViewDialogTrade::OnTransferLeft` | `0x68B9D0` (+0x190) | TELEMETRY_ONTRADELEFTHOOK |
| `oCViewDialogTrade::OnTransferRight` | `0x68BBA6` (+0x96) | TELEMETRY_ONTRADERIGHTHOOK |

### Skrzynie, drzwi i inne moby (2)

| Funkcja | Adres | Skrypt |
|---|---|---|
| `oCMobLockable::Interact` | `0x724001` (+0x311) | BREAKLOCKPICKCHANCE_HOOK |
| `oCMobLockable::Unlock` | `0x724D41` (+0x2D1) | BREAKLOCKPICKCHANCE_HOOK |

### Dialogi, dziennik i dokumenty (4)

| Funkcja | Adres | Skrypt |
|---|---|---|
| `oCInformationManager::OnTradeBegin` | `0x662E60` | TRADECOUNTALLGOLD_ONTRADEBEGIN_HOOK |
| `oCMenu_Log::SetLogTopics` | `0x47BF90` | OCMENU_LOG__SETLOGTOPICS_HOOK |
| `zCViewDialogChoice::HandleEvent` | `0x68EBA0` | ZCVIEWDIALOGCHOICE__HANDLEEVENT_HOOK |
| `zCViewDialogChoice::StartSelection` | `0x68EF70` | CRAFTINGVIEW_RESET |

### AI, życie świata i cel (3)

| Funkcja | Adres | Skrypt |
|---|---|---|
| `oCNpc::DoShootArrow` | `0x7446B0` | DOSHOOTARROW_HOOK |
| `oCAIHuman::ChangeCamModeBySituation` | `0x69D415` (+0x6B5) | CATINV_DELAYMOBCAMERA |
| `oCNpc::EV_TakeVob` | `0x75355C` (+0x7C) | OCNPC__EV_TAKEVOB_HOOK |

### Zapis, wczytanie i przebieg gry (5)

| Funkcja | Adres | Skrypt |
|---|---|---|
| `oCGame::SetShowPlayerStatus` | `0x6C2D90` | STATUSBAROVERLAY_SETSHOW |
| `CGameManager::MenuEnabled` | `0x42AD3C` (+0x24C) | CGAMEMANAGER__MENUENABLED_HOOK |
| `oCGame::UpdatePlayerStatus` | `0x6C316B` (+0x2B), `0x6C356C` (+0x42C) | PLAYERSTATUSCONDITIONEND_HOOK, PLAYERSTATUSCONDITION_HOOK |
| `oCSavegameInfo::Archive` | `0x437E55` (+0x4E5) | PATCHSAVEGAMEVERSION_HOOK |

### Print, okna i menu (8)

| Funkcja | Adres | Skrypt |
|---|---|---|
| `oCMenu_Log::ScreenDone` | `0x47BDE0` | OCMENU_LOG__CLOSE_HOOK |
| `oCMenu_Log::ScreenInit` | `0x47B9B0` | OCMENU_LOG__SCREENINIT |
| `zCMenuItem::Hide` | `0x4E03A0` | MENUITEM_HIDE_HOOK |
| `zCMenuItem::Show` | `0x4E0360` | MENUITEM_SHOW_HOOK |
| `zCMenuItemList::DrawFront` | `0x4E6550` | ZCMENUITEMLIST__DRAWFRONT_HOOK |
| `zCMenuItemText::HandleEvent` | `0x4E3340` | ZCMENUITEMTEXT__HANDLEEVENT_HOOK |
| `zCView::SetTransparency` | `0x7A6060` | INVTRANSPARENCYHACK_HOOK |
| `zCViewStatusBar::SetValue` | `0x46F860` | STATUSBAROVERLAY_KEEPONTOP |

### Wnętrze starego silnika (3)

OpenGothic robi to po swojemu, rzadko warto.

| Funkcja | Adres | Skrypt |
|---|---|---|
| `oCLogScreen::Show` | `0x47F3E0` | OCMENU_LOG__SHOW_HOOK |
| `HandleResultString` | `0x43324C` (+0x38C), `0x4344A3` (+0x15E3) | HANDLERESULTSTRING_GODMODE_REPLACEHOOK, HANDLERESULTSTRING_MARVINMODE_REPLACEHOOK |

## UNION_ABI.DLL: brakujące haki

### Obrażenia i walka (12)

| Funkcja | Adres | Uwaga |
|---|---|---|
| `oCAniCtrl_Human::StartHitCombo` | `0x6B00C0` |  |
| `oCNpc::EV_DrawWeapon2` | `0x74D580` |  |
| `oCNpc::EV_RemoveWeapon1` | `0x74E4B0` |  |
| `oCNpc::GetCurrentFightMove` | `0x67CE70` |  |
| `oCNpc::SetWeaponMode2` | `0x738C60` |  |
| `oCVisualFX::ProcessQueuedCollisions` | `0x495830` |  |
| `oCVisualFX::ReportCollision` | `0x494E80` |  |
| `zCCollObjectCharacter::GetCollisionPoleYDims` | `0x550840` |  |
| `zCRigidBody::CollisionImpulseCenterStatic` | `0x5B60A0` |  |
| `zCVob::CollectCollisionContext_Vobs` | `0x61E870` |  |
| `oCAIArrow::ReportCollisionToAI` | `0x6A1A16` (+0x4E6) |  |
| `oCNpc::EV_AttackFinish` | `0x752273` (+0x783) |  |

### Czary i efekty (10)

| Funkcja | Adres | Uwaga |
|---|---|---|
| `oCAIHuman::MagicMode` | `0x472FD0` |  |
| `oCMag_Book::Register` | `0x475BB0` |  |
| `oCNpc::CopyTransformSpellInvariantValuesTo` | `0x73D3D0` |  |
| `oCVisualFX::CalcPFXMesh` | `0x499B60` |  |
| `oCVisualFX::Cast` | `0x493160` |  |
| `oCVisualFX::DoMovements` | `0x497550` |  |
| `oCVisualFX::EndEffect` | `0x494C80` |  |
| `oCVisualFX::InitEffect` | `0x4943E0` |  |
| `oCVisualFX::OnTick` | `0x499A20` |  |
| `oCVisualFX::SetByScript` | `0x48D4B0` |  |

### Ekwipunek, przedmioty i handel (18)

| Funkcja | Adres | Uwaga |
|---|---|---|
| `oCItem::GetStateEffectFunc` | `0x712B80` |  |
| `oCItemContainer::Draw` | `0x7076B0` |  |
| `oCItemContainer::DrawItemInfo` | `0x706E40` |  |
| `oCItemContainer::OpenPassive` | `0x7086D0` |  |
| `oCNpc::DropFromSlot` | `0x74A660` |  |
| `oCNpcContainer::CreateList` | `0x70B570` |  |
| `oCNpcInventory::CanCarry` | `0x70F4D0` |  |
| `oCNpcInventory::Close` | `0x70C2F0` |  |
| `oCNpcInventory::GetAmount` | `0x70C970` |  |
| `oCNpcInventory::GetPackedItemInfo` | `0x70F8F0` |  |
| `oCNpcInventory::HandleEvent` | `0x70E040`, `0x70ED7E` (+0xD3E) |  |
| `oCNpcInventory::Insert` | `0x70C730` |  |
| `oCNpcInventory::PackItemsInCategory` | `0x710040` |  |
| `oCItemContainer::~oCItemContainer` | `0x70630E` (+0x2E) |  |
| `oCNpcContainer::~oCNpcContainer` | `0x70B46B` (+0x6B) |  |
| `oCNpcInventory::~oCNpcInventory` | `0x70BD02` (+0x102) |  |
| `oCStealContainer::~oCStealContainer` | `0x70AC9B` (+0x6B) |  |

### Skrzynie, drzwi i inne moby (6)

| Funkcja | Adres | Uwaga |
|---|---|---|
| `oCMobInter::CanChangeState` | `0x71FCF7` (+0xB7) |  |
| `oCMobInter::CanInteractWith` | `0x72115B` (+0x21B), `0x7211EA` (+0x2AA) |  |
| `oCMobInter::HasUseWithItem` | `0x71DBBD` (+0x5D) |  |
| `oCMobInter::InterruptInteraction` | `0x720D91` (+0xB1) |  |
| `oCMobInter::StopInteraction` | `0x721E5C` (+0x23C) |  |

### Dialogi, dziennik i dokumenty (7)

| Funkcja | Adres | Uwaga |
|---|---|---|
| `oCDocumentManager::HandleEvent` | `0x65F450` |  |
| `oCDocumentManager::SetLevel` | `0x65F1D0` |  |
| `oCInfoManager::~oCInfoManager` | `0x702720` |  |
| `oCInformationManager::UpdateViewSettings` | `0x65F7E0` |  |
| `oCViewDocumentMap::SetLevel` | `0x68D610` |  |
| `oCViewDocumentMap::UpdatePosition` | `0x68D7B0` |  |
| `zCAICamera::StartDialogCam` | `0x4B20F0` |  |

### AI, życie świata i cel (53)

| Funkcja | Adres | Uwaga |
|---|---|---|
| `oCAIHuman::ChangeCamModeBySituation` | `0x69CD60` |  |
| `oCAIHuman::CheckFocusVob` | `0x69B7A0` |  |
| `oCAIHuman::CheckItemInteraction` | `0x6986B0` |  |
| `oCAIHuman::CheckMobInteraction` | `0x6982B0` |  |
| `oCAIHuman::PC_CheckSpecialStates` | `0x699510` |  |
| `oCAIHuman::PC_SlowMove` | `0x69A350` |  |
| `oCAIHuman::PC_Turnings` | `0x69A940` |  |
| `oCAniCtrl_Human::CheckFallStates` | `0x6B5810` |  |
| `oCAniCtrl_Human::CheckSpecialStates` | `0x6B4290` |  |
| `oCAniCtrl_Human::InitAllAnis` | `0x6A5BF0` |  |
| `oCAniCtrl_Human::InitAnimations` | `0x6A4010` |  |
| `oCAniCtrl_Human::SetActionMode` | `0x6B7410` |  |
| `oCAniCtrl_Human::StartFallDownAni` | `0x6B5220` |  |
| `oCAniCtrl_Human::_Forward` | `0x6B7900` |  |
| `oCMsgConversation::IsOverlay` | `0x76AB00` |  |
| `oCNpc::CollectFocusVob` | `0x733A10` |  |
| `oCNpc::EV_PlayAniSound` | `0x758050` |  |
| `oCNpc::EV_Strafe` | `0x683DE0` |  |
| `oCNpc::GetNearestValidVob` | `0x7344F0` |  |
| `oCNpc::InterpolateAim` | `0x752CC0` |  |
| `oCNpc::Turn` | `0x683000` |  |
| `oCNpc::TurnToEnemy` | `0x737CD0` |  |
| `zCAICamera::AI_Normal` | `0x4A4370` |  |
| `zCAICamera::CheckKeys` | `0x4A45C0` |  |
| `zCAICamera::SetMode` | `0x4A09C0` |  |
| `zCAICamera::SetTarget` | `0x4A1120` |  |
| `zCAIPlayer::CheckFloorSliding` | `0x50D4D0` |  |
| `zCAIPlayer::CheckPhysics` | `0x50DC40` |  |
| `zCAIPlayer::PropagateCollObjectStates` | `0x50E180` |  |
| `zCAIPlayer::UpdateEffects` | `0x50E990` |  |
| `zCEventManager::ShowList` | `0x787C50` |  |
| `zCWayNet::GetWaypoint` | `0x7B0330` |  |
| `zCWayNet::Unarchive` | `0x7B2200` |  |
| `HandleFocusLoose` | `0x503770` (+0x140) |  |
| `oCMsgState::operator delete` | `0x6E20D0` (+0x20), `0x6E3DF0` (+0x1D40), `0x6E7B60` (+0x5AB0), `0x6FAD05` (+0x18C55) |  |
| `oCNpc::CleanUp` | `0x72E492` (+0x82) |  |
| `oCNpc::EV_CreateInteractItem` | `0x754B07` (+0x277) |  |
| `oCNpc::EV_DestroyInteractItem` | `0x754B77` (+0x37) |  |
| `oCNpc::EV_ExchangeInteractItem` | `0x754848` (+0x158) |  |
| `oCNpc::EV_InsertInteractItem` | `0x75465C` (+0x17C) |  |
| `oCNpc::EV_PlaceInteractItem` | `0x755064` (+0x44), `0x7550C6` (+0xA6) |  |
| `oCNpc::EV_UseItemToState` | `0x755BB3` (+0x2C3), `0x755C36` (+0x346) |  |
| `oCNpc::EV_UseMobWithItem` | `0x7544C4` (+0x34) |  |
| `oCNpc::Interrupt` | `0x735C0C` (+0x15C) |  |
| `oCNpc::OnMessage` | `0x74C5CA` (+0x15AA) |  |
| `oCNpc::PerceptionCheck` | `0x75E164` (+0x434) |  |
| `oCNpc::ThisVobRemovedFromWorld` | `0x73E209` (+0x99) |  |
| `oCSpawnManager::CheckInsertNpcs` | `0x777C5D` (+0x7D) |  |

### Zapis, wczytanie i przebieg gry (16)

| Funkcja | Adres | Uwaga |
|---|---|---|
| `CGameManager::HandleCancelKey` | `0x42A700` |  |
| `CGameManager::PreMenu` | `0x427090` |  |
| `oCGame::Init` | `0x6C1060` |  |
| `oCGame::RefreshNpcs` | `0x6CB5F0` |  |
| `oCGame::UpdatePlayerStatus` | `0x6C3140` |  |
| `oCWorld::InsertInLists` | `0x7808B0` |  |
| `oCWorld::Unarchive` | `0x77F860` |  |
| `zCArchiverBinSafe::GetClassDefByString` | `0x51F030` |  |
| `zCArchiverGeneric::GetClassDefByString` | `0x525BC0` |  |
| `CGameManager::Menu` | `0x429BF5` (+0x925) |  |
| `CGameManager::Read_Savegame` | `0x42A27E` (+0x23E) |  |
| `CGameManager::Write_Savegame` | `0x42A5CC` (+0x2FC) |  |
| `oCGame::ChangeLevel` | `0x6C752B` (+0x29B) |  |
| `oCGame::ConsoleEvalFunc` | `0x6CE57D` (+0x24DD), `0x6CE5F6` (+0x2556) |  |
| `oCGame::LoadParserFile` | `0x6C4C57` (+0x77) |  |

### Print, okna i menu (14)

| Funkcja | Adres | Uwaga |
|---|---|---|
| `Game_InitConsole` | `0x6D01F0` |  |
| `Game_OpenConsole` | `0x6D2090` |  |
| `oCViewStatusBar::SetMaxRange` | `0x43DBA0` |  |
| `zCConsole::Show` | `0x783460` |  |
| `zCInput_Win32::SetState` | `0x4D4E00` |  |
| `zCMenu::Enter` | `0x4DB780` |  |
| `zCMenu::Render` | `0x4DDC20` |  |
| `zCMenu::ScreenInit` | `0x4DCDE0` |  |
| `zCMenuItem::UpdateFX` | `0x4E1A60` |  |
| `zCModel::PrintStatus` | `0x580E90` |  |
| `zCOption::Load` | `0x4607B0` |  |
| `zCViewDraw::Draw` | `0x6901F0` |  |
| `zCViewProgressBar::HandleChange` | `0x46F190` |  |
| `zCViewProgressBar::zCViewProgressBar` | `0x46E9D0` |  |

### Dźwięk i muzyka (10)

OpenGothic robi to po swojemu, rzadko warto.

| Funkcja | Adres | Uwaga |
|---|---|---|
| `zCActiveSnd::UpdateSoundsByFrame` | `0x4F759A` (+0x5A) |  |
| `zCSndFX_MSS::SetDefaultProperties` | `0x4F5997` (+0x27) |  |
| `zCSndSys_MSS::PlaySound` | `0x4EF87C` (+0xCC), `0x4EF89A` (+0xEA), `0x4F0C3A` (+0xCA), `0x4F0C58` (+0xE8) |  |
| `zCSndSys_MSS::PlaySound3D` | `0x4F138C` (+0x29C), `0x4F13AA` (+0x2BA) |  |
| `zCSndSys_MSS::PlaySound3DAmbient` | `0x4F1D59` (+0x249), `0x4F1D77` (+0x267) |  |

### Wnętrze starego silnika (45)

OpenGothic robi to po swojemu, rzadko warto.

| Funkcja | Adres | Uwaga |
|---|---|---|
| `oCEmitterKey::ParseStrings` | `0x489370` |  |
| `oCRtnManager::CheckRoutines` | `0x7756C0` |  |
| `zCCollObjectCharacter::FindFloorWaterCeiling` | `0x550E20` |  |
| `zCModel::GetProgressPercent` | `0x57F340` |  |
| `zCModel::SetupLowestLOD` | `0x5792F0` |  |
| `zCPolygon::ClipToFrustum` | `0x5B7B20` |  |
| `zCResourceManager::Evict` | `0x5DD580` |  |
| `zCVob::EndMovement` | `0x61E0D0` |  |
| `zCWorld::AddVob` | `0x624810` |  |
| `zERROR::Report` | `0x44C8D0` |  |
| `_ValidateExecute` | `0x82F208` (+0x52EF7), `0x8300D0` (+0x53DBF), `0x830120` (+0x53E0F), `0x830188` (+0x53E77) i 28 dalszych |  |
| ``eh vector constructor iterator'` | `0x7D2F98` (+0x212E), `0x7D4340` (+0x34D6) |  |
| `zSTRING::Init` | `0x6DF840` (+0x5CC0) |  |

## Kroniki (skrypty): brakujące funkcje

### Obrażenia i walka (4)

| Funkcja | Adres | Skrypt |
|---|---|---|
| `oCAniCtrl_Human::IsInCombo` | `0x6B1430` | OCANICTRL_HUMAN_ISINCOMBO |
| `oCAniCtrl_Human::SetFightAnis` | `0x6AAA40` | FIXAIMANIMS |
| `oCNpc::DropUnconscious` | `0x735EB0` | NPC_DROPUNCONSCIOUS |
| `oCNpc::GetWeaponMode` | `0x738C40` | OCNPC_GETWEAPONMODE |

### Czary i efekty (1)

| Funkcja | Adres | Skrypt |
|---|---|---|
| `oCSpell::EndTimedEffect` | `0x486E10` | OCSPELL__ENDTIMEDEFFECT |

### Ekwipunek, przedmioty i handel (1)

| Funkcja | Adres | Skrypt |
|---|---|---|
| `zCActiveSnd::RemoveSoundByVobSlot` | `0x4F7440` | STOPALLSOUNDSBYNPCSLOT |

### Dialogi, dziennik i dokumenty (2)

| Funkcja | Adres | Skrypt |
|---|---|---|
| `oCDocumentManager::GetNextAvailableID` | `0x65F3B0` | OCDOCUMENTMANAGER__GETNEXTAVAILABLEID |
| `oCDocumentManager::HandleEvent` | `0x65F450` | OCDOCUMENTMANAGER__HANDLEEVENT |

### AI, życie świata i cel (2)

| Funkcja | Adres | Skrypt |
|---|---|---|
| `oCNpc::AddEffect` | `0x759530` | NPC_ADDEFFECT |
| `oCNpc::RemoveEffect` | `0x7597D0` | NPC_REMOVEEFFECT |

### Zapis, wczytanie i przebieg gry (2)

| Funkcja | Adres | Skrypt |
|---|---|---|
| `oCGame::Pause` | `0x6C8AD0` | STARTMENUS |
| `oCGame::Unpause` | `0x6C8D50` | STARTMENUS |

### Print, okna i menu (23)

| Funkcja | Adres | Skrypt |
|---|---|---|
| `zCMenu::Create` | `0x4DABE0` | STARTMENUS |
| `zCMenu::Release` | `0x4DAB80` | STARTMENUS |
| `zCMenu::Run` | `0x4DB9A0` | STARTMENUS |
| `zCMenuItem::GetIsDisabled` | `0x4E1DF0` | ZCMENUITEM__UPDATEFX_REPLACEFUNC |
| `zCMenuItem::Hide` | `0x4E03A0` | ZCMENUITEM__HIDE |
| `zCMenuItem::Show` | `0x4E0360` | ZCMENUITEM__SHOW |
| `zCMenuItem::UpdateSize` | `0x4E1200` | ZCMENUITEM__UPDATEFX_REPLACEFUNC |
| `zCMenuItemList::DeleteContent` | `0x4E5EC0` | ZCMENUITEMLIST__DELETECONTENT |
| `zCMenuItemList::DrawFront` | `0x4E6550` | ZCMENUITEMLIST__DRAWFRONT |
| `zCMenuItemList::Hide` | `0x4E5E80` | ZCMENUITEMLIST__HIDE |
| `zCMenuItemList::InsertEnd` | `0x4E5F10` | ZCMENUITEMLIST__INSERTEND |
| `zCMenuItemList::JumpToNextEntry` | `0x4E6C60` | ZCMENUITEMLIST__JUMPTONEXTENTRY |
| `zCMenuItemList::JumpToPrevEntry` | `0x4E6C80` | ZCMENUITEMLIST__JUMPTOPREVENTRY |
| `zCMenuItemList::ShowContent` | `0x4E6AB0` | ZCMENUITEMLIST__SHOWCONTENT |
| `zCMenuItemText::DrawFront` | `0x4E2810` | ZCMENUITEMTEXT__DRAWFRONT |
| `zCMenuItemText::SetText` | `0x4E34F0` | ZCMENUITEMTEXT_SETTEXT |
| `zCOption::Parm` | `0x465270` | ZCOPTION__PARM |
| `zCView::Blit` | `0x7A63C0` | CATINV_DRAWCATEGORY |
| `zCView::InsertItem` | `0x7ABAD0` | CATINV_DRAWCATEGORY |
| `zCView::RemoveItem` | `0x7ABD10` | CATINV_DRAWCATEGORY |
| `zCView::SetAlphaBlendFunc` | `0x7A6070` | CATINV_DRAWCATEGORY |
| `zCView::SetFont` | `0x7A98F0` | ZCMENUITEM__UPDATEFX_REPLACEFUNC |
| `zCView::SetTransparency` | `0x7A6060` | CATINV_DRAWCATEGORY |

### Wnętrze starego silnika (9)

OpenGothic robi to po swojemu, rzadko warto.

| Funkcja | Adres | Skrypt |
|---|---|---|
| `oCMOB::GetModel` | `0x71BEE0` | OCMOB_GETMODEL |
| `zCMorphMesh::StartAnimation` | `0x5A2E10` | MORPHMESH_STARTANIMATION |
| `zCMorphMesh::StopAnimation` | `0x5A2ED0` | MORPHMESH_STOPANIMATION |
| `zCRenderer::DrawTile` | `0x5D3CF0` | ZCRENDERER_DRAWTILE |
| `zCRnd_D3D::DrawLine` | `0x64D8E0` | ZRND_D3D_DRAWLINE |
| `zCSkyControler_Outdoor::SetRainFXWeight` | `0x5EB230` | STARTRAINNOW |
| `zCVisual::LoadVisual` | `0x606AD0` | ZCVISUAL_LOADVISUAL |
| `zCVob::GetVisual` | `0x616B20` | ZCVOB_GETVISUAL |
| `zCVob::SetCollDet` | `0x6D0000` | ZCVOB_SETCOLL |

## UNION_ABI.DLL: brakujące funkcje

### Obrażenia i walka (27)

| Funkcja | Adres | Uwaga |
|---|---|---|
| `oCAIArrow::ClearUsedVobs` | `0x6A1030` | 1x |
| `oCAIArrow::SetTarget` | `0x6A0FF0` | 1x |
| `oCAIArrowBase::ClearIgnoreCDVob` | `0x6A03B0` | 1x |
| `oCAIArrowBase::CreateTrail` | `0x6A0420` | 2x |
| `oCAIHuman::StartFlyDamage` | `0x69D940` | 1x |
| `oCAniCtrl_Human::CheckMeleeWeaponHitsLevel` | `0x6B0CD0` | 4x |
| `oCAniCtrl_Human::CorrectFightPosition` | `0x6AAB80` | 1x |
| `oCAniCtrl_Human::GetWeaponHitString` | `0x6AEEF0` | 4x |
| `oCAniCtrl_Human::InitFightAnis` | `0x6AA0B0` | 1x |
| `oCAniCtrl_Human::RemoveWeapon2` | `0x6B33B0` | 1x |
| `oCAniCtrl_Human::ShowWeaponTrail` | `0x6AFE70` | 1x |
| `oCNpc::AssessRemoveWeapon_S` | `0x75C440` | 1x |
| `oCNpc::EV_AttackBow` | `0x67F7E0` | 1x |
| `oCNpc::EV_AttackFinish` | `0x751AF0` | 1x |
| `oCNpc::EV_ChooseWeapon` | `0x74E980` | 1x |
| `oCNpc::EV_DamageOnce` | `0x664660` | 1x |
| `oCNpc::EV_DrawWeapon2` | `0x74D580` | 2x |
| `oCNpc::EV_EquipBestWeapon` | `0x74EF10` | 1x |
| `oCNpc::EV_ForceRemoveWeapon` | `0x74EC40` | 2x |
| `oCNpc::EV_RemoveWeapon1` | `0x74E4B0` | 2x |
| `oCNpc::EV_UnequipWeapons` | `0x74F130` | 2x |
| `oCNpc::GetCurrentFightMove` | `0x67CE70` | 1x |
| `oCNpc::GetNextWeaponMode` | `0x739A30` | 1x |
| `oCNpc::GotoFightPosition` | `0x67FFC0` | 1x |
| `oCNpc::oSDamageDescriptor::Release` | `0x664170` | 3x |
| `oCNpc::oSDamageDescriptor::SetFXHit` | `0x664210` | 16x |
| `zCSoundManager::StartAttackSound` | `0x5ED8A0` | 1x |

### Czary i efekty (38)

| Funkcja | Adres | Uwaga |
|---|---|---|
| `oCAIHuman::MagicCheckSpellStates` | `0x472770` | 1x |
| `oCAIHuman::MagicInvestSpell` | `0x472160` | 2x |
| `oCMagFrontier::DisposeShootFX` | `0x4751A0` | 1x |
| `oCMagFrontier::DisposeWarningFX` | `0x474E70` | 1x |
| `oCMagFrontier::~oCMagFrontier` | `0x4736C0` | 1x |
| `oCMag_Book::Close` | `0x477270` | 2x |
| `oCMag_Book::CreateNewSpell` | `0x475E50` | 2x |
| `oCMag_Book::DeRegister` | `0x475CC0` | 7x |
| `oCMag_Book::GetSelectedSpell` | `0x477780` | 51x |
| `oCMag_Book::KillSelectedSpell` | `0x477A90` | 1x |
| `oCMag_Book::Left` | `0x477FC0` | 1x |
| `oCMag_Book::Open` | `0x476F60` | 1x |
| `oCMag_Book::Register` | `0x475BB0` | 3x |
| `oCMag_Book::Right` | `0x478020` | 1x |
| `oCMag_Book::SetFrontSpell` | `0x4789C0` | 4x |
| `oCMag_Book::SetShowHandSymbol` | `0x478FD0` | 1x |
| `oCMag_Book::StartCastEffect` | `0x476E60` | 1x |
| `oCMag_Book::StartInvestEffect` | `0x4766B0` | 1x |
| `oCMag_Book::StopSelectedSpell` | `0x477910` | 1x |
| `oCNpc::CloseSpellBook` | `0x73E9E0` | 2x |
| `oCNpc::CopyTransformSpellInvariantValuesTo` | `0x73D3D0` | 2x |
| `oCNpc::DestroySpellBook` | `0x75F0C0` | 1x |
| `oCNpc::GetActiveSpellLevel` | `0x73CFE0` | 1x |
| `oCNpc::GetActiveSpellNr` | `0x73CF60` | 3x |
| `oCNpc::KillActiveSpells` | `0x73D2B0` | 2x |
| `oCNpc::OpenSpellBook` | `0x73E990` | 1x |
| `oCNpc::ReadySpell` | `0x6802E0` | 1x |
| `oCNpc::UnreadySpell` | `0x680480` | 1x |
| `oCSpell::CreateEffect` | `0x4842E0` | 1x |
| `oCSpell::IsValidTarget` | `0x4861D0` | 1x |
| `oCVisualFX::CreateInvestFX` | `0x491510` | 1x |
| `oCVisualFX::InitInvestFX` | `0x491690` | 1x |
| `oCVisualFX::ReleasePFXMesh` | `0x499D10` | 1x |
| `oCVisualFX::_CreateNewInstance` | `0x49A230` | 1x |
| `oCVisualFX::oCVisualFX` | `0x489AA0` | 1x |
| `zCParticleFX::SetAndStartEmitter` | `0x5AED40`, `0x5AED70` | 16x, 29x |
| `zCParticleFX::SetEmitter` | `0x5ADFE0` | 7x |

### Ekwipunek, przedmioty i handel (23)

| Funkcja | Adres | Uwaga |
|---|---|---|
| `TNpcSlot::ClearVob` | `0x72C910` | 1x |
| `oCItem::RemoveEffect` | `0x712C00` | 9x |
| `oCItemContainer::ActivateNextContainer` | `0x70A150` | 2x |
| `oCItemContainer::GetNextContainerLeft` | `0x704BC0` | 9x |
| `oCItemContainer::GetNextContainerRight` | `0x704C60` | 2x |
| `oCItemContainer::Insert` | `0x709360` | 1x |
| `oCItemContainer::RemoveCurrencyItem` | `0x704B50` | 1x |
| `oCNpc::CloseDeadNpc` | `0x762B40` | 2x |
| `oCNpc::DeleteInvSlot` | `0x7499E0` | 1x |
| `oCNpc::EV_EquipArmor` | `0x74F3A0` | 1x |
| `oCNpc::EV_EquipBestArmor` | `0x74F020` | 1x |
| `oCNpc::EV_UnequipArmor` | `0x74F2F0` | 2x |
| `oCNpc::EquipBestArmor` | `0x74F0B0` | 1x |
| `oCNpc::OpenInventory` | `0x762250` | 2x |
| `oCNpc::PutInSlot` | `0x749D80` | 3x |
| `oCNpc::RemoveFromAllSlots` | `0x74A230` | 1x |
| `oCNpc::RemoveFromSlot` | `0x74A340` | 5x |
| `oCNpcInventory::ClearInventory` | `0x70BDB0` | 7x |
| `oCNpcInventory::CreateFromPackString` | `0x70F860` | 2x |
| `oCViewDialogInventory::InsertItem` | `0x6891E0` | 2x |
| `oCViewDialogStealContainer::GetSelectedItem` | `0x68A400` | 1x |
| `oCViewDialogStealContainer::InsertItem` | `0x68A500` | 1x |
| `oCViewDialogStealContainer::RemoveSelectedItem` | `0x68A440` | 1x |

### Skrzynie, drzwi i inne moby (5)

| Funkcja | Adres | Uwaga |
|---|---|---|
| `oCMobInter::ScanIdealPositions` | `0x71DC30` | 3x |
| `oCMobInter::SendStateChange` | `0x71ED90` | 1x |
| `oCMobInter::SetMobBodyState` | `0x71D610` | 1x |
| `oCMobInter::StartTransitionAniNpc` | `0x720150` | 1x |
| `zCMover::SetToKeyframe` | `0x612090` | 1x |

### Dialogi, dziennik i dokumenty (12)

| Funkcja | Adres | Uwaga |
|---|---|---|
| `oCDocumentManager::GetDocumentManager` | `0x65EA40` | 3x |
| `oCInfoManager::GetInformation` | `0x7027B0` | 1x |
| `oCInformationManager::Exit` | `0x661240` | 3x |
| `oCInformationManager::OnExit` | `0x6630D0` | 1x |
| `oCInformationManager::OnTermination` | `0x6631A0` | 4x |
| `oCInformationManager::Update` | `0x660BB0` | 1x |
| `oCNpc::EV_Output` | `0x7576F0` | 1x |
| `oCNpc::EV_OutputSVM` | `0x7571F0` | 1x |
| `oCNpc::EV_OutputSVM_Overlay` | `0x756A60` | 1x |
| `oCNpc::GetTalkingWithMessage` | `0x6BCFB0` | 1x |
| `oCNpc::StartDialogAni` | `0x757DE0` | 1x |
| `oCViewDocument::SetTexture` | `0x68CD30` | 1x |

### AI, życie świata i cel (143)

| Funkcja | Adres | Uwaga |
|---|---|---|
| `oCAIHuman::PC_Strafe` | `0x69AC80` | 2x |
| `oCAIHuman::PC_Turn` | `0x699DD0` | 4x |
| `oCAIHuman::PC_Turnings` | `0x69A940` | 19x |
| `oCAIHuman::Pressed` | `0x695540` | 45x |
| `oCAIHuman::SetSprintMode` | `0x69B570` | 1x |
| `oCAIHuman::Toggled` | `0x695560` | 6x |
| `oCAniCtrl_Human::CheckHitTarget` | `0x6B05C0` | 1x |
| `oCAniCtrl_Human::CreateHit` | `0x6B0830` | 11x |
| `oCAniCtrl_Human::DetectChasm` | `0x6B6A90` | 1x |
| `oCAniCtrl_Human::HackNPCToSwim` | `0x6B5500` | 1x |
| `oCAniCtrl_Human::HitInterrupt` | `0x6B11A0` | 1x |
| `oCAniCtrl_Human::InterpolateCombineAni` | `0x6B6170` | 1x |
| `oCAniCtrl_Human::JumpForward` | `0x6B21E0` | 1x |
| `oCAniCtrl_Human::PC_GoBackward` | `0x6B1DC0` | 1x |
| `oCAniCtrl_Human::PC_GoForward` | `0x6B1D70` | 1x |
| `oCAniCtrl_Human::SearchStandAni` | `0x6A4D20` | 11x |
| `oCAniCtrl_Human::SetActionMode` | `0x6B7410` | 1x |
| `oCAniCtrl_Human::SetLookAtTarget` | `0x6B6490` | 2x |
| `oCAniCtrl_Human::SetScriptValues` | `0x6A5110` | 1x |
| `oCAniCtrl_Human::SetWalkMode` | `0x6A9820` | 11x |
| `oCAniCtrl_Human::StartAni` | `0x6A3DC0` | 5x |
| `oCAniCtrl_Human::StartCombineAni` | `0x6B67F0`, `0x6B6930` | 1x |
| `oCAniCtrl_Human::StopLookAtTarget` | `0x6B6640` | 1x |
| `oCAniCtrl_Human::WallInFront` | `0x6AEBF0` | 1x |
| `oCAniCtrl_Human::_Stand` | `0x6B7490` | 4x |
| `oCGuilds::GetAttitude` | `0x700D40` | 1x |
| `oCNpc::AddEffect` | `0x759530` | 1x |
| `oCNpc::AssessFakeGuild_S` | `0x75D220` | 2x |
| `oCNpc::AssessThreat_S` | `0x75C060` | 2x |
| `oCNpc::CallScript` | `0x756200` | 1x |
| `oCNpc::CanJumpBack` | `0x6888D0` | 1x |
| `oCNpc::CanStrafe` | `0x688670` | 2x |
| `oCNpc::CheckUnconscious` | `0x736230` | 1x |
| `oCNpc::ClearPerceptionLists` | `0x75D640` | 3x |
| `oCNpc::CloseSteal` | `0x762950` | 2x |
| `oCNpc::CloseTradeContainer` | `0x6BD770` | 1x |
| `oCNpc::CollectFocusVob` | `0x733A10` | 4x |
| `oCNpc::DeleteHumanAI` | `0x72F650` | 1x |
| `oCNpc::DisplayCannotUse` | `0x731CB0` | 2x |
| `oCNpc::EV_AimAt` | `0x752F40` | 2x |
| `oCNpc::EV_AlignToFP` | `0x683230` | 1x |
| `oCNpc::EV_Ask` | `0x6BCCA0` | 1x |
| `oCNpc::EV_CallScript` | `0x756220` | 1x |
| `oCNpc::EV_CanSeeNpc` | `0x683480` | 1x |
| `oCNpc::EV_CreateInteractItem` | `0x754890` | 1x |
| `oCNpc::EV_Cutscene` | `0x75A3C0` | 1x |
| `oCNpc::EV_DoState` | `0x756600` | 1x |
| `oCNpc::EV_Dodge` | `0x685290` | 1x |
| `oCNpc::EV_Drink` | `0x7531C0` | 1x |
| `oCNpc::EV_DropMob` | `0x754130` | 1x |
| `oCNpc::EV_DropVob` | `0x7538C0` | 1x |
| `oCNpc::EV_Exchange` | `0x753E30` | 1x |
| `oCNpc::EV_GoRoute` | `0x6834D0` | 1x |
| `oCNpc::EV_GotoFP` | `0x685700` | 1x |
| `oCNpc::EV_GotoPos` | `0x6854C0` | 1x |
| `oCNpc::EV_Jump` | `0x683C20` | 1x |
| `oCNpc::EV_LookAt` | `0x759A40` | 1x |
| `oCNpc::EV_PlaceInteractItem` | `0x755020` | 1x |
| `oCNpc::EV_PlayAniFace` | `0x757CE0` | 1x |
| `oCNpc::EV_PlayAniSound` | `0x758050` | 1x |
| `oCNpc::EV_PointAt` | `0x759F40` | 1x |
| `oCNpc::EV_PrintScreen` | `0x759270` | 1x |
| `oCNpc::EV_ProcessInfos` | `0x75A680` | 1x |
| `oCNpc::EV_QuickLook` | `0x75A130` | 1x |
| `oCNpc::EV_RemoveInteractItem` | `0x754880` | 1x |
| `oCNpc::EV_SetWalkMode` | `0x6859F0` | 1x |
| `oCNpc::EV_SndPlay` | `0x7590A0` | 1x |
| `oCNpc::EV_StartFX` | `0x7598F0` | 1x |
| `oCNpc::EV_StopAim` | `0x752F20` | 1x |
| `oCNpc::EV_StopFX` | `0x759910` | 1x |
| `oCNpc::EV_StopLookAt` | `0x759E80` | 1x |
| `oCNpc::EV_StopPointAt` | `0x75A0E0` | 1x |
| `oCNpc::EV_StopProcessInfos` | `0x75A660` | 1x |
| `oCNpc::EV_Strafe` | `0x683DE0` | 1x |
| `oCNpc::EV_TakeMob` | `0x7541F0` | 1x |
| `oCNpc::EV_TakeVob` | `0x7534E0` | 1x |
| `oCNpc::EV_ThrowVob` | `0x753BB0` | 1x |
| `oCNpc::EV_Turn` | `0x685DE0` | 1x |
| `oCNpc::EV_TurnAway` | `0x685EC0` | 1x |
| `oCNpc::EV_TurnToPos` | `0x686070` | 1x |
| `oCNpc::EV_TurnToVob` | `0x686160` | 1x |
| `oCNpc::EV_UseItem` | `0x755620` | 1x |
| `oCNpc::EV_UseMob` | `0x754290` | 1x |
| `oCNpc::EV_UseMobWithItem` | `0x754490` | 1x |
| `oCNpc::EV_Wait` | `0x756820` | 1x |
| `oCNpc::EV_WaitForQuestion` | `0x6BCD20` | 1x |
| `oCNpc::EV_WaitTillEnd` | `0x75A5B0` | 1x |
| `oCNpc::EV_WhirlAround` | `0x684BF0` | 1x |
| `oCNpc::FinalizeAim` | `0x752E00` | 1x |
| `oCNpc::FocusCheckBBox` | `0x732F40` | 3x |
| `oCNpc::GetFromInv` | `0x749180` | 5x |
| `oCNpc::GetNearestValidVob` | `0x7344F0` | 1x |
| `oCNpc::InitModel` | `0x738480` | 5x |
| `oCNpc::InteractItemGetAni` | `0x754D10` | 2x |
| `oCNpc::InteractItemIsInState` | `0x755360` | 2x |
| `oCNpc::IsInGlobalCutscene` | `0x75F000` | 1x |
| `oCNpc::OpenScreen_Map` | `0x73D8D0` | 1x |
| `oCNpc::OpenScreen_Status` | `0x73D980` | 2x |
| `oCNpc::RefreshNpc` | `0x742110` | 1x |
| `oCNpc::RemoveFromVobList` | `0x75D9B0` | 1x |
| `oCNpc::SetAdditionalVisuals` | `0x738350` | 2x |
| `oCNpc::SetInteractItem` | `0x74ACC0` | 1x |
| `oCNpc::SetInteractMob` | `0x74AB00` | 9x |
| `oCNpc::SetNpcsToState` | `0x75B140` | 1x |
| `oCNpc::SetRightHand` | `0x73B1C0` | 2x |
| `oCNpc::SetRoute` | `0x681D70` | 1x |
| `oCNpc::SetTorchAni` | `0x73B410` | 2x |
| `oCNpc::StopAllVoices` | `0x73E360` | 4x |
| `oCNpc::StopBurn` | `0x7357A0` | 1x |
| `oCNpc::StopRunningOU` | `0x6BD240` | 4x |
| `oCNpc::StopTheft` | `0x762160` | 1x |
| `oCNpc::ToggleFocusVob` | `0x7335B0` | 1x |
| `oCNpc::TransitionAim` | `0x752B30` | 4x |
| `oCNpc::Turn` | `0x683000` | 20x |
| `oCNpc::UseStandAI` | `0x75F4D0` | 1x |
| `oCNpc_States::ChangeRoutine` | `0x76DD50`, `0x76DF60` | 2x, 7x |
| `oCNpc_States::ClearParserReferences` | `0x76BF90` | 1x |
| `oCNpc_States::EndCurrentState` | `0x76D880` | 4x |
| `oCNpc_States::InitAIStateDriven` | `0x76E8E0` | 1x |
| `oCNpc_States::InsertRoutine` | `0x76E4A0` | 1x |
| `oCNpc_States::RemoveOverlay` | `0x76E460` | 1x |
| `oCNpc_States::RemoveOverlayEntry` | `0x76E3F0` | 1x |
| `oCNpc_States::SetRoutine` | `0x76C0F0` | 4x |
| `oCNpc_States::StartRtnState` | `0x76C2E0` | 5x |
| `oCPortalRoomManager::AssignPortalToGuild` | `0x7729E0` | 1x |
| `oCRtnManager::CreateWayBoxes` | `0x776960` | 1x |
| `oCSpawnManager::InsertNpc` | `0x778920` | 7x |
| `oCSpawnManager::RemoveFromList` | `0x7779B0` | 3x |
| `oCSpawnManager::SpawnImmediately` | `0x777A40` | 1x |
| `oCSpawnManager::Unarchive` | `0x779890` | 1x |
| `zCAICamera::ClearTargetList` | `0x4A1870` | 4x |
| `zCAICamera::SetTarget` | `0x4A1120` | 9x |
| `zCAIPlayer::AddBlood` | `0x50F8C0` | 1x |
| `zCAIPlayer::CheckEnoughSpaceMoveForward` | `0x511700` | 1x |
| `zCAIPlayer::ResetAutoRoll` | `0x50CDF0` | 1x |
| `zCWayNet::CreateWay` | `0x7AD420` | 4x |
| `zCWayNet::FindRoute` | `0x7B05D0`, `0x7B0640` | 1x |
| `zCWayNet::InsertWaypoint` | `0x7AD100` | 3x |
| `zCWayNet::UnarchiveOldFormat` | `0x7B16F0` | 1x |
| `zCWaypoint::SetName` | `0x7AFBB0` | 1x |

### Zapis, wczytanie i przebieg gry (8)

| Funkcja | Adres | Uwaga |
|---|---|---|
| `CGameManager::ExitSession` | `0x425790` | 3x |
| `CGameManager::HandleCancelKey` | `0x42A700` | 2x |
| `CGameManager::IsGameRunning` | `0x42B200` | 1x |
| `CGameManager::Menu` | `0x4292D0` | 1x |
| `oCGame::ConsoleEvalFunc` | `0x6CC0A0` | 1x |
| `oCSavegameInfo::ReloadResources` | `0x437360` | 1x |
| `oCSavegameManager::Reinit` | `0x439070` | 2x |
| `oCWorld::InsertInLists` | `0x7808B0` | 1x |

### Print, okna i menu (8)

| Funkcja | Adres | Uwaga |
|---|---|---|
| `zCInput::Bind` | `0x4CBE60` | 1x |
| `zCInput::IsBindedToggled` | `0x4CC470` | 4x |
| `zCInputCallback::DoEvents` | `0x7A5590` | 2x |
| `zCInputCallback::GetInput` | `0x7A55C0` | 1x |
| `zCMenu::NextOption` | `0x4DB690` | 3x |
| `zCMenuItem::GetByName` | `0x4DE5F0` | 1x |
| `zCMenuItem::SetIsSelectable` | `0x4E1D10` | 4x |
| `zCViewObject::RemoveAllChildren` | `0x691CB0` | 1x |

### Kamera (1)

OpenGothic robi to po swojemu, rzadko warto.

| Funkcja | Adres | Uwaga |
|---|---|---|
| `zCCamera::Activate` | `0x54A700` | 4x |

### Dźwięk i muzyka (3)

OpenGothic robi to po swojemu, rzadko warto.

| Funkcja | Adres | Uwaga |
|---|---|---|
| `zCVobSound::SetSound` | `0x63DA70` | 1x |
| `zCVobSound::SetSoundRadius` | `0x63DC00` | 1x |
| `zCVobSound::zCVobSound` | `0x63D2B0` | 1x |

### Wnętrze starego silnika (58)

OpenGothic robi to po swojemu, rzadko warto.

| Funkcja | Adres | Uwaga |
|---|---|---|
| `ToggleShowAI` | `0x6FBED0` | 1x |
| `oCNewsMemory::ClearNews` | `0x729F90` | 1x |
| `oCRtnManager::FindRoutine` | `0x775580` | 2x |
| `oCRtnManager::GetRoutinePos` | `0x7757D0` | 6x |
| `oCRtnManager::RemoveRoutine` | `0x775EF0` | 1x |
| `oCRtnManager::UpdateSingleRoutine` | `0x775080` | 15x |
| `oCVob::GetFloorPositionWithVob` | `0x77D200` | 1x |
| `oCVob::SearchFreePosition` | `0x77CCB0` | 3x |
| `oCVob::SetOnFloor` | `0x77D0E0` | 1x |
| `sysEvent` | `0x5053E0` | 1x |
| `zCCSManager::PoolHasFlags` | `0x41ABB0` | 2x |
| `zCCSPlayer::GetPlayingGlobalCutscene` | `0x420770` | 2x |
| `zCCutscene::TryToCancel` | `0x417C10` | 1x |
| `zCLineCache::Line3D` | `0x50B450` | 13x |
| `zCMaterial::GetMatGroupString` | `0x565170` | 1x |
| `zCMaterial::SetTexture` | `0x5649E0` | 3x |
| `zCModel::GetNodePositionWorld` | `0x579140` | 4x |
| `zCModel::RemoveModelProtoOverlay` | `0x578C40` | 1x |
| `zCModel::SetNodeVisual` | `0x5792A0` | 1x |
| `zCModel::StopAni` | `0x57ABE0`, `0x57AC60`, `0x57ACB0` | 1x, 2x |
| `zCModel::StopAnisLayerRange` | `0x57F240` | 9x |
| `zCModelNodeInst::SetNodeVisualS` | `0x577BF0` | 11x |
| `zCMovementTracker::Update` | `0x4B73F0` | 10x |
| `zCObject::CreateCopy` | `0x5A90A0` | 1x |
| `zCObject::CreateNewInstance` | `0x5A8F70` | 3x |
| `zCParticleEmitter::UpdateInternals` | `0x5B36B0` | 4x |
| `zCPolyStrip::AllocateResources` | `0x5BD890` | 3x |
| `zCPolyStrip::GenerateCPLightning0` | `0x5BEF40` | 3x |
| `zCPolyStrip::zCPolyStrip` | `0x5BD300` | 1x |
| `zCRenderer::DrawTile` | `0x5D3CF0` | 4x |
| `zCResource::CacheOut` | `0x5DC7F0` | 1x |
| `zCVob::BeginMovement` | `0x61DA80` | 21x |
| `zCVob::GetBBox3DLocal` | `0x61B1F0` | 1x |
| `zCVob::Move` | `0x61B2E0` | 4x |
| `zCVob::ResetRotationsLocal` | `0x61BCF0` | 1x |
| `zCVob::ResetRotationsWorld` | `0x61C000` | 2x |
| `zCVob::RotateLocalX` | `0x61B6B0` | 13x |
| `zCVob::RotateLocalY` | `0x61B720` | 13x |
| `zCVob::RotateLocalZ` | `0x61B790` | 8x |
| `zCVob::RotateWorldX` | `0x61B800` | 3x |
| `zCVob::RotateWorldY` | `0x61B830` | 58x |
| `zCVob::RotateWorldZ` | `0x61B860` | 4x |
| `zCVob::SetAI` | `0x5FE8F0` | 15x |
| `zCVob::SetRotationWorld` | `0x61B4C0` | 1x |
| `zCVob::SetTrafo` | `0x61BBD0` | 1x |
| `zCVob::SetTrafoObjToWorld` | `0x61BC80` | 19x |
| `zCVobLight::SetRange` | `0x608320` | 4x |
| `zCVobLight::zCVobLight` | `0x607D10` | 1x |
| `zCWorld::MoveVobSubtreeTo` | `0x624E70` | 1x |
| `zCWorld::MoveVobSubtreeToWorldSpace` | `0x624E90` | 1x |
| `zCWorld::TraceRayNearestHitCache` | `0x622550` | 2x |
| `zCWorld::Unarchive` | `0x6269D0` | 1x |
| `zCZone::zCZone` | `0x63C050` | 1x |
| `zERROR::SetFilterLevel` | `0x44DDA0` | 2x |
| `zMAT4::Inverse` | `0x515500` | 2x |
| `zTBBox3D::Draw` | `0x545EE0` | 2x |
