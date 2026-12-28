# Czego wtyczki Uniona potrzebują od silnika Gothica

Stan: 25.12.2026. 29 wtyczek z paczki „Union + Pluginy” i `UNION_ABI.DLL` z New Balance (wersja z 21.11.2026).
Lista mówi, w jakiej kolejności rozbudowywać Uniona w OpenGothic: im więcej wtyczek czegoś używa, tym wcześniej warto to zrobić.

- [union/UNION_API.md](union/UNION_API.md) – najważniejsze tabele: każda wtyczka, pola, funkcje, hooki, osobno Gothic 2 i Gothic 1,
- [union/union_api.csv](union/union_api.csv) – wszystko (ok. 4000 pozycji), do filtrowania w arkuszu,
- [union/BRAKI.md](union/BRAKI.md) – czego dziś brakuje New Balance i Kronikom, robi to `tools/union/missing.py`,
- `tools/union/api_list.py` – narzędzie, które tę listę robi; po dodaniu wtyczek wystarczy uruchomić je jeszcze raz.

## Liczby (Gothic 2)

| | Razem | Zwykłe wtyczki | New Balance | Wspólne |
|---|--:|--:|--:|--:|
| Wywoływane funkcje silnika | 1231 | 550 | 982 | 301 |
| – już odpowiadamy albo działa kod oryginału | 99 | 84 | 83 | 68 |
| – mogą działać wprost z `Gothic2.exe`, gdy obiekty będą w pamięci | 467 | 229 | 358 | 120 |
| – do napisania | 665 | 237 | 541 | 113 |
| Pola obiektów (postać, przedmiot, świat...) | 834 | 319 | 668 | 153 |

Najczęściej używane 50 pól to 66% wszystkich odczytów i zapisów, 100 pól to 76%.

## Najbliżej działania

Funkcje do napisania, których brakuje poszczególnym wtyczkom (poza nimi potrzebne są jeszcze ich hooki i pola):

| Wtyczka | Brakuje | Które |
|---|--:|---|
| `Union_TimedOverlays` | 2 | `oCNpc::ApplyTimedOverlayMds`, `zCObject::Release` |
| `UnfuckedFlyingCreatures` | 1 | `zCVob::SetPositionWorld` |
| `SoundDialogFocus` | 2 | `zCActiveSnd::NewFrame`, `ChangeMusicEnabled`; do tego 42 miejsca w kodzie dźwięku |
| `UnionPlugin_AcrobaticSwitch` | 4 | `oCNpc::GetModel`, `ApplyOverlay`, `RemoveOverlay`, `zCModel::HasAppliedModelProtoOverlay` |
| `SplashDamage` | 6 | `oCNpc::FreeLineOfSight`, `IsInFightRange`, `oCAniCtrl_Human::CreateHit`, `CanParade`, `StartParadeEffects`, `zCOption::WriteString` |
| `zMarkItems` | 6 | ekwipunek i ustawienia |
| `zBugFixes` | 9 | ekwipunek, modele, ustawienia i 14 hooków |

## Kolejność prac

1. **Obiekt w pamięci wtyczek**: `zCObject` (`CheckInheritance`, `Release`, nazwa, licznik), `zCVob` (pozycja, macierz, bryła), `oCNpc`
   (`attribute`, `guild`, `enemy`, `aryDamage`, `anictrl`, `human_ai`, `interactItem`, `inventory2`), `oCItem` (`amount`, `mainflag`, `instanz`, `wear`).
2. **Kod oryginału na tych obiektach**: funkcje z kolumny `own code` nie wymagają pisania od nowa, np. `oCItem::HasFlag`, `zCVob::GetPositionWorld`,
   `oCNpc::GetAnictrl`, `oCNpc::IsSameHeight`.
3. **Pierwsze wtyczki na próbę**: `Union_TimedOverlays` i `UnfuckedFlyingCreatures`, potem `SplashDamage`.
4. **Ekwipunek i ustawienia** (`oCNpcInventory`, `zCOption`): `zMarkItems`, `zBugFixes`, `zMiscUtils`, `Union_QuickLoot`.

## New Balance

`UNION_ABI.DLL` wywołuje 982 funkcje silnika, podpina co najmniej 191 i używa co najmniej 668 pól, w tym 515, których nie używa żadna inna wtyczka
(najwięcej w animacjach postaci, efektach czarów i cząsteczkach). Jego funkcje dla skryptów wywołuje mod Uniona (`lib/externals.js`). Z tej listy przydaje się to, co wspólne: 301 funkcji i 153 pola.

## Jak czytać listę

- Kod wtyczek jest tylko czytany, żadna nie jest uruchamiana.
- **Funkcje** są pewne: to adresy zapisane w kodzie wtyczki. Kilka krótkich funkcji ma w `Gothic2.exe` ten sam adres, więc nazwa bywa przypadkowa
  (`zCPolygon::LightClippedPoly`, `zCPlayerGroup::GetNearestPlayerToVob`, `zCList<...>::Insert`).
- **Pola** są znajdowane przez śledzenie rejestrów, więc części brakuje, a pojedyncze mogą być błędne.
- **„Kod oryginału”** (`own code`) znaczy, że funkcja nie woła Windowsa ani funkcji wirtualnych. Czy na naszych obiektach da dobry wynik, trzeba sprawdzić przy każdej.
- `ready` znaczy, że mod `union` zna to miejsce, nie że cała wtyczka działa. XP Bar, Ognik, zUtilities i Adv Inventory działają inaczej: są zrobione od nowa,
  więc ich braki na liście nie przeszkadzają.

Nazwy, adresy i układ klas pochodzą z [gothic-api](https://github.com/gothicuef/gothic-api) (Gratt & Union Team, licencja BSD 3-Clause, jej tekst: [mods/union/LICENSE-gothic-api.txt](../mods/union/LICENSE-gothic-api.txt), zob. [THIRD_PARTY.md](../THIRD_PARTY.md)).
