# Onion: Union w OpenGothic

Onion to odmiana OpenGothic (gałąź `touch-ui`, do 28.12.2026 `Onion`), która uruchamia wtyczki **Uniona** (pliki DLL z Gothica 1 i 2) na Androidzie, bez Windowsa i bez oryginalnego silnika.
Ten plik wyjaśnia, jak to działa, i zbiera **postęp prac**. Stan na wersję **Union 0.9.173** (30.12.2026).

- Lista zmian: [CHANGELOG.md](CHANGELOG.md)
- Szczegóły techniczne i stan każdej wtyczki: [docs/UNION.md](docs/UNION.md)
- API dla modów w JavaScript: [docs/MODS.md](docs/MODS.md)
- Czego wtyczki potrzebują od silnika: [docs/UNION_LISTA.md](docs/UNION_LISTA.md)

## Spis treści

1. [W skrócie](#w-skrócie)
2. [Warunek: bez Uniona gra zostaje bez zmian](#warunek-bez-uniona-gra-zostaje-bez-zmian)
3. [Instalacja na telefonie](#instalacja-na-telefonie)
4. [Obsługa w grze](#obsługa-w-grze)
5. [Jak to działa](#jak-to-działa)
6. [Skrypty modyfikacji i DLL](#skrypty-modyfikacji-i-dll)
7. [Skrypty wtyczek: zParserExtender, Ninja i .patch](#skrypty-wtyczek-zparserextender-ninja-i-patch)
8. [Gdy wtyczka zawiedzie](#gdy-wtyczka-zawiedzie)
9. [Szybkość](#szybkość)
10. [Co działa, a czego jeszcze nie ma](#co-działa-a-czego-jeszcze-nie-ma)
11. [Postęp prac](#postęp-prac)
12. [Zgłaszanie błędów](#zgłaszanie-błędów)
13. [Dla programistów](#dla-programistów)

## W skrócie

Na komputerze Union dołącza się do `Gothic2.exe` i pozwala wtyczkom zmieniać kod gry w pamięci. Na telefonie tego programu nie da się po prostu
uruchomić: to kod x86 dla Windowsa, a telefon ma procesor ARM. Dlatego Onion robi to inaczej:

- **Gra działa w OpenGothic.** Świat, grafika, walka i dialogi to nasz silnik, a nie `Gothic2.exe`.
- **Wtyczka dostaje „udawanego” Gothica w pamięci RAM.** Leży tam prawdziwy plik exe gracza, prawdziwy rdzeń Uniona (`Shw32.dll`) i sama wtyczka.
- **Mod w JavaScript łączy te dwa światy.** Pokazuje wtyczce postacie, przedmioty i ustawienia z OpenGothic, a jej zmiany przenosi z powrotem do gry.

Union jest tylko **dodatkiem, który ładuje wtyczki**. Listę wtyczek, skrypty i ustawienia przynosi modyfikacja, np. New Balance. Cel jest taki, żeby jeden
Union wystarczał dla każdej modyfikacji.

### Dwa rodzaje wtyczek

| Rodzaj | Jak działa | Przykłady |
|---|---|---|
| **Prawdziwe DLL** | Kod wtyczki wykonuje się w pamięci, tak jak w oryginale | `UNION_ABI` (New Balance), `zNoFriendlyFire`, `ImproveWeaponDamageAssignment` |
| **Odtworzone w modzie** | Zasady wtyczki są napisane od nowa w JavaScript, a obrazki i menu pochodzą z paczki gracza. Działają szybciej i nie potrzebują pliku exe | `zUtilities`, `Union_XP_Bar`, `Union_Adv_Inventory`, `Union_Ognik`, `QuickLoot`, ognik amuletu z New Balance |

Są też wtyczki niepotrzebne, np. `zBinkFix`: OpenGothic robi to samo sam albo naprawiają błąd programu, który tu nie działa. Mod ich nie uruchamia i pisze dlaczego.

## Warunek: bez Uniona gra zostaje bez zmian

To stała zasada tej gałęzi. **Gdy skrypt Union nie działa, podstawka Gothica gra się tak, jakby Uniona nie było.** Każda nowa zmiana musi ją spełniać.

1. **Mechanika domyślnie jak w podstawce.** Walkę, obrażenia, celowanie, dialogi, ekwipunek i poruszanie się Union może zmienić tylko wtedy, gdy działa skrypt i jest włączona
   wtyczka, która do tego służy. Miejsca w silniku dodane dla wtyczek są domyślnie wyłączone.
2. **Zatrzymanie skryptu cofa zmiany.** Po zatrzymaniu Uniona w oknie modów silnik wraca do domyślnych zasad.
3. **Pliki gry są tylko do odczytu.** Union nie zmienia `GOTHIC.DAT` ani archiwów `.vdf` i `.mod`. Zapisuje jedynie ustawienia wtyczek w `Gothic.ini`, poza sekcjami, z których
   korzysta OpenGothic.
4. **Funkcje skryptów, które gra już ma, zostają.** Wtyczka DLL dostarcza tylko te funkcje silnika, których OpenGothic nie zna. Skrypty gry zmieniają tylko skrypty
   wtyczek z modyfikacji (zParserExtender, Ninja). Dzieje się to tak jak na PC: w pamięci, przy każdej nowej grze i wczytaniu zapisu, i tylko gdy działa Union
   z włączonym wierszem **Scripts**.
5. **Wtyczki pochodzą od gracza.** Bez wtyczek w folderze gry lub w modyfikacji Union dodaje tylko przycisk przyspieszania, koło szybkiego wyboru (na początku wyłączone) i ich strony w menu.
6. **Nie zmieniamy podstawki.** Skrypty i funkcje z modyfikacji obsługuje **moduł Union**: czysta wtyczka JavaScript (`mods/union`), która działa jak Union na PC.
   Kompilator Daedalus, `META`, hooki `_OLD`, Ninja i łatki `.patch` są napisane w JS. Silnika, `GOTHIC.DAT` ani ZenKit nie przerabiamy pod żadną modyfikację.
   Silnik daje modułowi tylko **cienki most**: obiekt `parser` (symbole i kod DAT w chwili wczytania) i odczyt plików wtyczek (`union.text`). Bez działającego
   modułu most nic nie robi i gra wczytuje skrypty jak dotąd.
7. **Budujemy Uniona, nie poprawki pod jedną modyfikację.** Hak wtyczki działa wtedy, gdy OpenGothic robi to samo co zahaczona funkcja silnika, niezależnie od
   gry i modyfikacji. Moduł nie zawiera wpisów pod konkretną wtyczkę: ma listę funkcji silnika i miejsc gry, które robią to samo (`lib/hooks.js`). Każda
   wtyczka, która zahaczy taką funkcję, działa od razu.

**Dozwolone zmiany w samym silniku**, które działają też bez skryptu, to poprawki błędów, szybkość, launcher, zapisy i log. Nie mogą zmieniać mechaniki ani skryptów podstawki.
Do tego dochodzą mosty dla modułu Union, takie jak `parser`. Są nieaktywne, dopóki moduł z nich nie skorzysta, a cała logika zostaje w JavaScript.
Dziś są to: wybór modyfikacji i osobne zapisy dla każdej z nich, archiwa w RAM-ie, mniej liczenia deszczu, poprawka odczytu świata, przezroczystość obrazków i dodatkowe linie w logu.

**Wyjątek:** to, co wtyczka zmieniła w trakcie gry (np. życie, poziom, przedmioty), zostaje w zapisie gry także po jej wyłączeniu.

**Jak wyłączyć Union:** *Ustawienia → Mody*, zakładka **Mods**, przy Union **Stop** i odznaczone **Starts with the game**. Brak pliku `union.zip` nie wystarczy, bo skrypt jest wbudowany w APK.

## Instalacja na telefonie

### Potrzebne pliki

| Plik | Gdzie | Po co |
|---|---|---|
| `Gothic2.exe` (2.6 fix), a w Gothic 1 `GothicMod.exe` (1.08k) | `System` | dla prawdziwych DLL |
| `Shw32.dll` (rdzeń Uniona 1.0, sprawdzona też wersja 1.0m) | `System` | dla wtyczek zrobionych pod Union 1.0 |
| wtyczki `.vdf` | `Data/Plugins` | |
| wtyczki `.dll` | `System/Autorun` | |

Pliki exe i DLL pochodzą z gry i z Uniona gracza. **Nie ma ich w repozytorium ani w APK**, a gra tylko je czyta.

### Zasada: tylko JavaScript

Union to wtyczka JavaScript (`mods/union`). W C++ jest tylko most:
- emulator x86 (`common/union`);
- miejsca silnika dla haków (`Scripting::Place`);
- API skryptów (`common/scripting`).

Silnik gry nie dostaje poprawek pod jeden mod. Gdy czegoś brakuje, silnik daje JS małe, ogólne narzędzie (np. `world.setFarTicks`), a
o jego użyciu decyduje JS. Poprawki silnika z 0.9.25–0.9.35 zostały cofnięte w 0.9.36 (zbroja, warunki zbroi i dalekie postacie są
teraz w JS; kamera scenek i rozmowy od 0.9.37 też, przez ogólne `camera` dla JS). Dawna gałąź `touch-ui` (osobny port NB w C++, już usunięta) służyła tylko jako
wiedza o tym, co robi New Balance.

### Haki: co jest i co da się zbudować

**Aktualna lista braków: [docs/union/BRAKI.md](docs/union/BRAKI.md).** Robi ją narzędzie z logu gry (Union 0.9.104 lub nowszy pisze w nim wszystkie haki,
kilka sekund po wczytaniu świata), z pliku DLL albo z audytu skryptów. Kroniki podpinają się pod te same adresy skryptami (Ikarus i LeGo,
`common/game/compatibility`). Lista jest z Kronik 2.0.1 (`docs/archolos-audit/2026-12-28`). Ta wersja wczytuje też własną `KmLib.dll`, której gra nie
uruchamia; muzykę z niej i funkcję skryptów `KM_PerFrame` (zdarzenia zadań) obsługuje silnik w C++. Union działa w Kronikach bez swoich reguł gry (`RULED` w `mods/union/index.js`). `tools/ikarus/analyze.py` robi taki spis z `GOTHIC.DAT`.

```bash
python3 -I tools/union/missing.py <gothic-api> <folder na wynik> log.txt UNION_ABI.DLL docs/archolos-audit/2026-12-28/addresses.csv
python3 -I tools/union/missing.py <gothic-api> <folder na wynik> --skeleton oCNpc::EV_Strafe
```

Drugie polecenie wypisuje początek nowego haka: miejsce w C++, wpis do `hook_sites.py`, wiersz `CALLS` i co sprawdzić w teście. Tabela niżej to
ręczny przegląd z wersji 0.9.98.

`UNION_ABI` (New Balance) zmienia silnik w 308 miejscach. 241 z nich to całe funkcje z nazwą, reszta to adresy w środku funkcji. Hak działa,
gdy gra ma w tym miejscu `Scripting::Place` (most w C++) albo zdarzenie, a `lib/hooks.js` ma go w `CALLS`, z adresem w `lib/sites.js`.
Stan 0.9.98 dla 241 funkcji z nazwą:

| Grupa | Ile | Co to jest |
|---|---|---|
| **Działa** | **112** | wiersze `CALLS` w `lib/hooks.js`, tabela w docs/UNION.md |
| Działa inaczej | 4 | zasięg ciosu: `SetFightRangeBase`, `SetFightRangeFist`, `SetFightRangeG`, `IsSameHeight` (liczy go `lib/objects.js`) |
| Nic nie da | 32 | hak tylko woła oryginał, albo gra robi to samo lub nie ma tego wcale (`EV_DrawWeapon1`, `SetModelScale`, `EV_PlaySound`...). Z grupy SI: `CheckRoutines` (kto walczy, kończy walkę przed zmianą zajęcia: gra też tak robi), `IsOverlay` (kolejka gry trzyma kolejność), `oCNpc::OnMessage` (gra sama podnosi leżącego bohatera), `CleanUp`, `InsertInLists`, `GetWaypoint`. Z bohatera, czarów i handlu: `EV_RemoveWeapon2`, `PC_JumpForward`, `InterpolateAim`, `IsSpellActive`, `EV_DamagePerFrame`, `OnTransferRight` |
| Zostało: SI i życie świata | 1 | `zCEventManager::OnMessage` (postać, która chwilowo nie słucha poleceń): zostawione, przerwana sekwencja zostawiłaby ją zamrożoną |
| Zostało: bohater | 22 | walka bronią i czarem (`FightMelee`, `MagicMode`...), zbieranie celów (`CollectFocusVob`...), skoki |
| Zostało: czary | 9 | efekty `oCVisualFX` (start, ruch, koniec) |
| Zostało: ekwipunek i handel | 11 | `oCNpcInventory`, `oCItemContainer`, opis przedmiotu |
| Wnętrze starego silnika | 50 | kamera, menu, konsola, dźwięk, fizyka, pliki, mapa: OpenGothic robi to po swojemu, a okna i kamerę ma `mods/union` |

Zostały więc 43 funkcje, które mają sens w grze. Małych już nie ma, to funkcje średnie i duże.

Trzy haki z grupy „działa” (`BowMode`, `zCRigidBody::SetVelocity`, `oCItem::RenderItem`) ruszają w oryginale modelem i oknami starego silnika. Mod nie
uruchamia ich kodu, tylko robi to samo w JS (`made` w `lib/hooks.js`: `lib/aimwalk.js`, `lib/sidesteps.js`, `lib/itemsigns.js`), gdy wtyczka je zahaczy.

### Który kafelek

Osobnego kafelka **New Balance** już nie ma (uruchamiał silnik bez Uniona). New Balance z Unionem uruchamia się kafelkiem
**Gothic II** z folderem New Balance, wybierając w oknie startu mod `GothicII.ini`. Log pisze wtedy `mod of the installation: GothicII.ini`
i `started Union + New Balance`. Potrzebny jest do tego włączony mod „Union + New Balance” (zip).

### Budowanie APK w Termux

```bash
bash update.sh
```

Skrypt pobiera gałąź `touch-ui` i buduje APK. Odrzuca przy tym lokalne zmiany w plikach repozytorium. Gotowy plik to `Download/OpenGothic.apk`.
Każdy APK z tego samego telefonu ma ten sam podpis, więc nowy instaluje się na starym.

### Zip czy nowy APK?

Union składa się z mostków w silniku (C++, w APK) i moda „Union + New Balance” (JavaScript, zip). Moda nie ma w APK (od 0.10.1): dodaje się go w launcherze (menu „☰” → *Zainstalowane mody* → *Add a mod (.zip)*) i włącza przełącznikiem. Bez niego New Balance nie ma swoich wtyczek, a gra działa jak podstawka. Nowy zip zastępuje stary.

- Zmienił się tylko skrypt: wystarczy zip.
- Zmienił się też C++: potrzebny jest nowy APK. [CHANGELOG.md](CHANGELOG.md) podaje to przy każdej wersji.

## Obsługa w grze

- **Ustawienia → Pluginy**: lista wtyczek, włączanie i wyłączanie, ustawienia każdej z nich. Nazwy i opisy pochodzą z menu samych wtyczek.
- **Ustawienia → Mody → zakładka Union** (na klawiaturze F10): dokładny stan każdej wtyczki.
- Komenda **`union`** w konsoli modów wypisuje to samo tekstem.
- **Okna wtyczek** (np. alchemia w New Balance): dotknięcie to kliknięcie, przesunięcie w górę lub w dół przewija listę, przycisk „wstecz” zamyka okno.

| Napis w zakładce Union | Znaczenie |
|---|---|
| `works` | działa |
| `works in part` | działa częściowo, pod spodem jest powód |
| `loaded, the game does not ask its hooks yet` | wczytana, ale OpenGothic nie korzysta jeszcze z miejsc, które zmienia |
| `loaded, changes nothing` | wczytana, niczego nie zmienia |
| `not loaded` | w ostatniej grze nic nie zrobiła albo się nie wczytała, więc nie zajmuje czasu przy starcie. Wyłączenie i włączenie sprawdza ją od nowa |
| `not needed` | niepotrzebna w OpenGothic |
| `not supported` | nie wystartowała, pod spodem jest powód |
| `needs a newer APK` | mod jest nowszy niż APK |
| `off` | wyłączona przez gracza |

- **Przycisk KOŁO**: dziewięć miejsc na rzeczy z ekwipunku, które wybiera gracz. Włącza się go w Ustawienia → Pluginy → Koło szybkiego wyboru (w New Balance także Ustawienia gry → Rozgrywka). Puste miejsce otwiera wybór, zajęte używa rzeczy, ZMIEŃ zamienia.
- **Błysk**: z runą albo zwojem w ręku dwa szybkie stuknięcia w wolne miejsce ekranu przenoszą tam bohatera.

## Jak to działa

```mermaid
flowchart TB
    subgraph OG["OpenGothic (C++, telefon)"]
        G["Gra: świat, postacie, walka, grafika"]
        S["Skrypty gry i modyfikacji (Daedalus)"]
    end
    subgraph JS["Mod union (JavaScript)"]
        M["Obiekty, okna, ustawienia, zmienne skryptów"]
    end
    subgraph VM["Osobna pamięć wtyczek (RAM)"]
        E["Gothic2.exe gracza"]
        C["Shw32.dll, rdzeń Uniona"]
        P["Wtyczki DLL, np. UNION_ABI"]
    end
    G <--> M
    S <--> M
    M <--> E
    P --> C
    C -- "hooki" --> E
```

### 1. Osobna pamięć

Wtyczki dostają własną przestrzeń adresową. `Gothic2.exe` leży w niej pod tym samym adresem co na komputerze (`0x400000`). To ważne, bo wtyczki mają
adresy funkcji i zmiennych Gothica wpisane na stałe.

Wtyczka widzi tylko tę pamięć. Zły adres jest błędem wtyczki, a nie wywaleniem gry.

**Wspólna z Ikarusem (nowy APK).** Na komputerze Ikarus, LeGo i wtyczki Uniona działają w jednym procesie, więc widzą te same adresy. U nas obie
pamięci tworzą teraz jedną przestrzeń adresową. Każdy adres ma jednego właściciela (`common/union/sharedmemory.h`):

| Adresy | Czyje |
|---|---|
| `0x400000..0x1000000` | obraz `Gothic2.exe`: najpierw przypięte adresy silnika dla Ikarusa, reszta to exe gracza z łatkami `.patch` |
| `0x1000000..0xF000000`, `0x30000000..0x6FFF0000` | bloki Ikarusa (`MEM_Alloc`, symbole, uchwyty postaci) |
| reszta | wtyczki: stos, DLL, sterta, trampoliny, thunki |

Skrypt Ikarusa czyta i zapisuje pamięć wtyczek (`MEM_ReadInt`, `MEM_WriteInt`, `MEM_CopyBytes`, teksty), a wtyczka czyta i zapisuje bloki Ikarusa.
Obiekt postaci, który mod tworzy w pamięci wtyczek, jest jej wskaźnikiem także dla Ikarusa: `MEM_InstToPtr(hero)` daje ten adres, a `MEM_PtrToInst`
tego adresu daje bohatera.

Różnice względem komputera:

- silnik działa w OpenGothic, więc każda strona ma własne globalne obiekty silnika (np. `oGame*` Ikarusa i wtyczek to dwa różne miejsca);
- Ikarus zapisuje w exe tylko sekcje danych (`.data`, `.bss`), a nie kod i stałe;
- wtyczki nie wykonują kodu z pamięci Ikarusa, a skrypty nie wywołują jeszcze funkcji DLL (`CALL__thiscall`);
- do pamięci Ikarusa wtyczka ma dostęp tylko z wątku, na którym w danej chwili działają skrypty.

Bez Uniona albo ze starym modułem Ikarus działa jak dotąd. Szczegóły: [docs/IKARUS.md](docs/IKARUS.md#the-addresses).

### 2. Interpreter x86

Kod DLL wykonuje nasz interpreter 32-bitowego procesora x86 (liczby całkowite, x87, SSE i SSE2). Program ładujący robi to, co na komputerze robi Windows:
wczytuje DLL, przelicza jej adresy, podłącza importy i odpowiada za potrzebną część Windowsa i biblioteki C++.

### 3. Hooki

Wtyczka Uniona zmienia grę, nadpisując jej kod: wstawia skok na początku funkcji, podmienia adres wywołania albo pojedyncze bajty. U nas robi dokładnie to samo,
na kopii `Gothic2.exe` w pamięci.

1. Na początku funkcji silnika mod stawia **pułapkę**. Gdy wtyczka wywoła tę funkcję, odpowiada za nią JavaScript.
2. Hook wtyczki nadpisuje początek funkcji tak jak w oryginale, a jego droga powrotna trafia w pułapkę.
3. Gdy w OpenGothic coś się dzieje, np. pada cios, mod sprawdza, czy jakaś wtyczka zmieniła to miejsce w kodzie. Jeśli tak, uruchamia zmieniony fragment.
4. Wynik wraca do gry.

**Haki niezależne od gry** (`lib/hooks.js`). Moduł zna funkcje silnika, które OpenGothic też wykonuje, i miejsca gry, w których to robi. Gdy którakolwiek wtyczka zahaczy
taką funkcję, gra od tej chwili pyta przy każdym takim miejscu. Moduł woła wtedy funkcję w maszynie x86, haki wszystkich wtyczek działają po kolei jak na PC, a
oryginał, który hak woła na końcu, oddaje to, co policzyła gra.

| Funkcja silnika | Kiedy gra pyta |
|---|---|
| `oCNpc::GetAttitude`, `GetPermAttitude`, `IsDead`, `CanSee`, `GetTalentSkill`, `GetTrueGuild` | skrypt woła `Npc_GetAttitude`, `Npc_GetPermAttitude`, `Npc_IsDead`, `Npc_CanSeeNpc`, `Npc_GetTalentSkill`, `Npc_GetTrueGuild` (w oryginale te externale wołają właśnie tę funkcję) |
| `oCNpc::EquipItem` | postać zakłada przedmiot (broń, zbroję, runę, pierścień...): gra zakłada go tylko wtedy, gdy haki zawołają oryginał |
| `oCNpc::CanUse` | warunki przedmiotu przy zakładaniu (siła, zręczność, krąg runy): hak może powiedzieć tak albo nie |
| `oCNpc::Equip` | gracz zakłada albo zdejmuje przedmiot w ekwipunku; hak, który sam woła `EquipItem` albo `UnequipItem` dla tego przedmiotu, pozwala grze to zrobić (`parts`) |
| `oCNpc::EquipArmor`, `EquipWeapon`, `EquipFarWeapon` | zakładanie zbroi, broni białej, łuku lub kuszy (wewnątrz `EquipItem`); hak, który sam woła `oCNpc::EquipItem` dla tej samej postaci i przedmiotu (tak robi `UNION_ABI`), pozwala grze go założyć (`parts`) |
| `oCNpc::UnequipItem` | zdejmowanie przedmiotu, także gdy inny zajmuje jego miejsce. Miejsca na ciele trzyma gra, nie pamięć wtyczek: gra zdejmuje przedmiot po hakach, także gdy nie zawołały oryginału (`must`) |
| `oCNpc::AddItemEffects`, `RemoveItemEffects` | to, co przedmiot daje i zabiera: ochrona, obrażenia broni w ręku, `on_equip` i `on_unequip` skryptów; gra robi to po hakach także bez oryginału (`must`) |
| `oCNpc::IsHostile`, `CanSense`, `FreeLineOfSight`, `IsMonster` | pytania gry: czy inny jest wrogiem, co postać wyczuwa, czy widzi bez ściany między nimi, czy to potwór. To samo pytanie w tej samej klatce ma tę samą odpowiedź bez wtyczek, po 120 pytaniach w klatce odpowiada gra |
| `oCNpc::CanDrawWeapon` | postać wyciąga broń, łuk albo pięści |
| `oCNpc::DoDie` | postać ginie (zabójca): hak, który nie woła oryginału, zostawia ją przy życiu |
| `oCNpc::DoTakeVob` | postać podnosi przedmiot z ziemi |
| `oCNpc::EV_DrawWeapon`, `EV_RemoveWeapon` | postać wyciąga i chowa broń, łuk, czar albo pięści (gracz i AI) |
| `oCNpc::EV_AttackForward`, `EV_AttackLeft`, `EV_AttackRight`, `EV_AttackRun`, `EV_Parade`, `EV_ShootAt` | cios do przodu, w lewo, w prawo, w biegu, parowanie, strzał |
| `oCNpc::EV_CastSpell`, `oCSpell::Invest`, `oCSpell::Cast` | ładowanie czaru (każde pytanie skryptów o manę) i rzucenie go: wtyczka dostaje obiekt czaru z rzucającym, celem, poziomem i maną |
| `oCNpc::EV_AlignToFP` | rozkaz `AI_AlignToWP`: według którego punktu trasy postać się obraca (tylko dla reguły w `lib/waypoints.js`, haki wtyczek go nie używają) |
| `oCNpc::EV_PlayAni`, `EV_StandUp`, `EV_GotoVob`, `EV_UseItemToState` | rozkazy AI `AI_PlayAni`, `AI_StandUp`, `AI_GotoNpc`, `AI_UseItemToState`; hak, który nie woła oryginału i daje 0, każe grze spróbować w następnej klatce |
| `oCNpc::OnDamage` | cały cios, z częściami poniżej w środku: hak przed oryginałem mówi, kto kogo może zranić, a po nim widzi, co z tego wyszło |
| `oCNpc::OnDamage_Script`, `OnDamage_Hit`, `OnDamage_Anim`, `OnDamage_Events` | części ciosu: percepcja, same obrażenia, zachwianie, to, co widzą inni. Obrażenia, które hak wpisze przed oryginałem, idą do gry |
| `oCNpc::OnDamage_Sound` | krzyk postaci, którą trafiła sama wtyczka. Hak może go uciszyć (strumień ognia trafia wiele razy na sekundę) |
| `oCAIHuman::BowMode` | bohater celuje z łuku lub kuszy przy wolnym celowaniu: gra mówi, w którą stronę trzymane jest sterowanie i czy strzela, nogi wybiera `lib/aimwalk.js`; potem hak wtyczki liczy swoje (koszt strzału, naciąg, kolor celownika), a tego, co chciałby odegrać lub narysować, nie robi |
| `zCRigidBody::SetVelocity` | krok w bok akrobaty (miejsce `oCAIHuman::PC_Strafe`): jedno naciśnięcie to jeden przewrót (`lib/sidesteps.js`) |
| `oCNpc::FocusCheck` | czy postać może być celem bohatera |
| `oCVisualFX::ProcessCollision` | czar trafia w postać: hak może powiedzieć, że nic jej nie robi |
| `oCItem::RenderItem` | znaczki na przedmiotach w ekwipunku (`lib/itemsigns.js`) |
| `oCNpc::DropUnconscious`, `CreateFallDamage` | postać traci przytomność, postać spada (głęboki upadek, wysokość w cm: `lib/falls.js`) |
| `oCGame::LoadGame`, `LoadSavegame`, `CGameManager::Write_Savegame`, `oCSavegameManager::SetAndWriteSavegame` | nowa gra, wczytanie i zapis gry (numer miejsca) |
| `oCGame::CallScriptInit` | skrypty `STARTUP_` i `INIT_` świata |
| `oCTriggerChangeLevel::TriggerTarget` | gracz przechodzi do innego świata: świat i miejsce, które hak wpisze, są brane |
| `oCInformationManager::CollectChoices`, `zCViewDialogChoice::AddChoice`, `OnChoice`, `OnTradeBegin` | informacje dialogu, każda linia wyboru (tekst, który hak wpisze, jest pokazany), wybór z `Info_AddChoice`, początek handlu |
| `oCDocumentManager::Show` | skrypty wołają `Doc_Show` |
| `oCNpc::ChangeAttribute` | zmiana atrybutu (cios, `Npc_ChangeAttribute`, pułapka): hak może dać oryginałowi inną wartość. Zmiany samych modów (`setHealth`, sieć) do niego nie idą |
| `oCNpc::AssessEnemy_S` | postać zauważa wroga (percepcja `PERC_ASSESSENEMY`) |
| `oCGame::OpenLoadscreen` | otwiera się ekran wczytywania (`gameStart` = 0 jak w oryginale przy każdym wczytaniu w grze); obrazek, który hak włoży do okna, jest pokazany |
| `oCNpc::OnDamage`, atrybuty w `OnDamage_Hit` | cios (`combat:hit`, `combat:attributes`) |

Haki bez miejsca w grze stan wtyczki wymienia z nazwami funkcji (`missing: oCNpc::EV_DrawWeapon, ...`), a log raz wszystkie. Kolejne miejsce to jeden wiersz w `lib/hooks.js`.
Miejsca gry, w których praca gry zależy od haka (`EquipItem`, `CanUse`, `AssessEnemy_S`, zakładanie i zdejmowanie, `ChangeAttribute`), wskazuje gra przez `places.wrap` (`common/scripting/engineplace.h`).
Liczby, które hak daje oryginałowi, idą do gry. Gdy gra wykonuje pracę miejsca, to, co przy tym woła, też idzie do haków (jak w oryginale `EquipItem` woła `EquipArmor`),
ale nie to samo miejsce jeszcze raz. Zmiany, które hak zrobił w postaci (zdrowie, mana, maksima, siła, zręczność, ochrona, AIVAR), trafiają do gry.

**Pliki silnika** (`lib/files.js`). Wtyczka tworzy plik silnika (`zfactory->CreateZFile`, `zFILE_VDFS`, `zFILE_FILE`) i pyta, czy istnieje, albo rozbiera
nazwę świata. Moduł odpowiada na funkcje obu klas według tablic z `sites.js`; plik istnieje, gdy gra ma plik tej nazwy w archiwach. Zawartość nie jest czytana.

Sam oryginalny silnik nie działa. Wyjątkiem są proste funkcje, które tylko czytają lub liczą coś na obiektach: te wykonują się wprost z pliku exe gracza
(ponad 900 w Gothicu 2, ponad 600 w Gothicu 1).

### 4. Obiekty gry

Mod układa w pamięci wtyczek bohatera, postacie w pobliżu, przedmioty, świat i zegar, dokładnie w takim układzie pól jak w oryginale. Dzieje się to przed
każdym uruchomieniem wtyczek. Potem mod porównuje pola i przenosi do gry to, co wtyczka zmieniła, np. życie, manę, ekwipunek czy zmienne postaci.

### 5. Okna i obrazki

Okna wtyczek (`zCView`) mod zamienia na obrazki i napisy rysowane przez OpenGothic. Rozmiary są takie jak w oryginale: ekran ma 8192 × 8192 jednostek,
niezależnie od rozdzielczości telefonu.

Gdy wtyczka pokaże kursor myszy, sterowanie gry znika, a palec staje się myszą. Wtyczka czyta ją zwykłymi funkcjami Windowsa i silnika, więc nie wie, że to telefon.

### 6. Ustawienia

Gdy wtyczka pyta o ustawienie, odpowiedź pochodzi z pierwszego miejsca, w którym ono jest:

1. to, co wtyczka sama zapisała w tej grze,
2. wybór gracza w menu Pluginy,
3. `Gothic.ini`, np. sekcja `[AST]` z New Balance,
4. wartość domyślna wtyczki.

To, co wtyczka zapisuje, trafia do `Gothic.ini`. Wyjątkiem są sekcje, z których korzysta sam OpenGothic (np. `[GAME]`, `[VIDEO]`, `[KEYS]`): tych mod nie zmienia.

### 7. Zdarzenia

Wtyczka Uniona 1.0 podaje rdzeniowi listę funkcji. Mod wywołuje je w tych samych chwilach co Union na komputerze:

| Numer | Zdarzenie | Kiedy |
|---|---|---|
| 0 | `Game_Entry` | zaraz po wczytaniu wtyczek |
| 16 | `Game_DefineExternals` | wtyczka podaje swoje funkcje dla skryptów |
| 1 | `Game_Init` | przed pierwszą funkcją skryptów |
| 6, 7 | `Game_LoadBegin/End_NewGame` | nowa gra |
| 8, 9 | `Game_LoadBegin/End_SaveGame` | wczytany zapis |
| 10, 11 | `Game_LoadBegin/End_ChangeLevel` | przejście do innego świata |
| 17, 3, 18 | `Game_PreLoop`, `Game_Loop`, `Game_PostLoop` | w trakcie gry, ok. 60 razy na sekundę |
| 20 | `Game_ApplyOptions` | gracz zmienił ustawienia |

W pierwszej grze po uruchomieniu wysyłane jest tylko zdarzenie `End`, bo nie ma jeszcze poprzedniej gry do posprzątania. Zdarzeń zapisu gry
(4 i 5) mod jeszcze nie wysyła.

## Skrypty modyfikacji i DLL

Duże modyfikacje dzielą pracę między skrypty (`GOTHIC.DAT`) i DLL. W New Balance skrypty wołają funkcje, których zwykły Gothic nie zna, np. `RX_SetNpcVar`.
Dostarcza je `UNION_ABI.DLL`.

1. Przy starcie wtyczka zgłasza swoje funkcje. `UNION_ABI` ma ich 438.
2. Gdy skrypt wywoła funkcję, której nie ma OpenGothic, wykonuje się ta z DLL, z tymi samymi argumentami.
3. Zmienne skryptów leżą też w pamięci wtyczek i zmieniają się w obie strony. Wtyczka może też sama wywołać funkcję skryptu.
4. Modyfikacja może mieć własną klasę postaci z dodatkowymi polami. Tak robi New Balance.
5. Wtyczka może czytać pliki tekstowe modyfikacji (`.ini` i `.txt` w `System`, `_work` i `Data`), np. żeby sprawdzić jej wersję.

## Skrypty wtyczek: zParserExtender, Ninja i .patch

Na PC część modyfikacji nie przychodzi jako DLL, tylko jako skrypty wtyczek. Union wpina je w grę przy starcie. Moduł Union robi to samo, w JavaScript:

| Co | Gdzie leży | Co robi moduł |
|---|---|---|
| **zParserExtender** | `.d` i `.src` w `System/Autorun` (folder gry lub VDF) | kompiluje je w pamięci do skryptów gry. Obsługuje `META` (`Parser`, `Engine`, `Mod`, `After`, `MergeMode`, `NativeWhile`, `Namespace`, `Using`), hooki z `NAZWA_OLD()`, `namespace`, `while`/`break`/`continue` i `extern`. Pliki `.d` z podfolderów to skrypty API: wchodzą tylko przez `After` |
| **Ninja** | `Ninja/<ŁATKA>/` w VDF | kompiluje `Content_G1.src`, `Content_G130.src` albo `Content_G2.src` oraz `Menu`, `PFX`, `SFX`, `VFX`, `Camera` i `Fight`. Funkcje są podmieniane bez `_OLD`, jak w Ninja. Ustawia `NINJA_VERSION`, `NINJA_MODNAME` i `NINJA_ID_<ŁATKA>`, a `Ninja_<ŁATKA>_Init()` woła po `Init_Global` (w Gothicu 1 po `Init_<świat>`) |
| **Łatki `.patch`** | `System/*.patch`, `System/Autorun/*.patch`, także `System/` w VDF | czyta bloki `#engine`, `#patch` i `#disable`, zmienne łatki, `IF`/`ELSE`/`END`, opcje `@PLIK:SEKCJA:Klucz` i zapisy `HEX`/`INT`/`FLOAT`/`BOOL @adres = wartość`. Dane wpisuje do programu gry w pamięci wtyczek DLL, zanim wtyczki ruszą. Kodu starego silnika nie zmienia (patrz niżej). Zasady gry z łatek robi w JS (`lib/patchrules.js`) |

- Skrypty kompilują się przy każdej nowej grze i każdym wczytaniu zapisu. Plików gry moduł nie zmienia.
- Plik skryptu z błędem nie wchodzi wcale, także gdy należy do `.src` albo łatki Ninja, więc gra nie dostaje połowy łatki. Pozostałe pliki wchodzą normalnie.
- W zakładce **Union** jest wiersz **Scripts**. Pokazuje, co weszło, co pominięto i dlaczego (np. `for G1, the game is G2A`), a co ma błąd (plik i linia).
  Wyłączenie tego wiersza wyłącza wszystkie skrypty wtyczek i łatki od następnego wczytania gry.
- Nowe zmienne skryptów trafiają do zapisu gry. Zapis wczytany bez Uniona je pomija.
- Duże modyfikacje mieszczą się w pamięci modów (od 0.9.8). Kompilator nie robi obiektu z każdego symbolu, tylko z tych, których dotyka.
  Skrypty gry New Balance mają 270 tys. symboli. W 0.9.7 potrzebowały 219 MB przy limicie 192 MB, więc nic nie wchodziło (w logu `event 'parser': null`).
  Teraz potrzebują 83 MB na obecnym APK i 28 MB na nowym. Nowy APK daje też na czas kompilacji 384 MB więcej pamięci.
- Menu wtyczek rozumie bloki `namespace NAZWA { ... }` (np. `zUnionMenu.d` Uniona) i pomija skrypty nie dla menu (`zUnionTrigger.d`, `zUnionVob.d`).

**Łatki, które zmieniają kod starego silnika (od 0.9.9).** Prawie każda łatka `.patch` poprawia kod `Gothic2.exe`, a OpenGothic go nie wykonuje.
Do 0.9.8 moduł wpisywał takie zmiany do programu gry w pamięci wtyczek. Wtyczki wykonują tam tylko te funkcje, na które odpowiada moduł, a odpowiada na
nie od pierwszego bajtu. Łatka, która tam skakała do własnego kodu, psuła odpowiedź. Tak `Union.patch` (skok do `0x82DF6D`) psuł `UNION_ABI` z
New Balance: w logu było `the characters of the plugin are not made`. Teraz moduł rozpoznaje kod po sekcjach programu i wpisuje tylko dane.
Łatka z kodem jest w raporcie jako `not needed in OpenGothic`.

Część łatek zmienia zasady gry. Te moduł robi sam, zdarzeniami OpenGothic (`lib/patchrules.js`). Opis znanych łatek jest w `lib/patchinfo.js`:

| Łatka (New Balance, `AB_Patch.patch`) | Co robi | W OpenGothic |
|---|---|---|
| `DAM_DEX_OwnerGuild`, `DAM_DEX_OwnerGuild_123` | broń z `ownerGuild = 123` (86 broni: rapiery, sztylety złodziei) bije zręcznością, nie siłą | robi moduł (`combat:attributes`); na obecnym APK broń rozpoznaje po skryptach gry |
| `RETURNING2_10/11_STR_CROSSBOW` | kusza bije siłą, nie zręcznością | robi moduł, od nowego APK (zdarzenie strzału) |
| `RETURNING2_Disable HP/MP Regen`, `PC_HERO_No_equip_best_weapon` | bez samoczynnej regeneracji, bohater nie dostaje sam najlepszej broni | OpenGothic robi tak samo |
| `RETURNING2_1`–`9`, `zDontDeleteMonsters` | tarcze, potwory zostają przy zmianie świata | OpenGothic ma własne |
| `Mount1/2` | jazda z Returning 2.0 | New Balance jej nie używa |
| `FIRST1`–`3`, `EXPANDED_SAVE_SLOTS` | ochrona według prawdziwej gildii ofiary, 100 zapisów | brak |
| pozostałe 25 | poprawki starego silnika i renderera | niepotrzebne |

**Czego jeszcze nie ma:**

- Nowych funkcji silnika, które zParserExtender daje skryptom. Skrypt, który ich używa, nie wchodzi (`'NAZWA' is not known`).
- `Ninja_<ŁATKA>_Menu`, `NINJA_SYMBOLS_START*`, jednostek mowy (`OU`) i animacji z Ninja.
- Ikarusa i LeGo, które przynosi Ninja. Łatka, która ich chce, wchodzi tylko wtedy, gdy ma je sama modyfikacja.
- `Parser = Menu` z zParserExtender: `MENU.DAT` wczytuje się przed startem modów. Menu wtyczek obsługuje `lib/menus.js`, jak dotąd.
- W łatkach `.patch` z zasadami gry spoza `lib/patchinfo.js`: moduł nie wie, co robi ich kod (`#assembler`, `HEX` w kodzie). Są w raporcie jako
  `not needed in OpenGothic`, a łatki z zasadami gry trzeba dopisać do `patchinfo.js` i `patchrules.js`.

## Gdy wtyczka zawiedzie

Błąd wtyczki nie powinien zatrzymać gry:

- **Część pętli.** Pętla `UNION_ABI` to ok. 110 osobnych części. Gdy jedna zawiedzie, wyłącza się tylko ona, a reszta pracuje dalej.
- **Funkcja skryptów.** Funkcja z DLL, która zawiedzie, zostaje wyłączona, a skrypt dostaje 0, tak jak bez wtyczki.
- **Brakująca funkcja silnika.** 520 funkcji Gothica 2, których jeszcze nie odtworzyliśmy, na razie nic nie robi i oddaje 0 albo pusty tekst. Log wymienia każdą, której wtyczka użyła.
- **Zasłonięty ekran.** Gdy zawiedzie część wtyczki, a jej obraz na cały ekran nie zmienia się przez 3 s, mod przestaje go rysować.

Wyłączone części wracają po ponownym uruchomieniu gry. Miejsce i powód są w logu.

## Szybkość

- Pliki exe i DLL wczytują się tylko wtedy, gdy potrzebuje ich choć jedna włączona wtyczka.
- Wtyczki pracują najwyżej ok. 60 razy na sekundę, także na ekranie 90 lub 120 Hz.
- Gdy nic się nie dzieje, pracują ok. 30 razy na sekundę (`lib/rhythm.js`). Walka, okno lub klawisz wtyczki, lecący czar i zmiana ich obrazu przywracają
  pełne tempo. `[Union] bSavePower=0` zostawia pełne tempo zawsze.
- Gdy wtyczki zajmują więcej niż 1/3 czasu, mod uruchamia je rzadziej, najrzadziej co 66 ms. W klatkach pomiędzy zostaje ich ostatni obraz.
- Po 600 klatkach log podaje, ile milisekund zajmują: `the plugins that run as DLL take ... ms of a frame`.

- Gdy gra przycina, log pisze co 5 s linię `[frames]`: ile klatek trwało ponad 50 ms i na co czekała najdłuższa (mody, świat, interfejs, rysowanie, GPU).
  Od nowego APK świat jest rozbity na części: postacie (`the characters`), ich spostrzeżenia (`their perception`), skrypty gry, funkcje klatek
  Ikarusa, fizykę, zdarzenia modów i funkcje skryptów z modów. Skrypty gry i zdarzenia modów liczą się także w częściach, z których je wywołano.
- Log 0.9.8 z New Balance (Khorinis, początek gry): średnio 35–58 ms na klatkę. W najdłuższych klatkach świat zajmuje 50–78 ms, mody 2–16 ms,
  rysowanie 1–5 ms. Przycięcia robi więc ruch świata, nie wtyczki. Nowa linia `[frames]` pokaże, która jego część.
- Log `d249542b` (APK z podziałem świata): postacie 21–37 ms, ale w klatce 642 ms zmierzone części dają ok. 57 ms. Reszta jest poza pomiarem,
  dlatego nowy APK dopisuje `the animation` i `the rest` z liczbą przejść czekających na GPU. `[mem]` pokazuje rosnący swap (597 → 798 MB),
  czyli system wypycha pamięć gry. To też może dawać takie klatki.

Pomiar na telefonie (Xiaomi 25102PCBEG, Adreno 840, New Balance, wersja 0.9.3): wtyczki zajmują średnio **2,7 ms** na klatkę, a `UNION_ABI` wczytuje się **2,6 s**.

## Co działa, a czego jeszcze nie ma

Pełna tabela jest w [docs/UNION.md](docs/UNION.md#what-works).

**Sprawdzone na telefonie:** pasek doświadczenia (`Union_XP_Bar`), ognik (`Union_Ognik`) oraz start New Balance z `UNION_ABI` (szczegóły w [Postęp prac](#postęp-prac)).

**Sprawdzone tylko w testach na komputerze:**

- 27 z 30 wtyczek uruchomionych jako prawdziwe DLL przechodzi bez błędu. To nie znaczy, że każda robi już w grze wszystko.
- Okno alchemii New Balance: otwieranie, zmiana zakładki dotknięciem i zamykanie (0.9.4).
- Skrypty zParserExtender i łatki Ninja (0.9.6). Kod z kompilatora daje w maszynie ZenKit te same wyniki co w małej maszynie testów.
- Skrypty `System/Autorun` New Balance na prawdziwym `GOTHIC.DAT` (0.9.8): `BLANK.D` się kompiluje, w QuickJS z limitem pamięci gry, w ok. 1,2 s na komputerze.
  Menu `BassMusicController` daje wpis i stronę z 7 wierszami.

**Czego jeszcze nie ma:**

- Dodatkowe zmienne postaci z New Balance nie trafiają do zapisu gry. Po wczytaniu część mechanik zaczyna od zera.
- Części walki i ekwipunku, która zależy od nieodtworzonych funkcji silnika.
- Większości hooków w środku silnika, np. w rysowaniu ekwipunku i menu.
- Klawiszy dla DLL poza oknami: wtyczka, która czeka na klawisz w trakcie gry, go nie dostanie. W oknie z myszą działa „wstecz” (Esc).

## Postęp prac

### New Balance krok po kroku

| Co | Stan | Wersja |
|---|---|---|
| `UNION_ABI.DLL` wczytuje się (na telefonie 2,6 s) | działa na telefonie | 0.9.0 |
| Skrypty wołają funkcje z DLL (438 funkcji, 70 użytych w pierwszych minutach gry) | działa na telefonie | 0.9.0 |
| Nowa gra bez wyrzucania | działa na telefonie | 0.9.1 |
| Początek u Xardasa bez obcych rozmów, poziom 0 | działa na telefonie | 0.9.2 |
| Pętla wtyczki (ok. 110 części) | działa na telefonie, jedna część wyłączała się do 0.9.3 | 0.9.3 |
| Zaciemnienie ekranu znika samo | działa na telefonie | 0.9.3 |
| Ustawienia z `Gothic.ini` | sprawdzone w teście | 0.9.3 |
| Okno alchemii bez białych pól, obsługa palcem, zamykanie | sprawdzone w teście, czeka na telefon | 0.9.4 |
| Pozostałe okna z myszą (kuźnia, runy, gotowanie…) | powinny działać tak samo, niesprawdzone | 0.9.4 |
| Wytwarzanie przedmiotu w oknie | niesprawdzone | |
| Zmienne postaci w zapisie gry | do zrobienia | |
| Walka i ekwipunek liczone przez DLL | do zrobienia | |
| Klawisze New Balance w trakcie gry (przyciski na ekranie) | bieg, przywołańce, strzały i bełty: od 0.9.59 (`lib/hotkeys.js`), czeka na test; reszta klawiszy do zrobienia | |
| Przycięcia w grze (20–45 kl./s) | według logu 0.9.8 zwalnia ruch świata (50–78 ms), nie wtyczki; nowy APK rozbije go na części w linii `[frames]` | |
| Biały ekran wczytywania nowej gry | `LOADING.TGA` wczytuje się (512x512); nowy APK rysuje go z przezroczystością na czarnym tle | |
| Czarny ekran w rozmowie z Xardasem (New Balance) | kamera `EVT_START_CAM` bez punktów celu miała kąty NaN; działa na telefonie | APK 25.12 |
| Wywrotka przy `Wld_InsertNpc` → `B_RefreshAtInsert` → funkcja z DLL (`SIGSEGV`, adres `0x18`) | gra padała przy zapisie błędu skryptu do logu; nowy APK zapisuje błąd bez wykonywania kodu moda, a `crash.log` podaje linię `in a mod:` | |
| Czarny ekran wczytywania | `LOADING.TGA` New Balance jest pusty (biały i cały przezroczysty): obrazek daje `UNION_ABI` w haku `oCGame::OpenLoadscreen`. W 0.9.13 hak dostawał `gameStart` = 1 i od razu kończył (wtyczka wybiera obrazek tylko przy 0, w oryginale 1 jest tylko przy starcie programu). 0.9.14 podaje 0, a hak liczy obrazki `LOADING_<świat>_NN-C.TEX` przez pliki silnika (`lib/files.js`). Log: `the picture of the loading of ... from the hooks of oCGame::OpenLoadscreen` | 0.9.14 |
| Przyspieszenie (spadki do 15 kl./s) | każdy krok świata to 20–65 ms postaci; przy 3x było coraz więcej kroków na klatkę i gra szła wolniej niż bez niego. Nowy APK: najwyżej dwa kroki po 75 ms | |
| Wilk nie atakuje, bohater nie zakłada łachmanów, okna alchemii i demonologii | `UNION_ABI` ma 309 haków; log 0.9.15: działają 4 (`GetAttitude`, `CanUse`, `OpenLoadscreen` i cios), pełna lista 308 brakujących: 141 na początku funkcji, 87 z nazwą, 53 wewnątrz funkcji (wywołania), 27 w tablicach klas. `EquipItem` i `AssessEnemy_S` wtyczka tylko woła. Nowy APK (0.9.16) daje miejsca zakładania i zdejmowania (`Equip`, `EquipArmor`, `EquipWeapon`, `EquipFarWeapon`, `UnequipItem`, `AddItemEffects`, `RemoveItemEffects`) i `ChangeAttribute`, 0.9.17 wrogość, zmysły, linię wzroku, potwora, wyciąganie broni, śmierć i podnoszenie, 0.9.18 rozkazy walki AI, części ciosu, czary, zapis i wczytanie, skrypty startowe, zmianę poziomu, dialogi, handel i dokumenty: razem 51 haków `UNION_ABI` ma miejsce w grze. Reszta to głównie wnętrze starego silnika (animacje, fizyka, kamera, rysowanie, menu) oraz miejsca wewnątrz funkcji i w tablicach klas. Alchemia czeka na `crash.log` | |
| Kroniki Myrtany: nikt nie rozmawia | log 0.9.14: `ISHEROINVISIBLE{ PC_HERO.AIVAR[4]=1 ...}=1`. `AIVAR[4]` (`AIV_INVINCIBLE`) bohatera ustawia rozmowa; po pierwszej rozmowie zostawało 1. Kroniki zerują je w pętli `ZS_Talk`, gdy `INFOMANAGER_HASFINISHED` = 1, a to daje hak Ikarusa na `oCInformationManager::Update`, którego gra nie wołała. Log 0.9.15: rozmowy z Ezekielem, Maiwen, Vrazką i Jornem po kolei, `PC_HERO.AIVAR[4]:=0` po każdej | APK 26.12 |
| Kroniki Myrtany: wtyczki `ZCREDITS`, `ZLOCALIZEDLOGENTRIES`, `ZVIDEOSUBTITLES` (0 haków) | wszystkie ich haki są wewnątrz funkcji silnika (wywołanie w `oCLogManager::Archive`, `LoadParserFile`) albo w tablicach klas odtwarzacza filmów, których OpenGothic nie wykonuje. Napisy filmów i dziennik w innym języku potrzebują własnego miejsca w grze | |
| HEDIN_AUTOQUICKLOOT: „a part of it is off” | wtyczka woła `zCView::GetViewport` (`__fastcall`), bez odpowiedzi; 0.9.16 (nowy APK) odpowiada | |
| Kroniki Myrtany: `OCNPC.INVENTORY2_OCITEMCONTAINER_CONTENTS` przy starcie | Ikarus nie miał listy przedmiotów postaci; naprawione w nowym APK | |
| Mody z Ikarusem o 53–74 tys. symboli nie startowały (`std::bad_alloc`) | blok symboli zajmował adresy programu gry; naprawione w nowym APK | |
| Skrypty `System/Autorun` (`BLANK.D`, `BassMusicController`) | nie wchodziły przez brak pamięci; naprawione, czeka na telefon | 0.9.8 |
| Czerwony napis „Plik z lokalizacją Khorinis nie pasuje do modyfikacji” | `UNION_ABI` nie znajdował dwóch punktów świata; naprawione, czeka na telefon | 0.9.8 |
| Skrypty `System/Autorun` wchodzą (`BLANK.D` w 736 ms) | działa na telefonie | 0.9.8 |
| 14 łatek z `System/` w `AB_Scripts.vdf` (`AB_Patch.patch` i in.) | nie były czytane; naprawione | 0.9.9 |
| Postacie wtyczki (`the characters of the plugin are not made`) | `Union.patch` psuł `CreateNpc`; naprawione, czeka na telefon | 0.9.9 |
| Broń złodziei na zręczność, kusze na siłę (`AB_Patch.patch`) | zrobione w module, kusze od nowego APK | 0.9.9 |

### Kroniki Myrtany

| Co | Stan | Wersja |
|---|---|---|
| Wtyczki wczytują się (0,8 s, 4 DLL) | działa na telefonie | 0.9.3 |
| Wczytanie świata | zapychało pamięć przez błąd w odczycie pliku świata; naprawione, czeka na telefon | 0.9.5 |
| `zCredits` (napisy końcowe, 1 funkcja dla skryptów) | niepotrzebna: jej miejsc w silniku OpenGothic nie wykonuje, więc nic nie robiła | 0.9.102 |
| `zVideoSubtitles` (napisy w filmach) | niepotrzebna: jej miejsc w silniku OpenGothic nie wykonuje, więc nic nie robiła | 0.9.102 |
| `zLocalizedLogEntries` (wpisy w dzienniku) | niepotrzebna: jej miejsc w silniku OpenGothic nie wykonuje, więc nic nie robiła | 0.9.102 |
| `GothicEngineImproveLoadSpeed`, `zGamepad`, `JoyShockLibrary`, `zMouseFix`, `zBinkFix`, `zUnionUtils` | niepotrzebne w OpenGothic | |
| Start bez czerwonej ramki (`OCNPC.INVENTORY2_OCITEMCONTAINER_CONTENTS`) | działa na telefonie | APK 25.12 |
| Pierwsza rozmowa (Jorn na statku sam zagaduje) | działa na telefonie | APK 25.12 |
| Rozmowy zaczęte przez gracza | działają z każdym, na telefonie | 0.9.15 |

Od 0.9.102 Union nie zmienia nic w grze, która ma LeGo w skryptach (`lib/lego.js`), poza hakami działających wtyczek. Skrypty Kronik korzystają z Ikarusa i LeGo. Te obsługuje sam OpenGothic, bez Uniona, patrz [docs/IKARUS.md](docs/IKARUS.md).

### Inne modyfikacje

Union bierze wtyczki z plików tej modyfikacji, którą uruchamiasz, więc nie trzeba go ustawiać osobno dla każdej. To, ile z nich działa, zależy od samych
wtyczek. Na telefonie sprawdzaliśmy dotąd tylko New Balance i Kroniki. Log innej modyfikacji pokaże, czego jej brakuje.

### Co z logiki zostało w C++ (przegląd z 28.12.2026)

W silniku (walka, postacie, ekwipunek postaci, strzały, czary) są już tylko miejsca zaczepienia i przełączniki dla JS. Okna i paski też są już przeniesione (0.9.112–0.9.114). W C++ zostało samo rysowanie okien gry i tego, co poda moduł: obrazki kratek i zakładek, ikony i znak „Nowy” na kratkach, kolory, przełączniki z `hud.configure` i `inventory.configure`.

### Dziennik

| Data | Wersja | Co się zmieniło | Wynik na telefonie |
|---|---|---|---|
| 2.01.2027 | 0.11.18 (zip) | gracz: w New Balance nie ma „Wiśni trolla”. `ITPL_SUPER_HERB` jest w skryptach (w oryginale „Вишня троллей”), ale polska nazwa była zgadnięta. Teraz `shownNames` czyta ją z początku funkcji przedmiotu (`name = "..."`). Bez `RX_WISPSHOWPERMPLANTS` karty są szare | testy; w grze czeka |
| 2.01.2027 | 0.11.17 (zip) | gracz: ognik New Balance nie pokazuje liczby roślin i tabliczek. `PlantsInLoc`, `PlantsRareInLoc`, `FindPlates`, `FindPlants`, `RX_ShowWispRare`, `RX_ShowWispStone` czytają listę rzeczy świata z pamięci wtyczki, a tam jej nie ma: odpowiada `lib/wispsight.js` (przez `instead`). Świat przeglądany `items.nearby` po 60 m, 4 ms klatki, tylko w rozmowie z ognikiem i na jego stronie w oknie NB. Rośliny zabiera `UNION_WISP_TAKE` (`Wld_DetectItem` przy ogniku przestawionym na chwilę). Podgląd: `camera.look`. Shift+C = `KEY_MONSTER_DIALOG` | testy; w grze czeka. W logu `[wisp] ... places in ... ms`: ile trwa przejrzenie świata na telefonie |
| 2.01.2027 | 0.11.16 (zip; płomień dokładnie na pochodni: APK) | okno NB: kafelek ognika z amuletu (`lib/summonedwisp.js`, to samo co zakładka i Shift+F5). Gracz (zrzut): pochodnia nie świeci. `Ext_PutInSlot` daje `ITLSFIRETORCH` na `BIP01 L HAND`, most rysował samą siatkę bez `C_ITEM.EFFECT` (`SPELLFX_FIRE_TORCH`; latarnia `SPELLFX_WARCANDLE`, `BIP01 L THIGH`). C++: `npc.setDecor(slot, instance, true)` daje efekt na kości; starsza aplikacja: `lib/wornlight.js` (miejsce ręki na oko) | testy na komputerze, w grze jeszcze nie |
| 2.01.2027 | 0.11.15 | przywołańcy znowu pod własnym przyciskiem (miejsce 2, „STWORY”, `bButtonSummons`), otwiera rozkazy od razu; okno NB ma strony po 6 kafelków ze strzałką z boku; nowe części: styl walki (`RX_QuickPanel_ChangeAnim`, numer pisze `UNION_QUICKPANEL`), narzędzia (`RX_QuickPanel_*`), przepisy (`KEY_CRAFTREC`), dary bogów (`KEY_KARMA_MENU`). Nie dodane: ciosy pięściarza i wojownika Adanosa, zestawy ekwipunku (układa się je klawiaturą w plecaku) | testy na komputerze, w grze jeszcze nie |
| 2.01.2027 | 0.11.14 | okno NB: kafelek druida szary bez `RX_ISDRUIDWAY` = 1 i bez poznanej przemiany. Od gracza po 0.11.13: „Opisy przemian” otwierają się | testy na komputerze, w grze jeszcze nie |
| 2.01.2027 | 0.11.13 | okno NB zamiast przycisków SnC, amunicji i przywołańców (`lib/nbwindow.js`, `nbicons.js`, `nbsize.js`, `itemuse.js`): kafelki, wybór gracza z 4 wariantów; `AST.bHideBadFocus` przez `setSetting`, przemiana druida przez `UNION_DRUID_SHAPE`; `fill` gry obcina do pikseli, więc paski są do nich wyrównane. Przywołańcy, którzy nie mogą dojść, stają za bohaterem (`lib/followers.js`) | testy na komputerze, w grze jeszcze nie |
| 2.01.2027 | APK (C++) | orki w powietrzu, przyczyna z `ORCCITY.ZEN` od gracza: stół to 2 × `GRAVE_ORCOBERST_FULL1.MDS` jako dekoracja (nie mob). `Pose::mkBaseTranslation` odejmuje przesunięcie korzenia szkieletu, `PhysicMesh::setObjMatrix` brał `skeleton->tr` z nim, więc kolizja stała ok. 1,3 m obok; moby miały `syncPhysics()`, dekoracje nie. `ObjVisual::syncPhysics(obj)`: kolizja z tej samej pozy co obraz | **potwierdzone** (zrzut): orki stoją na podłodze |
| 2.01.2027 | APK (C++) | `btTransform::inverse` transponuje macierz: skala 0.5 w macierzy voba daje kolizję 4 razy za dużą (przyciętą do pudełka małego obiektu), 2.0 cztery razy za małą. `common/physics/scaledmesh.h`: skala idzie do `btScaledBvhTriangleMeshShape`. `[move] blocked by NAZWA at …, scale …`, `mesh` w `world.ray`. W `ORCCITY.ZEN` żaden z 2383 vobów nie ma skali, więc to nie był stół | czeka |
| 1.01.2027 | 0.11.12 (zip) | gracz (2 zrzuty): orki w mieście orków wiszą. Log: dwóch „Elitarny czarny ork dowódca” `has no free place at the level of its point (11933 567 -1424, ground 559), it stands at 11933 658 -1424`: punkt w bryle obiektu, `isReachable` w `fixNpcPosition` odrzuca ze środka każde miejsce na podłodze, drugie przejście bierze blat. `lib/beside.js` w `waypoints.js`: miejsce obok, widoczne znad obiektu (nie za ścianą), najwyżej 3 razy na postać; tylko `object` z `world.ray`, nie siatka poziomu | **nie działa:** dalej wiszą, w tym miejscu jest niewidzialna kolizja, bohater też nie przejdzie |
| 1.01.2027 | 0.11.11 (zip) | gracz (zrzut): przy wczytywaniu czarny ekran z samym paskiem. Wtyczka (0x10301f40) bierze tylko `LOADING_<świat>_NN`; przy wczytaniu zapisu z miasta lub kopalni orków (jeden obrazek bez numeru) zostawał pusty `LOADING.TGA`; zmiana świata podaje `LOADING_<świat>.TGA` sama, dlatego tam było dobrze. `ownPicture` w `lib/hooks.js` | **potwierdzone:** obrazek jest |
| 1.01.2027 | 0.11.10 (zip) | gracz: w kopalni orków czerwony napis, że obiekty są źle załadowane. To `RX_Message_OrcMineBroken`: `UNION_ABI.DLL` 0x100C0EA0 szuka `MOB_EVT_TRAILER_17` przez `oCWorld::SearchVobByName` i sprawdza, czy stoi do 50 cm od 2093,6 −2620 −484,2. `lib/worldsearch.js` znał tylko punkty świata, więc odpowiadał 0. Teraz dla nazw z `OBJECTS` odpowiada `world.vob` z prawdziwym położeniem | czeka: wejście do kopalni orków |
| 1.01.2027 | 0.11.9 (nowy APK + zip) | gracz (log z `[measure]`): 52–55 ms na klatkę w mieście orków koło Farroka. Koszt to nie interpreter, tylko odpowiedzi: `GetEquippedMelee/RangedWeapon` ≈ 4,5 ms (cały plecak czytany na nowo, też po każdym `CallFunc`) i malowanie postaci przy każdym externalu (ok. 300 razy na klatkę, ~100 AIVAR w obie strony w JS). `focus.stamp()` (skrót plecaka; flagi dalej przywracane co klatkę, całość co 1 s i gdy wtyczka coś zabrała lub dała), `union.follow` (`version` 8, 0,6 zamiast 26 µs na PC). `lib/measure.js`: pomiar przy wolnym obrazie i externale po nazwach. Czerwony komunikat w kopalni orków: w logu go nie ma, kandydat z `RX_CHECKLOOP` to „Nieznana siła cię przeniosła!”; odtąd `[red]` w logu | **miasto orków 22 ms na klatkę** (log), klatka wtyczek 4,4 zamiast 10–14 ms, `GetEquippedMeleeWeapon` 0,2–0,3 ms; `[red]` puste, napis pisze sama wtyczka (patrz 0.11.10) |
| 1.01.2027 | 0.11.8 (zip; przyspieszenie i pomiar: APK) | gracz (zrzut): spadki klatek, szkielety bez ciała, krwiopijca dalej gada. **Szkielety:** `ZS_MM_ALLSCHEDULER` daje `ITAR_HELM_SKEL_*` przez `AI_EquipArmor`, silnik ma jedno miejsce na zbroję; `lib/npchelmets.js` wiesza hełm na `BIP01 HEAD` (`setDecor`), zbroja zostaje, ochrona hełmu doliczana raz. **Krwiopijca:** wtyczka (0x102470f0) ustawia `HEROTRANS` tylko przy gildii > 21 i `HasBodyStateModifier(0x1000)`, na co moduł nie odpowiadał; do tego `UNION_SILENT` (głos 0). **Klatki:** interpreter x86: płaska tablica stron w `GuestMem`, `rep movs/stos` blokami, więcej rozkazów w `quick()`, parzystość liczona dopiero na pytanie; porównany ze starym na prawdziwym `UNION_ABI.DLL` z losowymi danymi: bez różnic poza miejscem w komunikacie błędu (bajt dalej). `union.measure` (`version` 7), `lib/measure.js`. Oczekiwania `union_test.cpp` były nieaktualne (moduł sam pyta o `oCNpc::EquipItem`). Gracz: nie optymalizować kosztem SI ani opóźnień w grze | **potwierdzone:** szkielety mają ciała, lot krwiopijcy bez okrzyków, nowy APK działa; spadki zostały w mieście orków |
| 1.01.2027 | 0.11.7 (zip) | gracz: czy działa teleportacja z pierścienia. Nie działała: `ITRI_TELEPORT_*`, `ITRI_RITUALPLACE`, `ITRI_XARDASPLACE`, `ITRI_KREOLPLACE`, `ITRI_UNKNOWNRING` mają `ITEM_RING`, `ON_STATE` i schemat MAP, bez `ON_EQUIP`, a `Inventory::implUse` zakłada po samej fladze; tak samo `ITMI_SLEEPSACK` (`ITEM_BELT`). `lib/usedjewels.js`: na czas `oCNpc::EquipItem` zdejmuje flagę z przedmiotu (`UNION_ITEM_FLAGS`), więc gra go używa, potem ją oddaje; haki `oCNpc::Equip` i `EquipItem` nie są pytane | do sprawdzenia |
| 1.01.2027 | 0.11.6 (zip) | gracz: trzy rzeczy z listy `braki-touch-ui` (rytuał, Duch Baldara, napisy). **Rytuał:** `PERC_ASSESSPLAYER` wymaga `oCNpc::CanSense`, a Vatras w `ZS_CIRCLE` patrzy w środek kręgu; `lib/ritual.js` odpowiada SEE do 5 m. `B_CHECKHEALTH` ma w skrypcie `aivar[36] == TRUE;` zamiast przypisania, więc `AI_WaitMS(250…3000)` szło w każdej pętli: aivar jest ustawiany, a pętla kręgu idzie bez haka wtyczki (`PLAIN`). Nowa warstwa `before` w `lib/places.js` (pytana przed `first`), bo `first` tego miejsca bierze i oddaje `lib/guides.js`. **Kruk:** `lib/ravenghosts.js` w fazie `RX_AD_BOSS7_LASTSTAGE`. **Napisy:** `CGameManager::ExitSession` (0x425790) nic nie robiło; teraz woła `ExitSession()` skryptów, tylko gdy `RX_TITLESSTARTED`=1, bo wtyczka woła to też przy drugiej „Nowej grze” (0x102FF11B). POMIŃ wciska Escape dla pętli wtyczki | do sprawdzenia |
| 31.12.2026 | 0.11.5 (zip) | gracz (zrzut): krwiopijca ma koronę na ogonie, napis o chodzeniu nago, teleport zdejmuje koronę i chyba trofeum. Przyczyny: `TransformBack` zabiera cały plecak, więc `lib/worn.js` widział `itemCount` 0 i zdejmował koronę (jej `ON_UNEQUIP` na zwierzęciu, premia zostawała); ozdoba modelu trzyma się nazwy kości, której zwierzę nie ma, i nie dało się jej już zdjąć. `HERO_POISONED` ostrzega raz (`WARNNAKEDDAY`), gdy `Npc_HasEquippedArmor` daje 0. Teraz: `worn.turns()` w miejscu `oCNpc::CopyTransformSpellInvariantValuesTo`, przerwa na czas przemiany, `UNION_NAKED_TOLD` w skryptach, ponowne rysowanie po skoku > 20 m. Że sam teleport w obrębie świata coś zdejmuje, z kodu nie wynika: patrz linie `[worn]` w logu | testy; czeka na sprawdzenie w grze |
| 31.12.2026 | 0.11.4 (zip) | gracz: „już jest zajebiście, ale pierwszy cios nie odejmuje punktów życia”. Log 0.11.3: krwawienie schodzi (ok. 50 co sekundę), każdy cios `50000 -> 50000`: `OnDamage_Hit` wtyczki kończy się na `oCNpc::CompleteHeal` (`0x736720`). Ta funkcja jest teraz w `lib/objects.js` i podaje, ile zabrał cios; `lib/trample.js` odejmuje to w następnej klatce | działa (gracz) |
| 31.12.2026 | 0.11.3 (zip) | gracz: 0.11.2 wciąż źle; ma być 50000 na początku ciosu, potem np. 48500 aż do następnego. `lib/trample.js`: pełne zdrowie tylko przed `oCNpc::OnDamage`, między ciosami wzrost zdrowia jest cofany (`hold`), każda zmiana w logu `[dummy]` | działa: zdrowie zostaje do następnego ciosu |
| 31.12.2026 | 0.11.2 (zip) | gracz: na PC każdy nowy cios zaczyna od 100% zdrowia kukły, u nas w kombinacji ubytki się sumują. W `UNION_ABI.DLL` leczenie jest w `OnDamage_Hit` (`CompleteHeal`) i co 1000 ms w `ProcessNpc` (`0x100AA320`); w logu 0.11.1 kukła ma przy każdym ciosie 50000, więc przyczyna sumowania nieustalona. `lib/trample.js` leczy sam przed każdym `oCNpc::OnDamage` i co 1000 ms, z logiem `[dummy]` | źle, poprawione w 0.11.3 |
| 31.12.2026 | 0.11.1 (zip) | log 0.11.0: po dwóch ciosach w kukłę `AI_ONDEAD_COMMON` i 1 punkt doświadczenia, potem „nothing is in the focus”. `TrampleMeatbugs` w `lib/tools.js` patrzył tylko na gildię, a `MST_DEFAULT_AIM` ma `GIL_MEATBUG`. Nowe `lib/trample.js`: chrząszcz to `AIV_MM_REAL_ID` = `ID_MEATBUG` i model `MEATBUG` (w G1 sam model); martwe kukły (`ID_TRAINING_AIM`) wstają na swoim miejscu | działa: kukłę da się namierzyć |
| 31.12.2026 | 0.11.0 (APK + zip) | 40 zapasowych mostków `Scripting::Place` (tabela „Spare places” w `docs/MODS.md`), nikt ich jeszcze nie używa; test `tests/js/union_bridges.test.js` pilnuje, że bez moda nic nie robią. `common/sound/wavfile.cpp` czyta pliki WAV, których nie umie Tempest (24/32 bity, float, MP3, ucięte), dopiero gdy zwykły sposób zawiedzie | czeka na sprawdzenie |
| 31.12.2026 | 0.10.4 (zip) | log 0.10.3: „the hero aims with the camera”, a gracz ma wyłączone wolne celowanie magią. `lib/aimwalk.js` dawał `freeAim` z `AutoAIM` (łuk) także czarom; teraz z runą w ręce decyduje `bToggleNontargetMagic` | czeka na sprawdzenie |
| 31.12.2026 | 0.10.3 (zip) | log 0.10.2: gracz rzucał tylko Błysk (7 razy), a `lib/blink.js` puszczał `SPELLFX_TELEPORT_CASTNOSOUND` bez dźwięku. `lib/spellsounds.js` bierze dźwięk z `SPELLFX_TELEPORT_CAST`, `SPELLFX_TELEPORT` albo `MFX_TELEPORT_CAST`; w logu dźwięk każdego czaru bohatera | czeka na sprawdzenie |
| 31.12.2026 | 0.10.2 (zip) | Union znów działa w Kronikach: wtyczki DLL, koło, paski i ustawienia. Wyłączone są tam tylko reguły gry (`movers`, `engineways`, `guides`, `hitrules`, `sight`, `fightreach`, `waypoints`, `fightmoves`, `mobstates`, `mobtries`, `moverparts`, `doors`), bo robi je silnik z poprawkami Quple. `main.js` usunięty | czeka na sprawdzenie |
| 31.12.2026 | 0.10.1 (APK + zip) | modułu `mods/union` nie ma już w APK (`embed_builtin_mods` w `CMakeLists.txt`): to osobny mod „Union + New Balance”, który gracz dodaje i włącza. Mostki w C++ zostają | czeka na sprawdzenie |
| 31.12.2026 | 0.10.0 (APK) | scalona gałąź `upstream-touch-ui` Quple (Kroniki, muzyka, skoki, dziennik, launcher). Kroniki obsługuje już tylko silnik: z Uniona wyszły `archolos`, `companions`, `equipweapon`, `recordings`, `scripthooks`, `scriptjournal`, `scriptworld`, `unread`, `guildvalues`, `attackstart` i mosty tylko dla nich (`scripts.hook`, `music.recorded`, `world.rain`, `journalTopics`). `main.js` nie włącza moda, gdy `GothicJS.modification` to Kroniki. New Balance zostaje jako mod do Gothica II z Unionem | czeka na sprawdzenie |
| 30.12.2026 | 0.9.173 (zip) | odskok zwierzęcia (`T_FISTPARADEJUMPB`) był w grze pełnym unikiem. `oCAniCtrl_Human::CanParade` Gothica 2 (0x6B15B0) uznaje odskok tylko z bronią 1H/2H; reguła w `lib/hitrules.js`, pod hakiem New Balance. Gothic 1 (0x6284C0) nie ma tego warunku | czeka na test |
| 30.12.2026 | 0.9.172 (zip) | Kroniki: ciosy z bliska nie trafiały w ścierwojady, bo `Npc::fightPoint` bierze `rootTr` ze szkieletu, a u nich leży on 106 cm za środkiem ciała. `lib/fightreach.js` odpowiada na `oCNpc::GetFightRange` jak `oCNpc::IsInFightRange` i `IsSameHeight` oryginału. Tylko gdy nie działa wtyczka DLL, więc New Balance liczy po swojemu | trochę lepiej: zasięg działa, ale 25 z 66 trafień to uniki odskokiem (0.9.173) |
| 30.12.2026 | 0.9.171 (zip) | Kurt (Q106): postać odesłana na `TOT2` nie ma tam ziemi i spada bez końca (log: 1000 km), a `setPosition` w `implGoTo` nie zeruje `fallSpeed` w `MoveAlgo`, więc po powrocie przelatuje przez podłogę. `lib/waypoints.js` przegląda po 16 postaci na klatkę (`npcs.byId`), zeruje prędkość przez `setPuppet(true/false)` i stawia na podłodze przy punkcie rutyny | działa: Kurt staje na podłodze i zagaduje |
| 30.12.2026 | 0.9.170 (APK) | Kroniki: Kurt po nocy (Q106) nie zaczynał rozmowy, bo `implGoTo` stawia postać dalszą niż 60 m na `groundPos` punktu, a punkt pod podłogą domu daje ziemię głęboko pod nim. `lib/waypoints.js` stawia ją na podłodze przy punkcie (działa z samym zipem). Jorn tyłem do Marvina: `AI_AlignToWP` w oryginale (0x6EE3A0) bierze najbliższy punkt trasy, OpenGothic ostatni, do którego postać szła; reguła w tym samym pliku, mostek: miejsce `oCNpc::EV_AlignToFP`. Linie `[routine]` w logu | Jorn działa (obaj patrzą na rzekę); Kurt nie: przyczyną było spadanie (0.9.171) |
| 30.12.2026 | 0.9.169 (zip) | reguła z 0.9.168 (`lib/guildvalues.js`) wywoływana z „tick”, a nie z `frame()`, która bez wtyczki DLL (`runtime === null`, czyli w Kronikach) od razu się kończy; test całego `index.js` w `union_lego.test.js` | działa: bandyta idzie, scena na moście i dalsze rozmowy przeszły |
| 30.12.2026 | 0.9.168 (zip) | bandyta z Q105 (Kroniki) stał na moście: gildia `GIL_FRIENDLY_HUMAN` (63) nie ma wiersza w `Gil_Values`, więc `TURN_SPEED` i `SLIDE_ANGLE` były 0 (bez obrotu, każda nierówna podłoga jako stok). `oCAniCtrl_Human::SetScriptValues` pomija zera i zostawia wartości z `zCAIPlayer::SetVob`; to samo robi `lib/guildvalues.js` dla gildii bez żadnych wartości | nie działa: reguła nie była wywoływana w Kronikach (0.9.169) |
| 30.12.2026 | 0.9.167 (APK) | ognisko goblinów z Q105 (Kroniki): `Q105_MOVER_GOBLINCHEST` wysuwa je spod ziemi, a `Vob::saveVobTree` nie zapisuje zwykłych `zCVob`, więc po wczytaniu drewno i płomienie wracały pod ziemię, a światło i skrzynia zostawały na górze. Miejsce `zCMover::Unarchive` + `lib/moverparts.js`: dzieci ruchomego obiektu (klatka inna niż 0) idą za nim. W logu `[mover] … is at its key …` | mostek działa (linia `[mover]` w logu z Kronik), czy widać płomienie: czeka na test |
| 30.12.2026 | 0.9.166 (zip) | skakanie kamery w Silbach (Kroniki): `oCMobInter::StartInteraction` postaci bez miejsca przy ławce czy łóżku kosztowało ok. 13 ms (`fixNpcPosition` do końca) i wracało w każdej klatce, u dalekich 4 razy na sekundę. Teraz następna próba po 1, 2, 4 i 8 s (`lib/mobtries.js`). W logu `[slow]` i `[memory]` (`lib/slowlog.js`). Zostają rzadkie klatki 57–100 ms w „the mods”, co 0,5–2 min, są też w logach z 0.9.160 i 0.9.163 | przyczyna potwierdzona w logu (postać przy ławce, 18–23 ms), płynność kamery czeka na test |
| 30.12.2026 | 0.9.165 (zip) | walka jak w `oCNpc::FindNextFightAction`: czekanie i obrót blisko wroga nie są już odskokiem, po trafieniu nie ma kroku w bok (`lib/fightmoves.js`, linie `[moves]` w logu). Kroniki: stary kod skryptów przeglądany raz dla wszystkich naszych skryptów (8,1 → 0,7 s na komputerze). New Balance: adresy z `FindEngineAddress` zapamiętane w `storage` (`lib/engineaddresses.js`, 2,7 → 0,5 s od drugiego startu) | działa: kretoszczur, start New Balance, wczytywanie Kronik (pierwsze 24,3 → 16,8 s, następne 12,4 → 5,4 s) |
| 30.12.2026 | 0.9.164 (APK) | Kroniki: niskie zwierzę (kretoszczur) nie widziało bohatera, bo OpenGothic patrzy od kości głowy, a `oCNpc::CanSee` od czubka ciała; w Kronikach `GetNextEnemy` bierze tylko widzianego wroga. Reguła w `lib/sight.js`, mostek: miejsce `oCNpc::CanSee`, linie `[sight]` w logu. Panel edytora przycisków przesuwany za pasek | **wzrok działa** (kretoszczur widzi bohatera, linia `[sight]` w logu); przesuwanie panelu czeka na test |
| 30.12.2026 | 0.9.163 (zip) | QuickLoot: jedno stuknięcie ZBIERZ zbiera wszystko w zasięgu, bo wtyczka z PC działa w każdej klatce, dopóki klawisz jest wciśnięty (`KeyPressed`, potem `oCNpc::CollectFocusVob`); ustawienie „Zasięg zbierania”, cudze rzeczy tylko celowo. Ta sama poprawka w czystym Unionie 1.1 (bez New Balance i Kronik, zip na czacie) | czeka na test |
| 30.12.2026 | 0.9.162 (APK) | napis nad „Ustawienia” i ekran zapisów Kronik po polsku: `GameMenu` woła `scanPolish()` przy otwarciu każdego menu, bo słowa („Nowa gra”) są tylko w menu głównym (za zgodą gracza, jedna linia w C++) | czeka na nowy APK |
| 30.12.2026 | 0.9.161 (zip) | strony Uniona w opcjach Kronik po polsku: `GameMenu::scanPolish` szuka słów menu głównego, w opcjach Kronik ich nie ma i gra podaje `en`; `lib/language.js` poznaje język po nazwach zakładek (`menu:categories`). Napis „CUSTOMIZE YOUR ADVENTURE” i ekran zapisów rysuje C++, bez zmian. Jorn po rozmowie z Kurtem (Q108): scenka `Q108_MEETING` rusza dopiero przy karczmie, potem `Q108_ENDKURTJORNTRIALOG` daje mu rutynę `MEETINGWITHKURT` (krzesło `VILLAGE_PUB_ROOM01_CHAIR`), więc odchodzi zgodnie ze skryptem | czeka na sprawdzenie języka |
| 30.12.2026 | 0.9.160 (zip) | log: bohater stoi, nic nie jest w celu: co ma przed sobą i gdzie są najbliższe używalne drzwi (`lib/doors.js`), żeby odróżnić drzwi-dekoracje od błędu | to nie błąd, tylko fabuła: 21 drzwi domów w Silbach (`VILLAGE_DOOR_01`-`21`) to ruchome elementy, a nie drzwi z klamką. `Q102_BLOCKSILBACH` zamyka je po skoku ze statku, `Q103_UNLOCKVILLAGE` otwiera przy pierwszym śnie w karczmie (łóżko `VILLAGE_PUB_ROOM02_BED01`). W logu 8ab9b4b5 bohater mówi `DIA_Marvin_Q102_VillageTooFar`, co gra puszcza tylko przed tym snem. Gracz: po śnie drzwi działają |
| 30.12.2026 | 0.9.159 (zip) | drzwi w celu jak w oryginale (`oCNpc::CollectFocusVob` 0x733A10, `oCNpc::FocusCheck` 0x7331C0: promień z piersi do 95% drogi do środka obiektu, sam obiekt pominięty, punktów `ZS_POS` nie sprawdza). `Interactive::canSeeNpc` chce też widzieć `ZS_POS`; `lib/doors.js` odpowiada w miejscu `oCNpc::CollectFocusVob`. Oryginał liczy kąt do środka pudełka obiektu, OpenGothic do jego początku (zawias): tego JS nie zmieni | w logu tylko drzwi kaplicy Silbach (`SQ105_DOOR_01`): w celu, odmowa z braku klucza `ITKE_VILLAGE_03` (daje go Lokvar, SQ105), czyli dobrze; o innych drzwiach nic; gdy są inne, linia `[door] ... not in the focus` poda kąt i przeszkodę |
| 30.12.2026 | 0.9.158 (zip) | Kroniki: „nie da się otworzyć drzwi". W logu ani w kodzie nie było śladu przyczyny, więc `lib/doors.js` zapisuje każdy krok: cel, klucz, wytrych, warunek, odmowę gry, brak miejsca przy klamce, brak animacji (linie `[door]`) | gracz: przy drzwiach nie ma w ogóle przycisku interakcji, czyli nie wchodzą w cel (0.9.159) |
| 30.12.2026 | 0.9.157 (APK + zip) | muzyka Kronik 2.0.1: pliki `.OGA` zamiast `.OGG` (`KmLib.dll`), w menu `ME1` = `02A` raz, potem `ME2` = `02` w pętli (`lib/recordings.js`, mostek `music.recorded`); klasy `MUSICTRACK` i `MUSICZONE` czytane bez stałej budowy, bo 2.0.1 ma nowe pola; wracają też strefy i utwory skryptów; próba na prawdziwych skryptach (66 utworów, 153 tematy) i zastępczych plikach | **działa** (gracz): muzyka gra; log: pliki to Vorbis stereo 48000 Hz, menu `02A` i `02`, utwory świata `41`, `12`, `10` |
| 30.12.2026 | 0.9.156 (APK + zip) | zagadany przestaje mówić swoje (kazanie Vatrasa): `StopRunningOU` jak w `oCNpc::CanBeTalkedTo` oryginału (`lib/engineways.js`), mostek `npc.stopSpeaking()`; odpowiedzi dla `oCNpc::StopAllVoices`, `StopRunningOU`, `SetInteractMob(0)`, `zCModel::StopAni`, `FadeOutAni` (`lib/objects.js`); `KillActiveSpells`, `oCMobInter::Reset`, `HitInterrupt` robi sama gra; testy na komputerze | **kazanie Vatrasa działa w grze** (30.12.2026): kwestia zostaje przerwana; reszta czeka |
| 30.12.2026 | 0.9.155 (zip) | PN bossów w starych zapisach: funkcja instancji postaci liczona na sucho z bajtkodu (`lib/dryrun.js`), brakujące `RX_SetNpcVar` / `RX_SetNpcVarMaskTrue` / `RX_IncNpcVar` oddawane żywym postaciom raz na świat (`lib/instancevars.js`, klucz zapisu `people born`); w logu `[death] … its instance … gives`, a gdy boss dalej ma 0 PN, lista funkcji skryptów, które je ustawiają | **działa w grze** (30.12.2026): Karthus 2 PN, Onyks 1 PN, zgodnie ze spisem bossów New Balance z Discorda; 629 postaci w NEWWORLD.ZEN odzyskało wartości |
| 30.12.2026 | 0.9.154 (zip) | agro: `AI_StartState(postać, ZS_Attack albo ZS_MM_Attack, 0, "")` w tym samym stanie zaczyna go od nowa, bo skrypty wyłączyły percepcje (`lib/newtarget.js`; w starym porcie poprawka 252); `oCNpc::SetEnemy` wtyczki zmienia cel w grze (`UNION_SET_TARGET`); linie `[death]` w logu (`lib/deathtalk.js`): PN bossa to zmienna 53 postaci, ustawiają ją i czytają tylko skrypty NB | log z telefonu: Karthus i Onyks mają zmienną 53 = 0, a zapis jest sprzed 0.9.153 (brak danych wtyczki przy wczytaniu); agro jeszcze niepotwierdzone |
| 30.12.2026 | 0.9.153 (zip) | Im'Arah: stopery Uniona (`Timer::ClearUnused` w Shw32.dll) kasowały odliczanie między turami postaci (`lib/stopwatches.js`), walczący co 50 ms i w każdej klatce; `OnLevelFullLoaded` przerywane przez `GetInstanceName` stworzenia z poprzedniego świata; własne pola postaci wtyczki (`Archive`/`Unarchive` jej klasy, np. `m_pVARS`) w zapisie gry (`lib/remembered.js`); w logu doświadczenie i PN | w grze: czary Im'Arah lepsze, doświadczenie jest (5000), punktów nauki brak |
| 30.12.2026 | 0.9.152 (APK + zip) | Braki 10–12 ze starego portu: smugi broni i strzał z wstęg cząsteczek gry (`lib/trails.js`, tekstura z JS przez `effects.texture`), swobodne kroki w bok (`lib/partialfocus.js`, reguła `partialFocus`, domyślnie wyłączone), jasność obrazu do x4 (`lib/picture.js`, `world.setBrightness`) | jasność działa na telefonie, smugi i kroki w bok czekają |
| 30.12.2026 | 0.9.151 (APK + zip) | Suwaki zasięgu w kategorii Grafika (`menu.page` z `in`); braki 5–9 ze starego portu: przewodnik czeka (`lib/guides.js`), bossowie nieodrzucani, pułapki i strefy obrażeń, celownik na smoku w zasięgu ciosu (`lib/hitrules.js`), `Mob_RemoveAllItems`, `Mob_ScrambleContainers`. Zasięg samego ciosu w smoka jest już liczony jak w oryginale, więc +4 m ze starego portu nie przeniesiono | suwaki świata i postaci działają na telefonie, reszta czeka |
| 30.12.2026 | 0.9.150 (APK) | SnC: w logu pętla wtyczki pytała o klawisz 0 razy; ten sam objaw daje na komputerze inny `KEY_SHOW_SNC` w `System/Gothic_Keys.ini`, więc na telefonie wtyczka dostaje plik z klawiszami przycisków (`lib/keysfile.js`), a raport w logu ma listę klawiszy, o które pyta. Suwaki zasięgu świata i postaci (`lib/drawdistance.js`, `world.setDrawDistance`) | okno SnC i suwaki działają (potwierdzone w grze) |
| 30.12.2026 | 0.9.149 (zip) | Ogłuszenie zamiast śmierci: `settle` w `lib/objects.js` miało na sztywno 16 gildii ludzi, a czarny mag New Balance ma 19; granica z `GIL_SEPERATOR_HUM` skryptów (tak samo rozdeptywanie w `lib/tools.js`) | działa na telefonie |
| 30.12.2026 | 0.9.148 (APK + zip) | Fabuła New Balance: łódź Fregyala (`lib/movers.js`: kto stoi na ruchomym obiekcie, towarzysze na pokładzie; osłona `NB_MAT_*` włączana przez `RX_SetMaterialCollision`), elementy świata `RX_InsertVobTree` / `RX_RemoveVobTree` razem z zapisem, kryształy miasta orków, Hoshkar, miejsca do kopania, punkt przybycia (`lib/engineways.js`), zdarzenie 10 wtyczek jeszcze w starym świecie, przycisk POMIŃ. Mostki: `world.insert/remove/collision/entering`, `world.vob` (`box`, `mover`, `riders`, `{trigger}`), `npc.leavePoint`, sześć nowych miejsc | na telefonie: rejs z Fregyalem, kryształy, Hoshkar, Exodus |
| 30.12.2026 | 0.9.147 (APK + zip) | Zapis sprzed aktualizacji modyfikacji („Cannot init USE_GOLDGOODS_STR: not an instance”): numery symboli z zapisu są przeliczane na nowe skrypty (`lib/savesymbols.js`, po nazwach zmiennych, parametrach funkcji i miejscu między znanymi symbolami; zgubione po wyglądzie). Mostki: `save:symbols`, `save:lost`, wpis `game/symtab` z nazwami w nowych zapisach, `worlds/<świat>.symmap` dla odwiedzonych światów | działa na telefonie: stary zapis New Balance się wczytuje |
| 30.12.2026 | 0.9.146 (APK + zip) | Kowale Khorinis (New Balance): okna `RX_Form_Harad_SellWeapons` i `RX_Form_Bosper_SellBows` czytają wprost `oCItemContainer::contents` ekwipunku, było 0, teraz wskazuje na listę (`lib/objects.js`). `AI_UseMob` ze stanem, którego obiekt nie ma: reguła oryginału `oCMobInter::AI_UseMobToState` (`min(stan, state_num)`) w `lib/mobstates.js`, w C++ nowe miejsce o tej nazwie | na telefonie: sprzedaż u Harada i Bospera; nauka ostrzenia u Briana (linia `[mob] Brian at ...` w logu) |
| 30.12.2026 | 0.9.145 (APK + zip) | Na prośbę gracza cofnięta cała muzyka menu z 0.9.137 i 0.9.139–0.9.144 (też wpis w logu z 0.9.136): `GAMESTART.WAV`, odczyt WAV i OGG, przełącznik, własny `SYS_MENU.MP3`. Pliki muzyki w C++ są takie jak w 0.9.136, Kroniki grają swoim kodem. Zostaje muzyka stref z MP3 (0.9.123) | na telefonie: menu i muzyka Kronik jak wcześniej |
| 30.12.2026 | 0.9.144 (zip) | Sprawdzone przez gracza w Winlatorze: obecny New Balance nie gra tej muzyki w menu. Wstęp `GAMESTART.WAV` jest domyślnie wyłączony, w menu gra motyw gry; przełącznik i własny `SYS_MENU.MP3` zostają | na telefonie: samo menu z motywem gry |
| 30.12.2026 | 0.9.143 (zip) | Motyw menu Returninga to nie `GAMESTART.WAV` (inne nagranie, gra ponad 30 s). Silnik czyta `.sgt` tylko z kilku folderów `_work/Data/Music`, nie z archiwów, więc gra motyw Gothica. Własny plik `SYS_MENU.MP3` w `_work/Data/Music` jest muzyką menu; log mówi, czy `SYS_MENU.SGT` i `EGE_DAY_STD.SGT` są w plikach gry | na telefonie: własny plik w menu; linia `in the files of the game` z logu |
| 30.12.2026 | 0.9.142 (zip) | `GAMESTART` to wstęp, nie muzyka menu: `zCMenu::Enter` puszcza go raz po starcie gry. Mod grał go w kółko i wyciszał motyw menu. Teraz gra raz, potem wraca motyw z Music.dat; w logu długość wstępu | na telefonie: wstęp cichnie, potem motyw menu, bez nakładania |
| 30.12.2026 | 0.9.141 (APK + zip) | Przyczyna szumu z logu: `GAMESTART.WAV` z New Balance to w środku OGG Vorbis (`4f 67 67 53`), a program czytał go jako MP3. Plik jest rozpoznawany po zawartości, OGG czyta minivorbis, który już jest w Tempest (`common/sound/oggfile.h`). `menuMusic` znów domyślnie włączone | na telefonie: muzyka menu New Balance bez szumu |
| 30.12.2026 | 0.9.140 (APK + zip) | Log z telefonu: przy szumie grał `GAMESTART.WAV` (`menuMusic` włączone). Zip nie włącza go na APK bez sprawdzania (`music.checked`). Nowy APK mierzy szorstkość pliku, szumu nie gra i zostawia motyw Gothica; do logu idzie rodzaj pliku i 48 pierwszych bajtów | na telefonie: cisza od szumu, linia `music: GAMESTART.WAV: ...` z logu |
| 30.12.2026 | 0.9.139 (APK + zip) | Zgłoszenie: szum w głośniku po 0.9.137/0.9.138, przyczyna nieznana (podejrzany `GAMESTART.WAV`). Muzyka menu New Balance jest domyślnie wyłączona, przełącznik `menuMusic`. Naprawiony odczyt WAV 24 bity w polach 32-bitowych (dawał szum). Do logu idzie format, długość i szorstkość pliku: muzyka poniżej 0,5, szum około 1,4 | na telefonie: czy szum znikł; log z włączoną muzyką menu |
| 29.12.2026 | 0.9.138 (APK + zip) | Na telefonie nie ma stron klawiszy „Sterowanie podstawowe” (`MENU_OPT_CONTROLS`) i „Sterowanie dodatkowe” (`MENU_OPT_CONTROLS_EXTKEYS`): wybiera je `lib/categories.js`, C++ tylko pyta zdarzeniem `menu:categories` | testy, czeka na telefon |
| 29.12.2026 | 0.9.137 (APK + zip) | Muzyka menu New Balance. Według kodu `BASSMUSICCONTROLLER.DLL` wtyczka gra `SYS_MENU` raz po starcie gry, od razu z pełną głośnością (0,85), a gdy nie może, zostaje motyw `Music.dat`. Robi to `lib/addons/bassmusic.js` (start programu i powrót do menu głównego, zdarzenie `menu:open`). C++ tylko czyta pliki WAV (`common/sound/wavfile.h`: PCM, ułamkowe, ADPCM gry, MP3 w WAV) i podaje `music.formats` | testy, czeka na telefon |
| 29.12.2026 | 0.9.136 (zip) | Klawisz przycisku SnC widzi tylko pętla wtyczki (`press(…, only)`, `loop`, `script` w `lib/pointer.js`): 0.9.135 omijała `HandleEvent`, ale skrypt pytający przez `RX_KeyPressed` albo hak silnika nadal mógł zużyć klawisz przed pętlą. „Absolutne SnC” ma w `UNION_ABI` drugie okno, bez myszki (`isOldSnc`): rozpoznawane po samym oknie (`hasGrown`), „wstecz” je zamyka. Gdy okno się nie otworzy, log podaje przyczynę (`whyClosed`). Muzyka menu: skrypt BassMusicController daje `SYS_MENU` = `GAMESTART.WAV`, głośność 0,85; do logu trafia, czy gra ma ten plik | na telefonie: okno SnC w trybie absolutnym |
| 29.12.2026 | 0.9.135 (zip) | Przycisk SnC (`KEY_SHOW_SNC`) nie idzie już przez `HandleEvent` skryptów (`quiet` w `lib/hotkeys.js`): `RX_KeyPressed` skryptu zamków zużywał klawisz, zanim zobaczyła go pętla wtyczki | na telefonie: okno SnC; dlaczego oba klawisze się zeszły, powie log (`[button]`) |
| 29.12.2026 | 0.9.134 (zip) | `Game_Init` wtyczki idzie u nas po menu nowej gry i zapisywał domyślne na wybory gracza: `starting()` w `lib/options.js` zostawia wtedy to, co jest już w pliku (tylko nowa gra, przy wczytaniu jak dotąd); okno pomocy (`KEY_SHOW_HELP`) palcem: `lib/helpwindow.js`, napis w rogu i pozycja w ustawieniach moda | na telefonie: nowa gra z SnC (przycisk SnC po rozmowie z Xardasem), okno pomocy |
| 29.12.2026 | 0.9.133 (zip) | SnC sprawdzone w trzech odmianach (okno, stare, pełne): `takeChances` w `lib/objects.js` oddaje grze `oCNpc::hitChance`, które wtyczka zmienia wprost w pamięci (`UNION_HIT_CHANCE` w `lib/scriptcalls.js`); w oknie SnC palec przytrzymany na plusie to `LSHIFT`/`LCTRL` + klik (`amounts` w `lib/pointer.js`) | na telefonie: umiejętności broni w statystykach po ciosach i po wczytaniu, +10 i +50 |
| 29.12.2026 | 0.9.132 (zip) | hak `BowMode` wtyczki liczy po strzale gry (`ownWork` w `lib/hooks.js`): koszt strzału, naciąg cięciwy, kolor celownika; `GetBodyState` zna stany gry; `GetEquippedMeleeWeapon` i `GetEquippedRangedWeapon` oddają broń na plecach (waga); klatka wtyczek najdalej co 50 ms | działa na telefonie (wytrzymałość) |
| 29.12.2026 | 0.9.131 (APK) | mapy skryptów w całości na ekranie i w proporcjach terenu (`lib/maps.js`); most `document:open` | działa na telefonie |
| 29.12.2026 | 0.9.130 (zip) | pasek doświadczenia i jego trzy podpisy (punkty, LVL, LP) w oknie „Ustawienie pasków” (`lib/xpbar.js`: `own`, `parts`; `lib/barplace.js`: `xp`, `forget`) | działa na telefonie |
| 29.12.2026 | 0.9.129 (zip, pasek: nowy APK) | dokumenty, mapy, mikstury: numer funkcji w obiekcie przedmiotu dla haka `oCItem::GetStateEffectFunc`; brzeg ramki paska wczytywania z JS (`game:loading`: `barLeft`, `barTop`); „+2 Siła” (`lib/gains.js`) | działa na telefonie: dokumenty, mapy, pasek wczytywania, „+2 Siła” |
| 29.12.2026 | 0.9.128 (zip) | ustawienie pasków: osobne przyciski na położenie i rozmiar paska i podpisu, COFNIJ, nazwy na paskach także przy zUtilities | działa na telefonie |
| 29.12.2026 | 0.9.127 (zip, APK wygodniejszy) | ustawienie pasków palcem w „Interfejs” New Balance i podpisy nad paskami jak na PC (`lib/barplace.js`), L-Shift + V jak we wtyczce; mały most `menu.close()` | działa na telefonie, przyciski poprawione w 0.9.128 |
| 29.12.2026 | 0.9.126 (zip) | koło szybkiego wyboru na 9 rzeczy z ekwipunku (`lib/wheel.js`), przycisk KOŁO włączany w ustawieniach, zastępuje listę MIKSTURY; wygląd rzeczy i czar do ręki przez `UNION_ITEM_LOOK` i `UNION_READY_SPELL` w skryptach gry | testy; na telefonie jeszcze nie |
| 29.12.2026 | 0.9.125 (zip) | Union włączony ponownie w trakcie gry: granica ludzkich gildii brana z wczytanych już skryptów (`enter` w `lib/humans.js`), bohater z gildii 19 nie jest potworem i ma ekwipunek; wraca też śledzenie `Npc_SetAttitude` | działa na telefonie (ekwipunek się otwiera) |
| 29.12.2026 | 0.9.124 (zip) | przedmioty w dłoniach: haki `EV_Insert/Exchange/DestroyInteractItem`, które robią wszystko same, nie wstrzymują już gry (`hands` w `lib/hooks.js`, `holding` w `lib/objects.js`), strzała od wtyczki nie zostaje na modelu i znika ze starych zapisów (`lib/worn.js`) | działa na telefonie |
| 29.12.2026 | 0.9.123 (APK + zip) | muzyka MP3 stref New Balance: `lib/addons/bassmusic.js` czyta `BASSMUSICCONTROLLER*.D` i wybiera utwory, C++ tylko je gra (`music`, `common/sound/mp3music.cpp`, `dr_mp3`), miejsce `zCMusicSystem::PlayThemeByScript` | testy, czeka na telefon |
| 29.12.2026 | 0.9.122 (zip) | COMBO z czasami gracza na stałe (strzałka 25 ms, cios po 150 ms przez 75 ms), strona z czasami usunięta; włącznik przycisku w kategorii Rozgrywka (`switches` w `lib/gamesettings.js`) | czasy sprawdzone przez gracza, włącznik czeka |
| 29.12.2026 | 0.9.121 (zip) | New Balance: wtyczki stawały w każdej klatce, bo `lib/surehits.js` nie miał `tick` (od 0.9.116); błąd jednej części nie zatrzymuje reszty. Przed wysłaniem zmian w `index.js` uruchamiać też `union_run` z `UNION_ABI.DLL` | działa: Union w New Balance ruszył |
| 29.12.2026 | 0.9.120 (zip) | strona „Przycisk COMBO” w Ustawieniach gry New Balance: czasy strzałki i ciosu w ms (`lib/combosettings.js`). Tymczasowa: po wyborze gracza czasy trafią do `NORMAL`, a strona do usunięcia | testy, czeka na telefon |
| 28.12.2026 | 0.9.119 (zip) | Kroniki: broń wraca do ręki po rozmowie w pozycji walki (`lib/equipweapon.js`), towarzysz nie wchodzi w cel i sprawdza kolejnych wrogów (`lib/companions.js`), kompilator: zmienna postaci jako liczba | testy i próba zakładania broni na skryptach 2.0.1 poza grą, czeka na telefon |
| 28.12.2026 | 0.9.118 (APK) | Kroniki: ostatnie haki i funkcje skryptów (`lib/scriptworld.js`): stoły do gier, spadające mosty i głazy, deszcz, śnieg, prędkość bram, pulpity z książkami, flet, napisy końcowe, pasek przeleczenia, kody MARVIN i nieśmiertelności | testy, składnia C++ i próba na skryptach 2.0.1 poza grą, czeka na telefon |
| 28.12.2026 | 0.9.117 (APK) | Kroniki: bestiariusz i zlecenia w dzienniku (`lib/scriptjournal.js`), kusze na trzy bełty (`oCNpc::DoShootArrow`), łamanie wytrychów (`oCMobLockable::PickLock#dice`) | testy, składnia C++ i próba na skryptach 2.0.1 poza grą, czeka na telefon |
| 28.12.2026 | 0.9.116 (APK) | wspólne mostki New Balance i Kronik: znak nieprzeczytanego listu (`lib/unread.js`), samo życie przy schowanym interfejsie, strzały bez losowania (`lib/surehits.js`), ramki pasków rzadkich wrogów, hak `oCItem::GetStateEffectFunc` | testy i składnia C++, czeka na telefon |
| 28.12.2026 | 0.9.115 (zip) | zaatakowany przewodnik walczy od razu, a nie po dojściu do punktu: Jorn w Kronikach (`lib/attackstart.js`); APK z Termux nazywa się `OpenGothic.apk` | testy i próba na skryptach 2.0.1 poza grą, czeka na telefon |
| 28.12.2026 | 0.9.114 (APK) | ekwipunek: porównanie broni, wyszukiwarka, historia, nazwa przy kratce i oznaczanie amunicji przeniesione z C++ do JavaScript (`lib/itemtext.js`, `lib/inventory.js`, `lib/tools.js`) | składnia C++ i testy, czeka na telefon |
| 28.12.2026 | 0.9.113 (APK) | liczby na paskach, pasek nad imieniem, ikony, podgląd leczenia i celownik przeniesione z C++ do JavaScript (`lib/bars.js`, zdarzenie `hud:bars`) | składnia C++ i testy, czeka na telefon |
| 28.12.2026 | 0.9.112 (APK) | zUtilities: kolory w dzienniku, nazwy i miejsca szybkich zapisów, sprawdzanie kradzieży przeniesione z C++ do JavaScript (`lib/quicksaves.js`, `lib/theft.js`) | składnia C++ i testy, czeka na telefon |
| 28.12.2026 | 0.9.111 (APK) | Poprawki Kronik z 0.9.105 i 0.9.106 (strzały, okradanie, opisy, handel, koniec rozmowy) i reguła SplashDamage przeniesione z C++ do JavaScript, w C++ są mostki (`scripts.hook`, `CreateHit`, `strike`) | składnia C++, testy i próba na skryptach 2.0.1 poza grą, czeka na telefon |
| 28.12.2026 | 0.9.110 | Kroniki: poprawki fabuły z 0.9.108 i 0.9.109 przeniesione z C++ do JavaScript (`lib/archolos.js`), w C++ ich już nie ma | testy i próba na skryptach 2.0.1 poza grą, czeka na telefon |
| 28.12.2026 | 0.9.109 (APK) | Kroniki: bez błędu „List_ForFS: No valid pointer” przy śmierci i ogłuszeniu, wpisy w dzienniku po scenkach, widoki paska many (log z telefonu: koniec statku i plaża) | składnia C++ i testy, czeka na próbę w grze |
| 28.12.2026 | 0.9.108 (APK) | Kroniki 2.0: zdarzenia zadań i świata (`KM_PerFrame`) działają co klatkę, scenki fabuły znów się zaczynają (log z telefonu: statek, rozmowa z Jornem) | działa: scenka z kapitanem, bójka na statku i plaża (log z telefonu) |
| 28.12.2026 | 0.9.107 (zip; APK tylko dla logu) | Kroniki: postacie dalej niż 45 m od bohatera 4 razy na sekundę, z wyłącznikiem; log `[frames]` z podziałem na bliskie i dalekie | czeka na próbę w grze |
| 28.12.2026 | 0.9.106 + APK | Kroniki: rozmowa, w której mówi tylko druga postać (Lea), kończy się i nie blokuje następnych | czeka na próbę w grze |
| 28.12.2026 | 0.9.105 + APK | Kroniki 2.0: strzały i towarzysze, ciała nie do okradzenia, opisy przedmiotów, handel, ogłuszanie i efekty ze skryptów, `AI_Snd_Play3D` | w logu działają opisy przedmiotów i ekwipunek, reszta czeka na próbę |
| 28.12.2026 | 0.9.104 | pełna lista haków w logu (`lib/hooklist.js`), narzędzie `tools/union/missing.py` i [lista braków](docs/union/BRAKI.md) dla New Balance i Kronik | nie zmienia gry |
| 28.12.2026 | 0.9.103 + APK | funkcje `RX_...` New Balance, które zmieniają świat i rozmowy (`lib/worldvobs.js`, `lib/dialogs.js`): ruda, skrzynie, drzwi, wyzwalacze, ukryte obiekty, dialogi innych postaci; mostki `world.vob`, `scripts.info`, `npc.waiting`, `npc.casting` | czeka na test |
| 28.12.2026 | 0.9.102 | gra z LeGo (Kroniki) ma swoją kamerę, tempo postaci, zbroję i wskaźniki (`lib/lego.js`); trzy wtyczki Kronik niepotrzebne | czeka na test |
| 28.12.2026 | 0.9.101 + APK | „Ustawienia gry” bez atrap: funkcje zmiany ustawień (`zCOption::InsertChangeHandler`), postać w celu i paski (`lib/focusinfo.js`), puste ciała (`oCGame::GetSpawnManager`), `turnFree`; 9 martwych pozycji ukrytych; opcje nowej gry sprawdzone | czeka na test |
| 28.12.2026 | 0.9.100 + APK | dziennik: listy rozpoznawane po nazwach jak w oryginale (`rules.configure`, `journalLists`); przy zegarze prędkość z ustawień (`x2.5`) | działa: zakładki dziennika i `x2.5` przy zegarze |
| 28.12.2026 | 0.9.99 + APK | zasady czarów obszarowych z C++ do JS (`lib/blasts.js`): zasięg, już trafiony, przyjaciele innych postaci | czeka na test |
| 28.12.2026 | 0.9.98 + APK | czary obszarowe ranią wrogów obok celu (`oCVisualFX::SetCollisionEnabled`, `lib/blasts.js`), wtyczka dostaje efekt i poziom czaru (`pFXHit`, `nSpellLevel`), bez nich czary nie podpalały; przycisk MIKSTURY na siódmym miejscu; Błysk dwoma stuknięciami (`lib/blink.js`, zdarzenie `touch:world`) | działa: przycisk MIKSTURY; czary obszarowe, podpalenia i Błysk czekają na test |
| 28.12.2026 | 0.9.97 | własne obrażenia postaci (`oCNpc::damage`) w pamięci wtyczek: New Balance dolicza je potworom bez broni drugi raz, tylko niektórym gildiom | czeka na test |
| 28.12.2026 | 0.9.96 + APK | SnC liczy obrażenia (`oCNpc::GetAttribute` oddaje to, co wtyczka przed chwilą zapisała), przycisk SnC na szóstym miejscu, większe okno statystyk (`lib/statwindow.js`, `views.enlarge`), zakładki dziennika według listy z menu (`touchLogTabLists`) | działa: większe okno statystyk; zakładki dziennika były zamienione (0.9.100); SnC czeka na test |
| 28.12.2026 | 0.9.95 + APK | strzał jak w oryginale: pusta lista obrażeń i strzała z obrażeniami łuku (`munitionOf`), siła dla kuszy, pudła przed `oCNpc::OnDamage`; założona broń i plecak mają wagę, obrażenia i typ (`fillBag`), z nich liczą się krwawienie i koszt wytrzymałości. Sprawdzone i dobre: miecze, czary, tiki ognia i krwawienia, `ATR_INTELLECT` | czeka na test |
| 27.12.2026 | 0.9.94 + APK | ZBIERZ na własnym, zielonym miejscu (`lib/buttons.js`, `touch.places`, `color`), liczby wytrzymałości bez dzielenia przez 10 | działa: ZBIERZ i liczby wytrzymałości |
| 27.12.2026 | 0.9.93 + APK | ZBIERZ przy skrzyniach z funkcją skryptu, wyzwalaczem i kluczem; rozmiar okna ekwipunku w *Ustawieniach gry* (`lib/inventorysize.js`, `inventory.layout`) | działa: ZBIERZ i rozmiar ekwipunku; ZBIERZ zajmował miejsce BIEGU (0.9.94) |
| 27.12.2026 | 0.9.92 | samo JS: pętla wtyczek krótsza o 44–51% na komputerze, spokojny rytm (`lib/rhythm.js`, `bSavePower`), hak `oCNpc::OnDamage_Sound`: krzyk postaci trafionej przez wtyczkę. Sprawdzone i niepotrzebne: `SetInteractItem` (wyciek pamięci starego silnika), `CopyTransformSpellInvariantValuesTo` (OpenGothic zostawia ten sam obiekt bohatera), `AssessFighter_S` (gra nie wysyła tej percepcji) | czeka na test |
| 27.12.2026 | 0.9.91 + APK | zamki skrzyń siłą, runą i zręcznością: znacznik „zamknięta” na swoim miejscu, odpowiedź `oCMobLockable::SetLocked`, akcja przy skrzyni naciska klawisz wtyczki (`lib/locks.js`), skrzynia w celowniku z bronią i runą w ręku; kamera przy runie teleportu zostaje za bohaterem | testy i prawdziwa `UNION_ABI.DLL` w udawanym świecie (`Mob_SetBrakeChest`: stara wersja nie otwiera, nowa otwiera); w grze jeszcze nie |
| 27.12.2026 | 0.9.90 (zip) | przywołańcy odchodzą przy przemianie, zmianie świata i wczytaniu (`lib/summons.js`), ich liczniki w skryptach są zerowane; ognik z amuletu po zmianie świata i wczytaniu przychodzi nowy | działa: przemiana, zmiana świata, wczytanie, *Odeślij*, ognik |
| 27.12.2026 | 0.9.89 (zip) | strzały nie rosną po schowaniu łuku (`IsMunitionAvailable`, `HasMunitionInHand`), łucznicy mają swoje strzały, hak `HitCombo` (cios w kilku wrogów za wytrzymałość, `lib/hitframe.js`), odpowiedź `IsInFightFocus`, dziennik: temat z nowym wpisem na początku; wpis `[bag]` w logu | testy i prawdziwa `UNION_ABI.DLL` (schowanie łuku: stara wersja 20 → 21 strzał, nowa 20; cios: boczny wróg traci zdrowie, wytrzymałość 50 → 48); w grze jeszcze nie |
| 27.12.2026 | 0.9.88 (zip) | ognik z amuletu albo płomyk, nigdy oba; Shift+F5 woła ostatnio wybranego | testy i prawdziwe wtyczki; w grze jeszcze nie |
| 27.12.2026 | 0.9.87 (zip) | ognik z amuletu ma zasady przywoływania z moda `nb-wisp` (jeden na sesję, wraca po wczytaniu, śmierci i przemianie), Shift+F5 i zakładka *Ognik*; razem z płomykiem `Union_Ognik` na jednym skrócie | testy i prawdziwa `UNION_ABI.DLL`; w grze jeszcze nie |
| 27.12.2026 | 0.9.86 (nowy APK) | klawiatura szukania w `Union_Adv_Inventory` miała ikony „użyj” zamiast liter: klawisze były rysowane jak przyciski ekwipunku (`Controls::itemButtons`) | testy; w grze jeszcze nie |
| 27.12.2026 | 0.9.86 (zip; wygląd: + APK) | 0.9.85 zgodnie z zasadami: zatrzymanie moda zdejmuje ozdoby z modeli (`ModEffects::decor`), zmiana świata i „założone” bez nazw funkcji wtyczki, ognik tylko w modyfikacji z talentami `WISPSKILL` | testy; zmiana świata, `ITEM_ACTIVE` i `Ext_PutInSlot` na prawdziwej `UNION_ABI.DLL`; w grze jeszcze nie |
| 27.12.2026 | 0.9.85 (zip; wygląd hełmu i trofeum: + APK) | zmiana świata z run (`oCGame::TriggerChangeLevel`), hełmy, trofea i artefakty (`lib/worn.js`), przyciski modów w edytorze układu, ognik `WISP_DETECTOR` zbiera (`lib/summonedwisp.js`), funkcje DLL wołane bez bohatera nie wyłączają się (log 0.9.83: `EXT_PUTINSLOT`); C++: most `npc.setDecor` | testy; zmiana świata, `Ext_PutInSlot` i wołanie bez bohatera także na prawdziwej `UNION_ABI.DLL`; w grze jeszcze nie |
| 27.12.2026 | 0.9.84 + APK | chód z naciągniętym łukiem i wolne celowanie wtyczki, jeden przewrót na naciśnięcie, `FocusCheck`, `ProcessCollision`, znaczki przedmiotów; C++: cztery miejsca (`BowMode`, `PC_Strafe`, `FocusCheck`, `ProcessCollision`), `stopAnimation`, `setMoveScale`, `aimSize`, `hp` w `hud:label` | testy i emulator z prawdziwą wtyczką, w grze jeszcze nie |
| 27.12.2026 | 0.9.83 | `oCNpc::ProcessNpc` dostaje czas od swojej ostatniej tury (trucizny i czasy odnowienia trwały kilka razy za długo); `CreateFallDamage` z wysokością w cm (`lib/falls.js`), `oCMsgDamage`, `AssessDamage_S` | testy i emulator z prawdziwą wtyczką, w grze jeszcze nie |
| 27.12.2026 | 0.9.82 | gildie ludzi ponad 15 brane ze skryptów (`lib/humans.js`): bohater z gildii 19 nie ślizga się i nie jest potworem; przy tworzeniu gry założone rzeczy zostają na bohaterze (`lib/places.js`) | testy i `Gil_Values` w maszynie skryptów z prawdziwym `GOTHIC.DAT`, w grze jeszcze nie |
| 27.12.2026 | 0.9.81 | COMBO: krok w lewo 200 ms zamiast 1000 ms (czas podany przez gracza) | testy, w grze jeszcze nie |
| 27.12.2026 | 0.9.80 | COMBO: krok w lewo trzymany 1000 ms, cios 100 ms, oba puszczone (kombinacja podana przez gracza; wersja 0.9.79 w grze nie działała) | testy, w grze jeszcze nie |
| 27.12.2026 | 0.9.79 | COMBO: jedno kliknięcie = krok w lewo, potem cios z kroku (JS czeka na animację, `lib/hotkeys.js`); ważna kolejność: cios zaczęty w kroku to T_1HATTACKMOVE, krok po ciosie jest odrzucany | testy, w grze jeszcze nie |
| 27.12.2026 | 0.9.78 | bohater bez nazwy w skryptach to `player` (`lib/heroname.js`, `UNION_HERO_NAME`) | testy, w grze jeszcze nie |
| 27.12.2026 | 0.9.77 | COMBO: krok w lewo i atak razem co 500 ms, potem oba puszczone (`lib/hotkeys.js`); 0.9.75 i 0.9.76 w grze działają (teleport i atak Im'Araha) | testy, w grze jeszcze nie |
| 27.12.2026 | 0.9.76 | nastawienie nowej postaci jest z jej gildii, nie ze skryptu instancji (`lib/attitudes.js`, `UNION_GUILD_ATTITUDE`), stare zapisy poprawiane raz na świat | testy, w grze jeszcze nie |
| 27.12.2026 | 0.9.75 | krótki teleport bossów (`TraceRayNearestHit` z jedną pomijaną rzeczą, kolejność rogów trójkąta, `lib/things.js`), `IsJumpStanding`, przycisk COMBO (`lib/hotkeys.js`, most `input.hold`) | testy i wtyczka New Balance poza grą, w grze jeszcze nie |
| 27.12.2026 | 0.9.74 | runy, amulety i pasy: hak `oCNpc::Equip`, który sam zaznaczył przedmiot (`ITEM_ACTIVE`) bez wołania gry, uruchamia pracę gry (`lib/hooks.js`). Statystyki: 1/6 drogi palca (`lib/windows.js`) | testy i wtyczka New Balance poza grą, w grze jeszcze nie |
| 27.12.2026 | 0.9.73 | faza bossa Im'Arah: teleport (bit `sleepingMode`, `TraceRayNearestHit` z wielokątem dla każdego promienia, `SearchNpcPosition`, `SetPositionWorld` rusza postać w grze), pociski (`manaInvested` w `Cast`, własny lot `lib/flights.js`), muzyka (tablica `zCSndFX_MSS`, `StopAllSounds`, `musicEnabled`). C++ (mosty): `effects.info`/`play`/`silence`/`music`, długość dźwięku | testy i wtyczka New Balance poza grą, w grze jeszcze nie |
| 27.12.2026 | 0.9.72 | czary (`lib/spells.js`): haki `oCSpell::Invest` i `Cast` dostają pełny obiekt czaru, bez efektu nikt nie mógł rzucić czaru. Trolle (`lib/things.js`): `oCNpc::Fighting`, `zCModel::DoAniEvents`, rzeczy wtyczki w świecie. C++ (mosty): dwa miejsca w `npc.cpp`, mana kroku od wtyczki, `effects.mesh`/`place`, `world.ray`, nazwy nieznanych zdarzeń animacji (łatka ZenKit) | testy i wtyczka New Balance poza grą, w grze jeszcze nie |
| 27.12.2026 | 0.9.71 | stany SI (`lib/life.js`): rytm pętli stanu (`DoAIState`, New Balance co 500–900 ms), atak specjalny, którego cios nie przerywa (`Interrupt`), muzyka walki (`GetEnemyThreat`), zwłoki, które zostają (`CheckInsertNpc`, `UseDeadNpcRoutinePos`). Pięć miejsc w C++ (`npc.cpp`, `worldsound.cpp`). Hak `CheckInsertNpc` podmienia wywołanie, nie początek funkcji (`CALLS` w `hook_sites.py`) | testy i wtyczka New Balance poza grą, w grze jeszcze nie |
| 27.12.2026 | 0.9.70 | rozmowa rusza znowu (Xardas na początku nowej gry): rozkaz `AI_StartState` czekał za każdą szybką pętlą rutyny z 0.9.67. JS (`lib/looptime.js`) wyłącza szybkie pętle w APK 0.9.67–0.9.69, C++ (`npc.cpp`) czeka za pętlą tylko raz | testy, w grze jeszcze nie |
| 27.12.2026 | 0.9.69 | małe haki zasad gry: pajęczyna trzyma postać (`TurnDegrees`, `EV_RobustTrace`, `RbtGotoFollowPosition`), łowiectwo (`PutInInv`), koniec przemiany (`EndTimedEffect`); spis haków: 98 z 241 działa, 68 zostało; C++: pięć miejsc w `npc.cpp` | testy i wtyczka poza grą, w grze jeszcze nie |
| 27.12.2026 | 0.9.68 | zasięg ciosu po ziemi jak w oryginale (`oCNpc::IsSameHeight`), postać, która stoi w walce 4 s, dostaje nowe rozkazy i wpis `[fight] … has stood` w logu (`lib/standoff.js`), miejsce `oCNpc::OnDamage` (cały cios), `IsInFightFocus`, przewijanie o połowę mniej czułe; C++: miejsce `OnDamage` i ruchy walki bez animacji | testy, w grze jeszcze nie; przyczyna postoju Cavalorna nie jest potwierdzona, czeka na log |
| 27.12.2026 | 0.9.67 | opisy statystyk z `System/AB_Translation.lbr` (gra daje go wtyczkom), kolumna opisów i komunikaty nie nachodzą na ramkę i na siebie (`lib/textfit.js`); SI: `oCNpc::FindNextFightAction`, `oCNpc::FightAttackMelee` (kombinacje bossów), pętla stanów 10 razy na sekundę (`world.setLoopTime`), rzadsze pytania o moby; wymaga nowego APK | w grze: panel statystyk działa, Cavalorn stanął w walce z goblinami |
| 27.12.2026 | 0.9.66 | komunikaty na ekranie (misje, doświadczenie, przedmioty, `AI_PrintClr`): nazwane kolory silnika (`lib/colors.js`, przez nie puste były też statystyki), `zCView::Printwin`, `talk` w `screen.draw`; komunikaty w rozmowie wymagają nowego APK | w grze: komunikaty działają; w statystykach brakuje części opisów (0.9.67) |
| 27.12.2026 | 0.9.65 | za długie napisy w oknie statystyk mieszczą się w ramce (`lib/views.js`), log opisuje każdą zakładkę okna; pierwsza zakładka pusta w grze: przyczyna nieznana, czeka na log (sam zip) | w grze pierwsza zakładka nadal pusta, przyczyna w 0.9.66 |
| 27.12.2026 | 0.9.64 | układ stron z długimi nazwami przeniesiony z C++ do JS (`lib/menupage.js`); w C++ tylko ogólny mostek: zdarzenie `menu:paint` i `fill` w `screen.draw` (wymaga nowego APK) | czeka na budowę APK i na test |
| 27.12.2026 | 0.9.63 | okno statystyk New Balance pod palcem (`lib/windows.js`, przycisk postaci), poziom trudności nowej gry (hak `zCMenu::HandleEvent`), zmiany z menu gry ważniejsze od zapisanych przez wtyczkę, prawdziwy rozmiar ekranu dla wtyczek; C++: zdarzenie `menu:open` i układ stron z długimi nazwami (wymaga nowego APK) | czeka na budowę APK i na test |
| 27.12.2026 | 0.9.62 | wytrzymałość New Balance (numery animacji w `oCAniCtrl_Human`, cios bohatera płaci albo jest odmówiony), pasek wytrzymałości ze skryptów (`lib/statusbars.js`), szybkość animacji (`npc.setModelSpeed`, mały most w C++: wymaga nowego APK) | w grze działa: pasek, sprint, wolniejsze ciosy przy zerze |
| 27.12.2026 | 0.9.61 | samo JS: stan postaci (`oCNpc_States`) i żywe animacje modelu dla wtyczek, `StartAni` po numerze i obiekcie: style walki bronią New Balance (`HUMANS_1HST...`, `SHIELD_ST...`, rapier, włócznia). Szybkość ciosów bohatera czeka: wymaga małego mostu w C++ (szybkość animacji) | czeka na test |
| 27.12.2026 | 0.9.60 | samo JS: szansa trafienia, rodzaj obrażeń, prawdziwa gildia i broń ciosu dla wtyczek (`UNION_FIGHT`), bez nich obrażenia w New Balance nie rosły z siłą; skrypty śmierci bossów (`AI_OnDead_...`) sprawdzone: wtyczka woła je sama | czeka na test |
| 27.12.2026 | 0.9.59 | przyciski na ekranie w JS: bieg, przywołańce, strzały i bełty (`lib/hotkeys.js`); nazwy klawiszy dla wtyczek (`lib/keynames.js`), bez nich żaden klawisz z ustawień New Balance nie działał | czeka na test |
| 27.12.2026 | 0.9.58 + APK | haki strzałów i bełtów (`oCAIArrow::SetupAIVob`, `CanThisCollideWith`, `ReportCollisionToAI`), czarów (`oCVisualFX::CanThisCollideWith`), przywołańców (`oCSpawnManager::SummonNpc`) i celów (`oCNpc::GetNextEnemy`); efekty, dźwięki i obrażenia, które wtyczka robi sama (wybuchowe bełty New Balance) | czeka na test |
| 27.12.2026 | 0.9.57 + APK | haki `oCAniCtrl_Human::CanParade`, `StartParadeEffects` (idealne parowanie New Balance), cząsteczki wtyczek (`zCParticleFX`), prawdziwe losowanie: `rand()` dawał wtyczkom zawsze 41 | czeka na test |
| 27.12.2026 | 0.9.56 + APK | zasięg ciosu jak w oryginale (`oCNpc::GetFightRange`, `npc.body`), haki `IsInFightFocus`, `AssessPlayer_S`, `AssessBody_S`; haki w miejscach wywołań (`lib/calls.js`): dopiero teraz naprawdę działa `AssessEnemy_S`; broń w dłoni dla wtyczek (`GetWeapon`), śmierć tylko raz | czeka na test |
| 27.12.2026 | 0.9.55 | samo JS: nokaut i śmierć zadane przez wtyczkę (`DropUnconscious`, `DoDie`, `ZS_Unconscious`) robi gra, trafienie liczone przez wtyczkę widać w grze, kierunek postaci dla wtyczek jak w grze, `IsInCombo`, `IsInPostHit`, `SetHeading*`, `AssessDefeat_S`, linie `[hit]` w logu | działa: wilk zabija bohatera, bohater rani wilka; ta sama śmierć powtórzyła się w logu ok. 40 razy (poprawione w 0.9.56) |
| 27.12.2026 | 0.9.54 | samo JS: `lib/beasts.js`: `AI_RemoveWeapon` potwora z łapami kończy się od razu (kolejka wilka stała na nim bez końca, więc nie było reakcji ani `ZS_MM_Attack`), linie `[monster]` w logu; `lib/scriptcalls.js` i odpowiedzi `CanSee`, `StandUp`, `CreatePassivePerception`, `Equip*`, `UnequipItem`, `HasInHand`, `IsStanding`, `SummonNpc`, `SpawnNpc`, `DeleteNpc` | wilk atakuje, ale jego ciosy nie ranią bohatera; obrazki w oknach rzemiosła są |
| 27.12.2026 | 0.9.53 | samo JS: `display.models` (obrazki przedmiotów) i `display.preload` (grafiki okien w tle), odpowiedzi `oCMOB::GetModel` i `oCAniCtrl_Human::StopTurnAnis` (haki `CanChangeState`, `EV_AttackLeft/Right`, `EV_Parade` nie wyłączają się), `near` dla `RemoveOverlay` (1,3 s po wczytaniu) | czeka na test |
| 27.12.2026 | 0.9.52 | samo JS: hak `oCNpc::ProcessNpc` po kolei dla bohatera i postaci w pobliżu (`[Union] iProcessNpcMs`), `lib/scriptfx.js`: efekty wtyczek przez `Wld_PlayEffect`, animacje z `zCEventManager::OnMessage` (79 z 308) | czeka na test |
| 27.12.2026 | 0.9.51 | `lib/members.js`: pola klas skryptów w miejscach oryginalnego silnika (gra ma tam miejsca swoich klas, stąd przepisy bez nazw i błąd `0x1A` przy stole runicznym); `oCItem::RenderItem` przez `screen.draw({model})` (nowy APK); odpowiedzi dla `oCMobInter::Reset`, `oCMobDoor::GetScemeName` i podobnych | nazwy, opisy i zakładki działają, okno zostaje; brak obrazków: `display` w `index.js` nie podawał `models` |
| 27.12.2026 | 0.9.50 | zapis: `MenuEnabled(int&)` wpisuje, że gra trwa (hak `Write_Savegame` zawsze odmawiał), `Escape` dla wtyczek przed zapisem, `GetState` z numerami akcji gry, zapis mimo odmowy (`[Union] bPluginMayStopSaving`), pozycja menu nie znika; `lib/types.js`: nazwy typów silnika we wtyczkach jak w grze (`dynamic_cast` dawał 0, stąd znikające okno rzemiosła) | zakładki działają, okno zostaje; przepisy bez nazw i obrazków; w logu zapis bez odmowy |
| 26.12.2026 | 0.9.49 | `lib/itemdata.js`: `CreateVob`, `InitByScript` i `CreateItem` dają przedmiot z danymi ze skryptów (panel rzemiosła znikał po kliknięciu, bo dostawał 0); `lib/gamesettings.js`: strona „Ustawienia gry” z ustawieniami, które `UNION_ABI` rysuje sama; nowy APK: `replaces` w `menu.page`, klawisze w „Sterowaniu dodatkowym” | strona ustawień działa; okno rzemiosła znika przy zmianie zakładki, gry nie da się zapisać |
| 26.12.2026 | 0.9.48 | `lib/armor.js`: puste miejsce na zbroję nie zeruje zapamiętanej (droga: `EV_EquipItem` wtyczki → `Equip` → `RX_ApplyHeroHead` → `Mdl_SetVisualBody(NO_ARMOR)`); na ekranie dotykowym `[AST] bToggleCraftMouse` = 1 przed Gothic.ini, wybór w zakładce Union pierwszy; log podaje, skąd jest ustawienie | łachmany zostają, dotyk wybiera pozycje; po kliknięciu znika panel rzemiosła |
| 26.12.2026 | 0.9.47 | zakładka Union pokazuje wartość, którą wtyczka naprawdę czyta, i zapisuje wybór także równy domyślnemu; po `Mdl_SetVisualBody(NO_ARMOR)` wraca zbroja sprzed skryptu (z haka bohatera w tej klatce) | nie działa: zbroję zapamiętaną w `oCNpc::UnequipItem` zerował hak `oCNpc::RemoveItemEffects` w jego środku; `bToggleCraftMouse` dalej 0 z Gothic.ini |
| 26.12.2026 | 0.9.46 | log: każde `oCNpc::Equip` wtyczki dla bohatera, zmiany zbroi bohatera, okna z kursorem wtyczki, ustawienia myszy wtyczek (`bToggleCraftMouse`) | wtyczka czyta `bToggleCraftMouse=0` (z Gothic.ini), zakładka pokazywała 1; zbroję zdejmuje `Mdl_SetVisualBody(NO_ARMOR)` zaraz po `AI_EquipArmor(ITAR_HER_M)` u Xardasa, a ochrona zakładała starą z początku klatki |
| 26.12.2026 | 0.9.45 + APK | `oCNpc::Equip` jak w oryginale (przedmiot aktywny = zdejmij), przedmiot `EV_EquipItem` aktywny, gdy postać go nosi; `oCMobInter::GetScemeName`, `GetTransitionNames`; `oCNpc::InMobInteraction` z gry (C++: `compatibilityState.mob`); duże okno wtyczki przy mobie chowa sterowanie; log obrazków wtyczek przy mobie | sterowanie znika przy stole; dotyk nic nie wybiera (kursor wtyczki się nie pokazuje); bohater dalej traci zbroję (ITAR_HER_M założona i zaraz zdjęta) |
| 26.12.2026 | 0.9.44 | `oCMobInter::GetUseWithItem`, `IsInState`, `IsInteractingWith`; `oCNpc::Equip` zakłada przedmiot; okno rysowane przez wtyczkę (`zCView::Blit`, kursor `AS_CRAFT_CURSOR.TGA`) chowa sterowanie; `zCInput::GetMousePos` z ruchu palca | rozmowa z Xardasem działa; bohater dalej traci zbroję (`oCNpc::Equip` zdejmował założoną), sterowanie zostaje, haki `CanChangeState` i `StopInteraction` wyłączone (`GetTransitionNames`, `GetScemeName`), puste pola w menu |
| 26.12.2026 | 0.9.43 | `oCMobInter::GetFreePosition`, przedmiot w `EV_EquipItem`, log odmowy `CanBeTalkedTo`, ustawienia wtyczek w pliku ustawień gry (menu opcji) | stół alchemiczny otwiera okno NB; haki mobsi wyłączone (brak `GetUseWithItem`, `IsInState`, `IsInteractingWith`), `oCNpc::Equip` nic nie robił: bohater bez zbroi, sterowanie zasłania okno |
| 26.12.2026 | 0.9.42 + APK | klawiatura dla wtyczek (JS): `CGameManager::HandleEvent`, `oCGame::HandleEvent`, `zCInput::KeyPressed`/`KeyToggled`/`GetState` z klawiszy gry; `oCGame::CallScriptStartup` (78 z 308) | interakcja nie działała: brakowało `oCMobInter::GetFreePosition`; `EV_EquipItem` wyłączony (pusty przedmiot) |
| 26.12.2026 | 0.9.41 + APK | haki: przedmioty w ręce w animacjach (wkładanie, wymiana, niszczenie), `EV_EquipItem` (`AI_EquipArmor`), `oCMobInter::InterruptInteraction`, `oCSpawnManager::DeleteNpc` (75 z 308) | czeka na test |
| 26.12.2026 | 0.9.40 | `oCMobInter::IsAvailable` dla haków mobsi: stół alchemiczny przyjmuje bohatera, postacie nie ponawiają prób w każdej klatce | czeka na test |
| 26.12.2026 | 0.9.39 + APK | haki mobsi: `oCMobInter::CanInteractWith`, `StartInteraction`, `StopInteraction`, `CallOnStateFunc`, `CanChangeState`, `HasUseWithItem`, `oCMobLockable::PickLock`, `oCMobContainer::Open`; mob dla wtyczek jako `oCMobInter` swojej klasy (schemat, stan, funkcje); log haków mobsi bohatera (69 z 308) | hak `CanInteractWith` NB działa, ale mówił „nie”: brakowało `oCMobInter::IsAvailable` |
| 26.12.2026 | 0.9.38 + APK | lista wszystkich haków `UNION_ABI` (działa / małe / średnie / wnętrze silnika); 10 nowych: `CanBeTalkedTo`, `OpenDeadNpc`, `DoDropVob`, `BeamTo`, `EquipBestWeapon`, `RemoveOverlay`, `IsHuman`, `oCGame::Pause`, `Unpause`, `CloseLoadscreen` (61 z 308) | czeka na test |
| 26.12.2026 | 0.9.37 + APK | ogólny dostęp JS do kamery (`camera.state`, `look`, `lookAt`, `space`, `point`); `lib/camera.js`: kamera sceny krążącej bez celu patrzy w środek drogi lub na bohatera, kamera rozmowy z kierunku między postaciami, z wolnej strony, przy dalekim rozmówcy na bohatera | czeka na test |
| 26.12.2026 | 0.9.36 + APK | cofnięte poprawki silnika (kamera scenek i rozmowy, dalekie postacie, zbroja i głowa, warunek zbroi); w JS: zbroja wraca po `Mdl_SetVisualBody(NO_ARMOR)`, `CanUse` pomija warunki na liczbach NB, `world.setFarTicks` | czeka na test |
| 26.12.2026 | 0.9.35 | cofnięta walka i zapis w C++; zapis zablokowany przez hak wtyczki: log i napis (JS) | czeka na test |
| 26.12.2026 | 0.9.34 | czarne/białe przejście na cały ekran nie jest oknem do klikania | czeka na test |
| 26.12.2026 | 0.9.33 | kursor wtyczki także w jej oknach; log dużych okien wtyczek | log bez alchemii: czarne przejście BLACK.TGA brało dotyk |
| 26.12.2026 | 0.9.32 + APK | `GetForegroundWindow`/`GetWindowTextA` dają okno gry; mysz Windows przejmuje dotyk tylko przy oknie wtyczki na ekranie | sterowanie wróciło; menu alchemii nie klika, zapis i ZS_Attack wilka nie działają |
| 26.12.2026 | 0.9.31 + APK | dotyk dla okien wtyczek z myszą Windows (`ShowCursor`, `GetCursorInfo`, `union.cursorShown`): alchemia, crafting, stół runiczny, statystyki NB | sterowanie znikło: NB myślał, że okno gry nie jest na wierzchu |
| 26.12.2026 | 0.9.30 | `oCNpcMessage::IsInUse`/`SetInUse` (haki ataków, EV_UseItemToState), `zCModel::FadeOutAni` (DoDie), pole `Info` dla OnChoice w `sites.js` | czeka na log |
| 26.12.2026 | 0.9.29 + APK | `GetEquippedMeleeWeapon`/`GetEquippedRangedWeapon`/`GetEquippedArmor` dla części UNION_ABI+0x1F2520; ślad błędu z miejscem wtyczki na stosie | część 0x1F2520 działa |
| 26.12.2026 | 0.9.28 + APK | haki OnChoice (kwestia z listą odpowiedzi), CreateFallDamage (destruktor `oSDamageDescriptor`), DoDie (`GetAniIDFromAniName`) | kamera i łachmany działają; klatka 23–26 ms |
| 26.12.2026 | APK | postacie dalej niż 45 m od bohatera co 250 ms (z sumą czasu), tylko z Unionem | klatka 23–26 ms zamiast 46–52 ms |
| 26.12.2026 | APK | kamera sceny NB krążąca bez celu patrzy w środek drogi (na bohatera), tylko z Unionem | łachmany zostają; kamera przy kwestiach bohatera to scena NB (`Cutscene`); klatki: postacie OpenGothic 33–62 ms, haki 2–55 ms na 5 s |
| 26.12.2026 | APK | `Mdl_SetVisualBody(..., NO_ARMOR)` nie zdejmuje zbroi z Unionem (`RX_APPLYHEROHEAD` NB); rozmowa z Unionem zawsze w trybie kamery rozmowy, logi co 1,5 s | 0.9.27: ubranie zdejmuje `RX_APPLYHEROHEAD`, kamera lata przy kwestiach bohatera |
| 26.12.2026 | 0.9.27 | bohater cały (AIVAR) dla haków; log „nie” haka CanUse; APK: kamera rozmowy po nowemu tylko z Unionem, logi kamery i zdejmowania zbroi | APK z poprawką ubrania i kamery: dalej zdejmuje ubranie, kamera dalej w ściany; 0.9.27 czeka na log |
| 26.12.2026 | 0.9.26 | haki pytań i rozkazów AI tylko dla postaci do 45 m od bohatera, co 1 s, 3 ms klatki; log zdejmowania ubrania bohatera; APK: warunek zbroi na liczbie 92 (nie atrybut) nie zdejmuje ubrania, sprawdzenie po spadku atrybutu pyta `oCNpc::CanUse`; APK: kamera rozmowy przy dalekim rozmówcy patrzy na bohatera, log odległości; w ciasnym pokoju szuka wolnej strony (odbitej, potem innych) | 0.9.25: 55–70 ms na klatkę, bohater bez ubrania; 0.9.26 czeka na log |
| 26.12.2026 | 0.9.25 | kamera rozmowy z kierunku między postaciami (APK); rozkaz AI, który hak zrobił sam, gra robi i tak | 0.9.24: łachmany są, kamera rozmowy patrzy w ściany; 0.9.25: wolniej (55–70 ms), ubranie dalej znika |
| 26.12.2026 | 0.9.24 | rozkaz AI, którego hak nie kończy przez 2 s: gra robi go sama; log haka zakładania dla bohatera (funkcje silnika, które woła) | 0.9.23: bohater dalej bez łachmanów, `EV_RemoveWeapon` 1300/s; Kroniki: po rozmowie z Aną nikt nie rozmawia (`ZSTALKBUGFIX2`); 0.9.24: łachmany są |
| 26.12.2026 | 0.9.23 | `oCNpc::CanUse` dla haków, które pytają same (warunki przedmiotu); rozkaz AI tej samej postaci do haków co 500 ms | 0.9.22: bohater bez łachmanów (hak `EquipArmor` pytał `CanUse`, dostawał 0); 0.9.23: dalej bez łachmanów |
| 26.12.2026 | 0.9.22 | pola przedmiotu wpisywane przy każdym wywołaniu (wtyczka sama zmienia jego flagi); pytanie o samą postać ważne 2 s | 0.9.21: 38–44 ms na klatkę, bohater bez łachmanów po rozmowie z Xardasem; 0.9.22: dalej bez łachmanów |
| 26.12.2026 | 0.9.21 | pytania, funkcje skryptów i rozkazy AI mają razem 6 ms klatki, potem gra robi je sama; odpowiedź na pytanie ważna 250 ms; log czasu haków co 5 s | 0.9.20: bez wywrotki, postacie w ubraniach, 10 kl./s (68 ms haków na klatkę); 0.9.21: 38–44 ms na klatkę |
| 26.12.2026 | 0.9.20 | przedmiot dla wtyczek z numerem instancji, kategorią wśród flag i miejscem noszenia; zasady miejsc `parts` (hak woła `EquipItem`) i `must` (zdejmowanie i efekty przedmiotów robi gra); nowy APK: przedmiot, który wychodzi z ekwipunku, zwalnia miejsce na ciele | testy A–F: przyczyna wywrotki przy nowej grze i postaci bez ubrań to haki zakładania; 0.9.20: nie wywala, postacie mają ubrania |
| 26.12.2026 | 0.9.18 | nowy APK: 32 kolejne miejsca haków (walka, czary, obrażenia, zapis i wczytanie, dialogi, handel, dokumenty); obiekty silnika robione dla haków (rozkaz AI, czar, opis obrażeń, informacja, wyzwalacz poziomu); miejsca gry bez postaci; `union.callFast` dla `__fastcall` | czeka na sprawdzenie |
| 26.12.2026 | 0.9.17 | nowy APK: siedem kolejnych miejsc haków (`IsHostile`, `CanSense`, `FreeLineOfSight`, `IsMonster`, `CanDrawWeapon`, `DoDie`, `DoTakeVob`), wszystkie zahaczone przez `UNION_ABI`; pytania gry raz na klatkę | czeka na sprawdzenie |
| 26.12.2026 | 0.9.16 | nowy APK: miejsca zakładania i zdejmowania przedmiotów i `ChangeAttribute` dla haków wtyczek, liczby od haka idą do oryginału, zagnieżdżone miejsca, `union.define` z `fastcall` (`zCView::GetViewport`), zmiany atrybutów i ochrony z pamięci wtyczki trafiają do gry; wiersz „Scripts” nie jest „failed”, gdy łatki działają w części | czeka na sprawdzenie |
| 26.12.2026 | 0.9.15 | pełna lista haków bez miejsca w logu; nowy APK: `oCInformationManager::Update` dla Ikarusa (Kroniki), zapis przypisań zmiennych i końca `ZS_Talk` w logu `[talk]` | Kroniki: rozmowy działają z każdym. New Balance: lista 308 haków `UNION_ABI`, `HEDIN_AUTOQUICKLOOT` bez `zCView::GetViewport` |
| 26.12.2026 | 0.9.14 | ekran wczytywania: `gameStart` = 0 jak w oryginale, pliki silnika dla wtyczek (`lib/files.js`); nowe miejsca haków `EquipItem`, `CanUse`, `AssessEnemy_S`; nowy APK: `places.wrap`, odczytane zmienne w logu `[talk]` | New Balance: hak wybiera `LOADING_NEWWORLD_12.TGA` i gra go wczytuje; działa hak `CanUse`. Kroniki: bohater zostaje z `AIVAR[4]=1` po pierwszej rozmowie |
| 26.12.2026 | 0.9.13 | haki niezależne od gry (`lib/hooks.js`): `GetAttitude`, `GetPermAttitude`, `IsDead`, `CanSee`, `GetTalentSkill`, `GetTrueGuild`, `OpenLoadscreen`; brakujące haki z nazwami; nowy APK: `scripts.watch`, `game:loading`; usunięty wzór obrazka pod `UNION_ABI` | czeka na sprawdzenie |
| 26.12.2026 | 0.9.12 | obrazek wczytywania New Balance (`LOADING_<świat>_NN`); nowy APK: droga `B_AssessTalk` w logu, przyspieszenie bez spadku klatek, mniej linii w logu | czeka na sprawdzenie |
| 26.12.2026 | 0.9.11 | komunikat w silniku New Balance (bez Uniona) wskazuje kafelek Gothic II; nowy APK: błąd skryptu moda nie wywraca gry | czeka na sprawdzenie |
| 26.12.2026 | 0.9.10 | wspólna pamięć Ikarusa i Uniona (nowy APK), obiekt postaci jest jej wskaźnikiem dla obu stron | czeka na sprawdzenie |
| 25.12.2026 | 0.9.9 | łatki z `System/` w VDF, zmienne i `IF` w łatkach, kod starego silnika nie jest zmieniany, zasady gry z `AB_Patch.patch` | czeka na sprawdzenie |
| 25.12.2026 | 0.9.8 | pamięć kompilatora, `SearchVobByName` dla wtyczek, `namespace` w menu wtyczek | skrypty `System/Autorun` wchodzą; `Union.patch` psuje postacie `UNION_ABI` |
| 25.12.2026 | 0.9.7 | licencje: `THIRD_PARTY.md`, nota gothic-api w module i w APK | nie dotyczy gry |
| 25.12.2026 | 0.9.6 | skrypty zParserExtender, łatki Ninja i `.patch` w module Union | New Balance: skrypty nie weszły (brak pamięci), 7 razy czerwony napis o Khorinis, `NAMESPACE is not known` w menu |
| 25.12.2026 | 0.9.5 | odczyt świata Kronik Myrtany | czeka na sprawdzenie |
| 25.12.2026 | 0.9.4 | okna na dotyk, przezroczystość, 3 błędy z logu, linia `[frames]` | czeka na sprawdzenie |
| 25.12.2026 | 0.9.3 | pętla `UNION_ABI`, `Gothic.ini`, osobne wyłączanie części | gra działa, okno alchemii się otwiera, ale jest białe i nie znika; przycina |
| 25.12.2026 | 0.9.2 | poprawna rola `SELF` w skryptach | wtyczki nie startowały po zwykłym uruchomieniu (błąd 0.9.2) |
| 25.12.2026 | 0.9.1 | wczytywanie świata w drugim wątku | gra rusza, ale z obcymi rozmowami i poziomami |
| 25.12.2026 | 0.9.0 | funkcje skryptów z DLL, szybszy start | wyrzucało przy nowej grze |

Starsze wersje: [CHANGELOG.md](CHANGELOG.md).

### Co dalej

1. Sprawdzić na telefonie start Kronik Myrtany, okna wytwarzania w New Balance i to, czy przedmiot trafia do plecaka.
2. Sprawdzić skrypty zParserExtender i łatki Ninja z prawdziwych modyfikacji. Wiersz **Scripts** i log (`zParserExtender ...`, `Ninja ...`) pokażą, co nie weszło.
3. Dodać do modułu Union funkcje silnika z zParserExtender, których używają skrypty z modyfikacji (`scripts.define`).
4. Usunąć przycięcia według linii `[frames]`.
5. Zapisywać zmienne postaci z New Balance razem z zapisem gry.
6. Dodać przyciski dla dalszych klawiszy New Balance (statystyki, przepisy, szybkie mikstury). Miejsc na przyciski modów jest na ekranie cztery, więcej wymaga nowego APK.
7. Odtwarzać funkcje silnika, które log wymienia jako `not done here`, zaczynając od walki i ekwipunku.
8. Dodawać miejsca haków niezależnych od gry (`lib/hooks.js`) według nazw z `missing: ...`: zbroja (`oCNpc::EquipArmor`), inne percepcje (`AssessPlayer_S`, `AssessBody_S`), obiekty (`oCMobInter::*`).
9. Ognik amuletu prowadzony przez samą wtyczkę zamiast `lib/summonedwisp.js`. `UNION_ABI` ma go całego (klawisz `KEY_SUMMON_WISP`), brakuje funkcji silnika:
   `oCWorld::CreateVob` dla postaci, `oCSpawnManager::InsertNpc`, `oCNpc::CreateVobList` i `ClearVobList` (rzeczy leżące w świecie jako `oCItem`),
   `zCVob::GetSectorNameVobIsIn`, `zCWorld::TraceRayFirstHit`, `oCNpc::DoTakeVob` wołane przez wtyczkę, ekwipunek ciał.
10. Kroniki Myrtany: według logu `[talk]` z odczytanymi zmiennymi ustalić, dlaczego `ISHEROINVISIBLE` daje 1.
11. Muzyka New Balance: sprawdzić na telefonie strefy z MP3 (0.9.123) i menu główne z WAV (0.9.137). Zostaje pogłos i funkcja `Ext_Bass_PlayMusicOnce`.
12. `Music.dat`, `SFX.dat`, `ParticleFx.dat`, `VisualFx.dat`, `Camera.dat` i `Fight.dat` wczytują się, zanim ruszą mody (`Gothic::setupGlobalScripts` w `game/main.cpp`), więc
    według kodu zdarzenie `parser` do nich nie dochodzi i skrypty wtyczek dla tych plików nie wchodzą. Do potwierdzenia w logu i do poprawienia w C++.

## Zgłaszanie błędów

Najwięcej mówią:

1. `log.txt` z tej samej gry, a po wywaleniu także `log-previous.txt` i `crash.log`,
2. zrzut zakładki **Union** z wybraną wtyczką,
3. informacja, czy to nowa gra, czy wczytany zapis, i jaka modyfikacja.

Czego szukać w `log.txt`:

| Tekst | Znaczenie |
|---|---|
| `a part of it is off, UNION_ABI.DLL+0x...` | zawiodła jedna część wtyczki, podane jest miejsce i powód |
| `the function ... of the scripts is off` | wyłączona funkcja dla skryptów |
| `... of the engine is not done here` | wtyczka użyła funkcji silnika, której jeszcze nie ma |
| `[frames] ... slow, the longest ... ms` | gra przycinała, a po dwukropku jest podział najdłuższej klatki |
| `the picture of the loading ...` | obrazek ekranu wczytywania: jego rozmiar i format albo powód, dla którego go nie ma |
| `the rest R (N passes waited for the GPU)` w `[frames]` | czas najdłuższej klatki poza zmierzonymi częściami i ile razy czekała na kartę |
| `The plugins that run as DLL have stopped` | stanęły wszystkie DLL, powód jest w tej samej linii |
| `in a mod: union: B_...` w `crash.log` | gra padła w trakcie funkcji skryptu, na którą odpowiadał mod (nowy APK) |
| `[talk] X has not taken ZS_Talk, its scripts called: ...` | postać nie odpowiedziała: co zawołał `B_AssessTalk`, z wartościami (`C_REFUSETALK{...}=1` to odmowa) |
| `This build of the game has no Union` | to nie jest silnik Onion: APK z innej gałęzi albo starszy, z osobnym kafelkiem New Balance, patrz [Który kafelek](#który-kafelek) |

## Dla programistów

### Gdzie co jest

| Miejsce | Zawartość |
|---|---|
| `common/union/` | pamięć wtyczek, interpreter x86, ładowanie DLL, Windows i biblioteka C++ |
| `common/scripting/api/api_union.cpp` | obiekt `union` dla JavaScript |
| `common/scripting/game/game_union.cpp` | pliki gracza, pliki wtyczek (`union.text`) i `Gothic.ini` |
| `common/scripting/game/game_parser.cpp` | most `parser`: DAT w chwili wczytania, dla skryptów wtyczek (sam nic nie kompiluje) |
| `mods/union/index.js` | początek moda; `RULED`: w Kronikach reguły gry zostają silnikowi, działają wtyczki, koło i ustawienia |
| `mods/union/index.js` | start moda, zdarzenia, stan wtyczek |
| `mods/union/lib/objects.js` | postacie, przedmioty i świat w pamięci wtyczek |
| `mods/union/lib/views.js` | okna i obrazki |
| `mods/union/lib/pointer.js` | palec jako mysz |
| `mods/union/lib/options.js` | ustawienia |
| `mods/union/lib/symbols.js`, `externals.js` | zmienne skryptów i funkcje z DLL |
| `mods/union/lib/addons/` i `tools.js`, `inventory.js`, `xpbar.js`, `wisp.js` | wtyczki odtworzone w modzie |
| `mods/union/lib/tables.js` | adresy i układy pól, plik robiony przez `tools/union/engine_tables.py`, nie edytować ręcznie |
| `mods/union/LICENSE-gothic-api.txt` | licencja gothic-api (BSD 3-Clause), z której pochodzą dane `tables.js`; jedzie z modułem w APK i w zipie |
| `THIRD_PARTY.md` | licencje bibliotek i danych, oraz czego nie ma w repozytorium i dlaczego; APK ma je w `assets/licenses/` |
| `mods/union/lib/compiler.js` | kompilator Daedalus: hooki `_OLD`, `namespace`, `while`, kod jak z oryginalnego kompilatora |
| `mods/union/lib/autorun.js` | które skrypty zParserExtender i łatki Ninja wchodzą i w jakiej kolejności, raport |
| `mods/union/lib/unionpatch.js` | łatki `.patch` Uniona: odczyt (zmienne, `IF`, opcje), zapis danych, rozpoznawanie kodu |
| `mods/union/lib/patchinfo.js` | znane łatki modyfikacji: co robią i czy OpenGothic ich potrzebuje |
| `mods/union/lib/patchrules.js` | zasady gry z łatek (broń na zręczność, kusze na siłę), w zdarzeniu `combat:attributes` |
| `mods/union/lib/worn.js` | hełm, trofeum i artefakt bohatera: rzeczy, na które OpenGothic nie ma miejsca |
| `mods/union/lib/wispsight.js` | co ognik wie o całej lokacji: liczba roślin i tabliczek, 30 roślin za rudę, podgląd rzadkiej rośliny albo tabliczki |
| `mods/union/lib/summonedwisp.js` | ognik ze skryptów (`WISP_DETECTOR`), którego w oryginale prowadzi wtyczka |
| `mods/union/lib/summons.js` | przywołańcy bohatera: odchodzą przy przemianie, zmianie świata i wczytaniu |
| `mods/union/lib/blasts.js` | wybuch czaru: jak daleko sięga i kogo omija |
| `mods/union/lib/blink.js` | Błysk: dwa stuknięcia pokazują miejsce, zasady wtyczki |
| `mods/union/lib/locks.js` | zamknięte skrzynie: akcja naciska klawisz wtyczki dla siły, runy albo wytrychów |
| `mods/union/lib/rhythm.js` | jak często pracują wtyczki: pełne tempo, gdy coś się dzieje, inaczej połowa |
| `mods/union/lib/buttons.js` | miejsca przycisków wtyczek na ekranie telefonu |
| `mods/union/lib/wheel.js` | koło szybkiego wyboru: dziewięć rzeczy z ekwipunku |
| `mods/union/lib/barplace.js` | paski życia, many, wytrzymałości i doświadczenia z podpisami tam, gdzie chce gracz, i okno do ich przesuwania |
| `mods/union/lib/savesymbols.js` | zapis sprzed aktualizacji modyfikacji: stare numery symboli skryptów na nowe |
| `mods/union/lib/maps.js` | gdzie na ekranie jest mapa ze skryptów (`Doc_CreateMap`) i jakie ma proporcje |
| `mods/union/lib/statwindow.js` | strona *Okno statystyk*: na całą wysokość ekranu, wielkość liter (`[Union] bStatsFullHeight`, `iStatsLetters`) |
| `mods/union/lib/inventorysize.js` | strona *Rozmiar ekwipunku*: kolumny, wiersze, kratki, opis i napisy (`[Union] iInventory…`) |
| `mods/union/lib/worldsearch.js` | `oCWorld::SearchVobByName` dla wtyczek: punkty świata OpenGothic jako voby |
| `mods/union/lib/worldvobs.js` | funkcje wtyczki, które zmieniają obiekty świata po nazwie: skrzynie, drzwi, wyzwalacze, ukrywanie, zapas żył rudy, dialog innej postaci, dokładane i zabierane części świata, łódź |
| `mods/union/lib/movers.js` | kto jedzie z łodzią, windą lub platformą i którzy towarzysze wsiadają z bohaterem |
| `mods/union/lib/guides.js` | przewodnik czeka na bohatera, który został z tyłu |
| `mods/union/lib/hitrules.js` | bossowie nieodrzucani ciosem, pułapki i strefy obrażeń, celownik w zasięgu ciosu |
| `mods/union/lib/trails.js` | smugi za bronią przy ciosie i za strzałą |
| `mods/union/lib/stopwatches.js` | stopery Uniona (`Common::Timer`) postaci, których tura nie wypada w każdej klatce |
| `mods/union/lib/remembered.js` | własne wartości wtyczek przy postaciach w zapisie gry |
| `mods/union/lib/newtarget.js` | postać w walce dostaje innego wroga: jej stan zaczyna się od nowa |
| `mods/union/lib/instancevars.js`, `dryrun.js` | co funkcja instancji mówi wtyczkom o postaci; brakujące wartości dla postaci ze starych zapisów |
| `mods/union/lib/deathtalk.js` | w logu: o co skrypty pytały wtyczkę po śmierci zabitego przez bohatera |
| `mods/union/lib/picture.js` | jasność obrazu i wyłącznik smug w zakładce Grafika |
| `mods/union/lib/partialfocus.js` | swobodne kroki w bok w walce |
| `mods/union/lib/doors.js` | drzwi w celu bohatera jak w oryginale i zapis w logu, co się dzieje, gdy próbuje je otworzyć (linie `[door]`) |
| `mods/union/lib/engineways.js` | drobne reguły oryginału, na które czeka fabuła: kryształy, punkty spoza sieci dróg, miejsca do kopania, punkt przybycia do świata |
| `mods/union/lib/hooklist.js` | pełna lista haków wtyczki w logu, dla `tools/union/missing.py` |
| `mods/union/lib/dialogs.js` | `oCInfoManager::GetInformation` i `oCInfo::AddChoice`: opcje rozmowy, które dokłada wtyczka |

### Jak dodać brakującą funkcję silnika

1. Znajdź jej adres: jest w logu albo w zakładce Union, a nazwa w [docs/union/union_api.csv](docs/union/union_api.csv).
2. Dopisz odpowiedź w `objects.js` (`answer("oCNpc::...", ...)`) albo w `runtime.js`. Gdy wtyczki **hakują** funkcję, którą OpenGothic też wykonuje, dopisz
   wiersz w `CALLS` (`lib/hooks.js`) i nazwę w `tools/union/hook_sites.py`, potem `python3 -I tools/union/hook_sites.py <gothic-api> mods/union/lib/sites.js`.
3. Uruchom test z prawdziwą wtyczką.

### Testy

| Test | Co sprawdza |
|---|---|
| `tests/mods/union_test.cpp` | interpreter, pamięć i mod, bez plików gry |
| `tests/mods/union_run.cpp` | prawdziwe DLL po kolei, w udawanym świecie |
| `tests/mods/scripts_run.cpp` | prawdziwe skrypty modyfikacji razem z prawdziwym DLL |
| `tests/js/union_compiler.test.js`, `union_autorun.test.js` | kompilator, wybór skryptów, Ninja i `.patch` w małej maszynie Daedalus (`node --test tests/js/*.test.js`) |
| `tests/js/union_patches.test.js` | łatki New Balance: zmienne, `IF`, kod i dane, pliki z `System/` w VDF, zasady gry |
| `tests/js/union_lego.test.js` | gra z LeGo i wtyczki Kronik: Union nic nie zmienia; moduł na APK bez Uniona |
| `tests/js/union_objects.test.js` | obiekt postaci jako jej wskaźnik dla Ikarusa (`npc.pointer`) |
| `tests/sharedmemory_test.cpp`, `tests/mem32_test.cpp` | wspólna pamięć Ikarusa i wtyczek: oba kierunki, wątki, kod exe, obiekty postaci; bloki Ikarusa poza obrazem exe |

Dwa ostatnie potrzebują własnych plików gry, sposób uruchamiania jest w [docs/UNION.md](docs/UNION.md). Budowanie pozostałych testów: [tests/mods/README.md](tests/mods/README.md).

### Zasady

- Każda zmiana spełnia [warunek](#warunek-bez-uniona-gra-zostaje-bez-zmian): bez działającego skryptu Union podstawka gra się jak dotąd. Nowe miejsce w silniku ma być domyślnie
  wyłączone i wracać do tego, gdy skrypt się zatrzyma (`ModHost::release`).
- Obsługa skryptów i funkcji modyfikacji (zParserExtender, Ninja, `.patch`, kolejne wtyczki) to kod modułu Union w JavaScript. W C++ wolno dodać tylko most,
  który bez modułu nic nie robi. Nie przerabiamy silnika ani skryptów podstawki pod konkretną modyfikację.
- Do repozytorium nie trafiają pliki gry, Uniona, wtyczek ani modyfikacji.
- Kod innych projektów tylko na licencji, która na to pozwala (MIT, BSD, zlib, Boost), z wpisem w [THIRD_PARTY.md](THIRD_PARTY.md).
  Union, zParserExtender, wtyczki, Ikarus i LeGo nie mają podanej licencji, a Ikarus i LeGo z Ninja (Toolkit) mają licencję niekomercyjną
  i nie wolno ich używać poza Ninja: z nich nie bierzemy kodu, tylko odtwarzamy zachowanie z opisu.
- Działamy w JavaScript. C++ to tylko mały, ogólny most, a gdy jest potrzebny, trzeba napisać, że wymaga nowego APK.
  Rysowanie i układ też należą do JS. Gdy coś potrzebuje w C++ więcej niż mostu, najpierw pytamy właściciela gałęzi.
- Po zmianie skryptu trzeba podnieść wersję w `mods/union/manifest.json`, bo wygrywa nowsza wersja moda.

#### Zip na czat, commity rzadziej

- **Każda poprawka moda idzie najpierw na czat jako zip** (`union-<wersja>.zip`, z `manifest.json` w środku), żeby dało się ją od razu wgrać
  i sprawdzić w grze.
- **Małych poprawek nie wysyłamy co chwilę na gałąź.** Czekają lokalnie i idą na `Onion` razem, gdy zbierze się coś większego (np. kilka
  sprawdzonych poprawek albo zmiana w C++, bez której nie da się zbudować APK) lub gdy właściciel gałęzi o to poprosi.
- **Zmiany Uniona idą tylko na gałąź `Onion`**, bez nadpisywania historii.
- Pliki z gier i modyfikacji oraz logi graczy zostają poza repozytorium. Zip zawiera tylko katalog `mods/union`.
- Każda wersja ma wpis w [CHANGELOG.md](CHANGELOG.md) i wiersz w [dzienniku](#dziennik). Po teście w grze wynik trafia do tego wiersza.
