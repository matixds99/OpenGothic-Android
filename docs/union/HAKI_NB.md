# Haki New Balance, których Union jeszcze nie obsługuje

Z przeglądu `UNION_ABI.DLL` z 31.12.2026: jakich funkcji silnika i nazw używa każdy hak. To wskazówka, co on robi, a nie pełny opis. Kodu wtyczki tu nie ma.
„Mostek” to miejsce w grze (tabela *Spare places* w [MODS.md](../MODS.md)), w które można go wpiąć samym zipem.

| Hak | Czego dotyczy | Mostek |
|---|---|---|
| `oCAIHuman::MagicMode` | czar przy starym i nowym sterowaniu, chodzenie z runą, brak many (`PRINT_MANA_MISSING`) | `oCAIHuman::MagicMode` |
| `oCNpc::TurnToEnemy` | czy bohater obraca się do wroga: zależy od parady i wybranego czaru | `oCNpc::TurnToEnemy` |
| `oCNpc::Turn`, `oCAIHuman::PC_Turnings` | obracanie bohatera, czułość myszy | `oCAIHuman::PC_Turnings` |
| `oCNpc::EV_Strafe` | krok w bok bohatera, ładowanie łuku i kuszy, ciosy pięścią | `oCAIHuman::PC_Strafe`, `oCNpc::EV_Strafe` |
| `zCAIPlayer::CheckFloorSliding` | zjeżdżanie podczas odskoku (`PARADEJUMP`) | `zCAIPlayer::CheckFloorSliding` |
| `oCAniCtrl_Human::CheckFallStates`, `zCAIPlayer::PropagateCollObjectStates` | upadek i leżenie po nim | `oCAniCtrl_Human::CheckFallStates` |
| `oCNpc::DropFromSlot` | broń przewróconego bohatera zostaje w ręce | `oCNpc::DropFromSlot` |
| `oCAniCtrl_Human::StartHitCombo` | zaczyna od `PARADE_0` | `oCNpc::EV_Attack…`, `oCNpc::EV_Parade` |
| `oCNpc::EV_RemoveWeapon1` | efekt broni znika po schowaniu (`bRemoveIVFXAfterUse`) | `oCNpc::EV_RemoveWeapon` |
| `oCVisualFX::DoMovements`, `SetByScript` | własne tory czarów: `ZIGZAG`, `MOVE_CIRCLE`, `MOVE_WITH`, `GROUND`, `TRAIL` | `oCVisualFX::DoMovements`, `oCVisualFX::CalcTrajectory` |
| `oCVisualFX::ReportCollision`, `ProcessQueuedCollisions` | trafienia czarów, osobno `INSTANTFIREBALL` | `oCVisualFX::ProcessCollision`, `CanThisCollideWith` |
| `oCVisualFX::Cast`, `EndEffect`, `OnTick` | czar od rzutu do końca, kamera przy rzucie | `oCVisualFX::Cast`, `oCVisualFX::EndEffect` |
| `oCNpc::CopyTransformSpellInvariantValuesTo` | przemiana bohatera | to samo |
| `oCRtnManager::CheckRoutines` | plan dnia nie przerywa walki (`ZS_ATTACK`, `ZS_MM_ATTACK`) | `oCNpc_States::StartRtnState` |
| `oCNpcInventory::HandleEvent` | klawisze w ekwipunku, przenoszenie wielu sztuk, runy pod klawiszami | `oCNpcInventory::HandleEvent` |
| `oCDocumentManager::HandleEvent`, `oCViewDocumentMap::UpdatePosition` | mapa: klawisze, własne strzałki kierunków | to samo |
| `CGameManager::Write_Savegame` | blokada zapisu (`RX_Str_CantSaveNow`), zużycie `ItPo_RT_GodsPotion` | `CGameManager::Write_Savegame` |
| `CGameManager::HandleCancelKey` | klawisz wstecz przerywa rozmowę i scenę | `CGameManager::HandleCancelKey` |
| `zCAICamera::SetMode` | kamera przy oglądaniu się (`CAMMODLOOKBACK`) | `zCAICamera::SetMode` |
| `zCSndSys_MSS::PlaySound3D` | dźwięki obracania się i biegu (`TURN_`, `RUN_`) | `zCSndSys_MSS::PlaySound3D` |

Reszta nieobsłużonych haków to stary silnik (archiwa, pamięć podręczna, DirectX, siatki, konsola) i napisy pomocnicze autorów. OpenGothic robi to po swojemu.
