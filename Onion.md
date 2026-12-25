# Onion: Union w OpenGothic

Onion to gałąź OpenGothic, która uruchamia wtyczki **Uniona** (pliki DLL z Gothica 1 i 2) na Androidzie, bez Windowsa i bez oryginalnego silnika.
Ten plik wyjaśnia, jak to działa. Stan na wersję **Union 0.9.3** (25.12.2026).

- Lista zmian: [CHANGELOG.md](CHANGELOG.md)
- Szczegóły techniczne i stan każdej wtyczki: [docs/UNION.md](docs/UNION.md)
- API dla modów w JavaScript: [docs/MODS.md](docs/MODS.md)
- Czego wtyczki potrzebują od silnika: [docs/UNION_LISTA.md](docs/UNION_LISTA.md)

## Spis treści

1. [W skrócie](#w-skrócie)
2. [Instalacja na telefonie](#instalacja-na-telefonie)
3. [Obsługa w grze](#obsługa-w-grze)
4. [Jak to działa](#jak-to-działa)
5. [Skrypty modyfikacji i DLL](#skrypty-modyfikacji-i-dll)
6. [Gdy wtyczka zawiedzie](#gdy-wtyczka-zawiedzie)
7. [Szybkość](#szybkość)
8. [Co działa, a czego jeszcze nie ma](#co-działa-a-czego-jeszcze-nie-ma)
9. [Zgłaszanie błędów](#zgłaszanie-błędów)
10. [Dla programistów](#dla-programistów)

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
| **Odtworzone w modzie** | Zasady wtyczki są napisane od nowa w JavaScript, a obrazki i menu pochodzą z paczki gracza. Działają szybciej i nie potrzebują pliku exe | `zUtilities`, `Union_XP_Bar`, `Union_Adv_Inventory`, `Union_Ognik`, `QuickLoot` |

Są też wtyczki niepotrzebne, np. `zBinkFix`: OpenGothic robi to samo sam albo naprawiają błąd programu, który tu nie działa. Mod ich nie uruchamia i pisze dlaczego.

## Instalacja na telefonie

### Potrzebne pliki

| Plik | Gdzie | Po co |
|---|---|---|
| `Gothic2.exe` (2.6 fix), a w Gothic 1 `GothicMod.exe` (1.08k) | `System` | dla prawdziwych DLL |
| `Shw32.dll` (rdzeń Uniona 1.0, sprawdzona też wersja 1.0m) | `System` | dla wtyczek zrobionych pod Union 1.0 |
| wtyczki `.vdf` | `Data/Plugins` | |
| wtyczki `.dll` | `System/Autorun` | |

Pliki exe i DLL pochodzą z gry i z Uniona gracza. **Nie ma ich w repozytorium ani w APK**, a gra tylko je czyta.

### Budowanie APK w Termux

```bash
bash update.sh
```

Skrypt pobiera gałąź `Onion` i buduje APK. Odrzuca przy tym lokalne zmiany w plikach repozytorium. Gotowy plik to `Download/Gothic-Onion.apk`.
Każdy APK z tego samego telefonu ma ten sam podpis, więc nowy instaluje się na starym.

### Zip czy nowy APK?

Union składa się z silnika (C++, w APK) i moda (JavaScript). Mod jest wbudowany w APK, a zip dodany w launcherze (menu „⋮” → *Zainstalowane mody* → *Add a mod (.zip)*) go zastępuje, gdy jest nowszy.

- Zmienił się tylko skrypt: wystarczy zip.
- Zmienił się też C++: potrzebny jest nowy APK. [CHANGELOG.md](CHANGELOG.md) podaje to przy każdej wersji.

## Obsługa w grze

- **Ustawienia → Pluginy**: lista wtyczek, włączanie i wyłączanie, ustawienia każdej z nich. Nazwy i opisy pochodzą z menu samych wtyczek.
- **Ustawienia → Mody → zakładka Union** (na klawiaturze F10): dokładny stan każdej wtyczki.
- Komenda **`union`** w konsoli modów wypisuje to samo tekstem.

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

Sam oryginalny silnik nie działa. Wyjątkiem są proste funkcje, które tylko czytają lub liczą coś na obiektach: te wykonują się wprost z pliku exe gracza
(ponad 900 w Gothicu 2, ponad 600 w Gothicu 1).

### 4. Obiekty gry

Mod układa w pamięci wtyczek bohatera, postacie w pobliżu, przedmioty, świat i zegar, dokładnie w takim układzie pól jak w oryginale. Dzieje się to przed
każdym uruchomieniem wtyczek. Potem mod porównuje pola i przenosi do gry to, co wtyczka zmieniła, np. życie, manę, ekwipunek czy zmienne postaci.

### 5. Okna i obrazki

Okna wtyczek (`zCView`) mod zamienia na obrazki i napisy rysowane przez OpenGothic. Rozmiary są takie jak w oryginale: ekran ma 8192 × 8192 jednostek,
niezależnie od rozdzielczości telefonu.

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

## Gdy wtyczka zawiedzie

Błąd wtyczki nie powinien zatrzymać gry:

- **Część pętli.** Pętla `UNION_ABI` to ok. 110 osobnych części. Gdy jedna zawiedzie, wyłącza się tylko ona, a reszta pracuje dalej.
- **Funkcja skryptów.** Funkcja z DLL, która zawiedzie, zostaje wyłączona, a skrypt dostaje 0, tak jak bez wtyczki.
- **Brakująca funkcja silnika.** Ok. 260 prostych funkcji Gothica 2, których jeszcze nie odtworzyliśmy, na razie nic nie robi. Log wymienia każdą, której wtyczka użyła.
- **Zasłonięty ekran.** Gdy zawiedzie część wtyczki, a jej obraz na cały ekran nie zmienia się przez 3 s, mod przestaje go rysować.

Wyłączone części wracają po ponownym uruchomieniu gry. Miejsce i powód są w logu.

## Szybkość

- Pliki exe i DLL wczytują się tylko wtedy, gdy potrzebuje ich choć jedna włączona wtyczka.
- Wtyczki pracują najwyżej ok. 60 razy na sekundę, także na ekranie 90 lub 120 Hz.
- Gdy wtyczki zajmują więcej niż 1/3 czasu, mod uruchamia je rzadziej, najrzadziej co 66 ms. W klatkach pomiędzy zostaje ich ostatni obraz.
- Po 600 klatkach log podaje, ile milisekund zajmują: `the plugins that run as DLL take ... ms of a frame`.

`UNION_ABI` w teście na komputerze zajmuje ok. 4 ms, a wczytuje się ok. 3 s. Telefon jest wolniejszy. Pomiaru wersji 0.9.3 na telefonie jeszcze nie ma.

## Co działa, a czego jeszcze nie ma

Pełna tabela jest w [docs/UNION.md](docs/UNION.md#what-works).

**Sprawdzone na telefonie:** pasek doświadczenia (`Union_XP_Bar`) i ognik (`Union_Ognik`).

**Sprawdzone tylko w testach na komputerze:**

- 27 z 30 wtyczek uruchomionych jako prawdziwe DLL przechodzi bez błędu. To nie znaczy, że każda robi już w grze wszystko.
- Cały start świata New Balance (1379 postaci) i pętla `UNION_ABI` w wersji 0.9.3.

**Czego jeszcze nie ma:**

- Dodatkowe zmienne postaci z New Balance nie trafiają do zapisu gry. Po wczytaniu część mechanik zaczyna od zera.
- Części walki i ekwipunku, która zależy od nieodtworzonych funkcji silnika.
- Większości hooków w środku silnika, np. w rysowaniu ekwipunku i menu.
- Klawiatury dla DLL: wtyczka, która czeka na klawisz, go nie dostanie. Wtyczki odtworzone w modzie mają własne przyciski na ekranie.

Osobny silnik New Balance (`nb/`) to inny projekt. Union go nie używa i nie zmienia.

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
| `The plugins that run as DLL have stopped` | stanęły wszystkie DLL, powód jest w tej samej linii |

## Dla programistów

### Gdzie co jest

| Miejsce | Zawartość |
|---|---|
| `common/union/` | pamięć wtyczek, interpreter x86, ładowanie DLL, Windows i biblioteka C++ |
| `common/scripting/api/api_union.cpp` | obiekt `union` dla JavaScript |
| `common/scripting/game/game_union.cpp` | pliki gracza i `Gothic.ini` |
| `mods/union/index.js` | start moda, zdarzenia, stan wtyczek |
| `mods/union/lib/objects.js` | postacie, przedmioty i świat w pamięci wtyczek |
| `mods/union/lib/views.js` | okna i obrazki |
| `mods/union/lib/options.js` | ustawienia |
| `mods/union/lib/symbols.js`, `externals.js` | zmienne skryptów i funkcje z DLL |
| `mods/union/lib/addons/` i `tools.js`, `inventory.js`, `xpbar.js`, `wisp.js` | wtyczki odtworzone w modzie |
| `mods/union/lib/tables.js` | adresy i układy pól, plik robiony przez `tools/union/engine_tables.py`, nie edytować ręcznie |

### Jak dodać brakującą funkcję silnika

1. Znajdź jej adres: jest w logu albo w zakładce Union, a nazwa w [docs/union/union_api.csv](docs/union/union_api.csv).
2. Dopisz odpowiedź w `objects.js` (`answer("oCNpc::...", ...)`) albo w `runtime.js`.
3. Uruchom test z prawdziwą wtyczką.

### Testy

| Test | Co sprawdza |
|---|---|
| `tests/mods/union_test.cpp` | interpreter, pamięć i mod, bez plików gry |
| `tests/mods/union_run.cpp` | prawdziwe DLL po kolei, w udawanym świecie |
| `tests/mods/scripts_run.cpp` | prawdziwe skrypty modyfikacji razem z prawdziwym DLL |

Dwa ostatnie potrzebują własnych plików gry, sposób uruchamiania jest w [docs/UNION.md](docs/UNION.md). Budowanie pozostałych testów: [tests/mods/README.md](tests/mods/README.md).

### Zasady

- Do repozytorium nie trafiają pliki gry, Uniona, wtyczek ani modyfikacji.
- Zmiany Uniona idą tylko na gałąź `Onion`.
- Po zmianie skryptu trzeba podnieść wersję w `mods/union/manifest.json`, bo wygrywa nowsza wersja moda.
