# Lista zmian: Onion (Union), gałąź touch-ui

Wtyczki Uniona (pliki DLL z Gothica 1 i 2) uruchamiane w OpenGothic ze skryptu JavaScript, na Androidzie.
Najnowsze zmiany są na górze. Jak to działa: [docs/UNION.md](docs/UNION.md), API dla modów: [docs/MODS.md](docs/MODS.md).

## 2.01.2027
### 0.11.18: nazwy rzadkich roślin jak w grze
**Wystarczy zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- Strona ognika w oknie NB bierze nazwy rzadkich roślin ze skryptów gry, więc są takie same jak w plecaku. Wcześniej, gdy rośliny nie było w lokacji, pokazywała nazwę przetłumaczoną przez moda („Czereśnia trolla”).
- Bez umiejętności pokazywania rośliny i tabliczki na tej stronie są szare i nie reagują na dotyk, a napis mówi, jak jej nauczyć ognika.

### 0.11.17: ognik zna całą lokację
**Wystarczy zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Ognik z amuletu ma swoje umiejętności z New Balance.** W rozmowie z nim działają teraz: liczba wszystkich roślin, rzadkich roślin i tabliczek w lokacji, zebranie 30 zwykłych roślin za magiczną rudę oraz pokazanie rzadkiej rośliny albo tabliczki (umiejętność za część otchłani od Ahirona albo 10000 złota). Wcześniej wtyczka szukała w świecie, którego w tej grze nie widzi, i znajdowała zero.
- Podgląd trwa 20 sekund, jak w oryginale: kamera leci do znalezionej rzeczy, palcem można się rozejrzeć, dotknięcie wraca wcześniej. Gdy ktoś uderzy bohatera, podgląd kończy się od razu.
- Kafelek **OGNIK** w oknie NB: gdy ognik jest przywołany, otwiera stronę z liczbami, przyciskami POROZMAWIAJ i ODEŚLIJ oraz wyborem rzeczy do pokazania. Pierwsze dotknięcie nadal po prostu go przywołuje.
- Shift+C rozpoczyna rozmowę z ognikiem.
- Świat jest przeglądany po kawałku i tylko podczas rozmowy z ognikiem albo na jego stronie, więc w zwykłej grze nic to nie kosztuje.
- Jeszcze nie działa na całą lokację: liczba nieokradzionych osób (`bToggleWispStealInfo`).

### 0.11.16: ognik w oknie NB, pochodnia świeci
**Wystarczy zip**, a z nowym APK płomień jest dokładnie na pochodni. Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Pochodnia i latarnia z New Balance świecą.** Gra rysowała samą rzecz w ręce, bez jej efektu (ognia i światła). W starszej aplikacji mod sam daje płomień i światło obok ręki, więc płomień może być trochę przesunięty. Nowe APK (mały most: trzeci argument `npc.setDecor`) przypina efekt rzeczy do kości.
- Nowy kafelek **OGNIK** na drugiej stronie okna NB. Jedno dotknięcie przywołuje ognika z amuletu, drugie go odsyła. Bez amuletu kafelek jest szary. Zakładka „Ognik” i Shift+F5 działają jak dotąd.

### 0.11.15: przycisk STWORY osobno, styl walki, narzędzia i strzałka w oknie NB
**Wystarczy zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Przycisk STWORY** jest znowu osobno na ekranie. Od razu otwiera rozkazy, bez kafelków. Widać go tylko przy żywych przywołańcach, a wyłącza się go przy wtyczce jako „Przycisk: stwory”. Kafelek przywołańców zniknął z okna NB.
- **Styl walki**: nowicjusz, wprawny, ekspert albo mistrz dla założonej broni białej. Szary styl mówi, ile procent walki brakuje.
- **Narzędzia**: pochodnia, latarnia, osełka, śpiwór, wędka i zwój wskrzeszenia.
- **Przepisy** i **Dary bogów** otwierają okna New Balance, które na komputerze są pod C i Ctrl+F1.
- Na stronie jest 6 kafelków. Dalej prowadzi strzałka z boku okna albo przesunięcie palcem. Tak samo działają strony mikstur. Szare kafelki są na końcu.

### 0.11.14: kafelek druida wyszarzony dla innych klas
**Wystarczy zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- W oknie NB kafelek DRUID jest szary z podpisem „nie grasz druidem”. Włącza się sam, gdy bohater pójdzie drogą druida albo pozna przemianę.

### 0.11.13: przycisk NB i golemy, które nie zostają w tyle
**Wystarczy zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Nowy przycisk NB** zastępuje przyciski SnC, STRZAŁY/BEŁTY i STWORY. Otwiera okno z kafelkami: SnC, strzały albo bełty, przywołańcy, celowanie, mikstury i druid. Strzałka w rogu i „wstecz” wracają do kafelków.
- **SnC**: otwiera okno wtyczki. Gdy nie grasz w trybie SnC, kafelek jest wyszarzony.
- **Przywołańcy**: rozkazy (atak, tryb, przywołaj, odeślij) i paski zdrowia.
- **Celowanie**: czy w walce namierzać spokojne stworzenia i sojuszników (na komputerze Shift + H).
- **Druid**: wybór przemiany dla runy, z rysunkiem zwierzęcia i krótkim opisem. „Opisy przemian” otwierają okno wtyczki (na komputerze Shift + P).
- **Rozmiar okna**: Ustawienia moda → Okno NB, od 60% do 140%. Rozmiar przycisku zmienisz w ustawieniach dotyku: Układ przycisków.
- **Golemy i inni przywołańcy**: kto przez 5 sekund nie może dojść do bohatera (kręci się przy schodach, został na innym piętrze), pojawia się za nim, tam gdzie jest na niego miejsce. Nie w walce ani w rozmowie.
- Bez zmian: BIEG, COMBO, KOŁO, ZBIERZ i POMIŃ.

### Kolizja modeli ze szkieletem stoi tam, gdzie model
**Potrzebny nowy APK**, zip bez zmian. Potwierdzone w grze (sala ze stołem w mieście orków).
- **Orki w powietrzu i niewidzialna ściana w mieście orków.** Stół to dwa grobowce (`GRAVE_ORCOBERST_FULL1.MDS`). Gra rysowała je w dobrym miejscu, ale ich kolizja stała obok, więc orki stały na niewidzialnym blacie, a bohater nie mógł przejść. Teraz kolizja jest tam, gdzie widać model. Dotyczy też innych takich dekoracji w grze.

### Kolizja pomniejszonych i powiększonych obiektów
**Potrzebny nowy APK**, zip bez zmian. Sprawdzone testem na komputerze, w grze jeszcze nie.
- Twórcy modów mogą zmniejszyć lub powiększyć obiekt w świecie. Gra rysowała go dobrze, ale liczyła kolizję na odwrót: obiekt zmniejszony do połowy miał kolizję cztery razy za dużą, a powiększony dwa razy cztery razy za małą. Mogły z tego wychodzić niewidzialne ściany. Teraz kolizja ma rozmiar tego, co widać.
- Log podaje, co zatrzymało bohatera: `[move] blocked by NAZWA.3DS at … scale …`.

## 1.01.2027
### 0.11.12: dowódcy orków nie wiszą w powietrzu
**Wystarczy zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Orki w powietrzu w mieście orków.** Punkt dwóch dowódców leży wewnątrz bryły stołu. Gra nie widziała stamtąd podłogi obok, więc stawiała ich na wysokości blatu, około metra nad ziemią. Teraz po około 2–4 sekundach trafiają na wolne miejsce na podłodze tuż obok. Działa też w starych zapisach i dla innych postaci w takiej sytuacji.
- Bez zmian zostają postacie w łóżkach i na ławkach, na piętrach domów, w walce i w rozmowie. W logu: `[routine] … is put beside it`.

### 0.11.11: obrazek przy wczytywaniu zapisu z miasta i kopalni orków
**Wystarczy zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Czarny ekran wczytywania.** New Balance wybiera obrazek tylko z numerowanych (`LOADING_OLDWORLD_01`…), a miasto i kopalnia orków mają po jednym bez numeru. Przy wczytaniu zapisu stamtąd zostawał pusty `LOADING.TGA`: sam pasek na czarnym tle. Teraz pojawia się obrazek tego świata.

### 0.11.10: bez fałszywego ostrzeżenia w kopalni orków
**Wystarczy zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Czerwony napis o uszkodzonych obiektach kopalni orków.** To był fałszywy alarm. New Balance sprawdza, czy jeden obiekt kopalni stoi na swoim miejscu, a mod odpowiadał, że go nie ma. Teraz podaje jego prawdziwe położenie. Gdyby kopalnia naprawdę była uszkodzona, napis dalej się pojawi. W logu: `[world] a plugin looks for MOB_EVT_TRAILER_17 …`.

### 0.11.9: szybciej w mieście orków
**Przyspieszenie: potrzebny nowy APK i ten zip.** W grze: miasto orków 22 ms na klatkę zamiast 52–55.
- **Spadki klatek w mieście orków (nowy APK).** Log pokazał dwa koszty. Przy każdym pytaniu skryptów do wtyczki mod przepisywał około 100 zmiennych postaci w obie strony, w mieście ponad 300 razy na klatkę. Teraz robi to sama aplikacja, na komputerze około 40 razy szybciej.
- **Plecak bohatera (nowy APK).** Cały plecak był czytany od nowa kilka razy na klatkę (około 4,5 ms). Teraz tylko wtedy, gdy coś się w nim zmieniło.
- SI, reakcje i częstość obliczeń są bez zmian.
- **Log.** `[measure]` zapisuje się też od razu, gdy gra zwalnia, i podaje, o co skrypty pytają wtyczki najczęściej. Czerwone komunikaty gry trafiają do logu: `[red] …`.

### 0.11.8: szkielety mają ciała, krwiopijca milczy, szybsze wtyczki
**Szkielety i krwiopijca: wystarczy zip. Przyspieszenie: potrzebny nowy APK.** Szkielety i krwiopijca potwierdzone w grze.
- **Szkielety bez ciała.** New Balance zakłada im hełm jako drugi pancerz. Na PC mieszczą się oba, u nas hełm zdejmował zbroję i zostawała sama czaszka z mieczem. Teraz hełm trafia na głowę, a zbroja zostaje. Naprawia się też w starych zapisach. W logu: `[helmet] …`.
- Uwaga: wraz ze zbroją szkielety traciły jej ochronę. Teraz ją mają, więc są twardsze, tak jak na PC.
- **Bohater gadał jako krwiopijca.** Wtyczka pyta grę, czy bohater jest przemieniony, a gra nie odpowiadała, więc skrypty traktowały krwiopijcę jak człowieka: okrzyki w walce, style broni, pasek wytrzymałości. Teraz odpowiada. Ludzki głos jest też wyłączony na czas przemiany.
- Uwaga: przemiana ze zwoju ma teraz limit czasu, tak jak na PC (inteligencja + 2 × poziom + 120 sekund, potem ubywa zdrowia).
- **Spadki klatek (nowy APK).** Około połowy czasu klatki z wtyczkami zajmuje wykonywanie kodu `UNION_ABI.DLL`. Ten kod wykonuje się teraz szybciej: na komputerze zwykle o 15–35%. Wyniki są takie same (30 tysięcy uruchomień funkcji wtyczki, stary i nowy sposób). Częstość obliczeń, SI i reakcje w walce są bez zmian.
- **Pomiar w logu (nowy APK).** Linia `[measure] …` raz na minutę i osobno w walce: ile trwa klatka wtyczek i które funkcje kosztują najwięcej.

### 0.11.7: pierścienie teleportacji i śpiwór działają
**Wystarczy zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Pierścień teleportacji szedł na palec i nic się nie działo.** W New Balance ma flagę pierścienia, ale nie ma funkcji zakładania, tylko funkcję użycia (jak mapa). Gra patrzyła na samą flagę. Teraz taki przedmiot jest używany. Dotyczy wszystkich pierścieni teleportacji w skryptach, także z koła szybkiego wyboru.
- **Śpiwór** miał to samo: flaga pasa, więc był zakładany zamiast rozkładany.
- Pierścień, który już siedzi na palcu: pierwsze stuknięcie go zdejmuje, drugie teleportuje.
- Zwykłe pierścienie, amulety i pasy zakłada się jak dotąd. W logu: `[use] … is used and not put on`.

### 0.11.6: rytuał Oka Innosa, duchy przy Kruku, napisy końcowe
**Wystarczy zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Rytuał Oka Innosa.** Magowie stoją w kręgu i patrzą w środek, a gra wymagała, żeby Vatras zobaczył bohatera. Gdy stało się za nim, nie zaczynał rozmowy. Teraz mag z kręgu zauważa bohatera z 5 m, także za plecami. Pętla kręgu nie czeka już w każdym obrocie do 3 s, więc magowie częściej rzucają swoje efekty.
- **„Duch Baldara” w walce z Krukiem.** Walka idzie dalej dopiero, gdy wszystkie osiem duchów podejdzie do Kruka na 3 m. Duch, który przez 12 s nie zbliżył się ani o metr, jest stawiany obok niego. Duchów, które idą same, mod nie rusza. W logu: `[raven] …`.
- **Napisy końcowe.** Po napisach gra wraca do menu głównego (wcześniej zostawała w świecie). W czasie napisów jest przycisk „POMIŃ”.

## 31.12.2026
### 0.11.5: przemiana bez korony na ogonie i bez napisu o nagości, korona nie spada
**Wystarczy zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Krwiopijca miał koronę na ogonie.** Mod zdejmuje teraz koronę i trofeum z modelu tuż przed przemianą, a po powrocie zakłada je z powrotem. Na zwierzęciu niczego nie rysuje.
- **Przemiana po cichu zdejmowała koronę, trofeum i ramki „założone”.** Plecak zwierzęcia jest pusty, więc mod uznawał, że rzeczy sprzedano. Skrypt zdjęcia działał na zwierzęciu, więc premia korony zostawała bohaterowi, a po ponownym założeniu dodawała się drugi raz. Teraz podczas przemiany nic nie jest zdejmowane. Premii dodanych wcześniej w zapisie mod nie cofa.
- **Teleport:** po przemianie korona była już tylko widoczna, a nie założona, więc znikała przy pierwszej zmianie świata. Dodatkowo po każdym skoku dalej niż 20 m mod zakłada koronę i trofeum na model od nowa.
- **Napis „nie biegaj nago”** nie pokazuje się, gdy bohater jest zwierzęciem. Bohaterowi bez zbroi dalej się pokaże.
- W logu linie `[worn]`: co i dlaczego zostało założone na model.

### 0.11.4: także sam cios odejmuje kukle zdrowie
**Wystarczy zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Pierwszy cios nie zabierał kukle zdrowia, schodziło dopiero krwawienie.** Wtyczka odejmuje obrażenia ciosu i w tej samej chwili leczy kukłę do pełna. Mod zapamiętuje teraz, ile cios zabrał, i odejmuje to po nim: od razu widać ubytek, potem dochodzi krwawienie, a następny cios znowu zaczyna od pełnego zdrowia.
- W logu: `[dummy] … the blow itself takes 320, health 50000 -> 49680`.

### 0.11.3: kukła treningowa pokazuje ubytek z ostatniego ciosu
**Wystarczy zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Każdy cios zaczyna od pełnego zdrowia (np. 50000), potem efekty ciosu (krwawienie, trucizny, bonusy) schodzą np. do 48500 i tak zostaje do następnego ciosu.** Wersja 0.11.2 leczyła kukłę także między ciosami, co sekundę. Tego leczenia już nie ma, a leczenie z samej wtyczki jest cofane.
- W logu linie `[dummy]` (pierwsze 120) pokazują każdą zmianę zdrowia kukły i ile ms po ciosie przyszła.

### 0.11.2: kukła treningowa odzyskuje zdrowie przy każdym nowym ciosie
**Wystarczy zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- **W kombinacji ubytki się sumowały.** Na PC każdy nowy cios zaczyna od 100% zdrowia kukły, więc widać ubytek tylko z ostatniego uderzenia (z trucizną i krwawieniem). Teraz mod przywraca jej pełne zdrowie tuż przed każdym ciosem, strzałą i czarem, a poza tym co sekundę, tak jak robi to wtyczka na PC. Dotyczy kukieł do 40 metrów od bohatera.
- Przyczyna sumowania nie jest ustalona, dlatego w logu są linie `[dummy] … health 48000 -> 50000, a new blow` (pierwsze 40): widać, ile zeszło i co przywróciło zdrowie.

### 0.11.1: kukły treningowe nie giną, więc da się je namierzyć
**Wystarczy zip.** Sprawdzone testami na komputerze i na skryptach New Balance, w grze jeszcze nie.
- **Kukły nie dało się namierzyć, bo była martwa.** Zabijało ją „Deptanie chrząszczy” z zUtilities: New Balance daje kukłom tę samą gildię co chrząszczom (`GIL_MEATBUG`), a bohater przy każdym ciosie podchodzi bliżej. Po drugim ciosie była „rozdeptana” (stąd też 1 punkt doświadczenia w logu), a martwych gra nie zaznacza.
- **Rozdeptać da się już tylko prawdziwego chrząszcza.** To samo groziło żółwiom, wężom, szczurom okrętowym i ognikom z New Balance, bo też mają tę gildię.
- **Kukły martwe w zapisie wstają same**, gdy bohater podejdzie na 25 metrów. W logu jest wtedy `[dummy] … was dead, it stands again`. Kukły, której ciało już zniknęło ze świata, to nie przywróci.

### 0.11.0: zapas mostków, żeby kolejne poprawki szły samym zipem
**Potrzebny nowy APK i zip.** W grze jeszcze nie sprawdzone.
- **40 nowych mostków w silniku.** Mod może teraz bez zmiany APK wpływać na:
  - czary: tor lotu (także w trakcie), cel, efekt, dźwięk, przemiana;
  - bohatera: ruch, obrót, skok, focus, użycie obiektów i przedmiotów, zjeżdżanie ze zbocza;
  - walkę i postacie: dobijanie, kroki w bok, rozglądanie się, reakcje, plan dnia, regeneracja;
  - ekwipunek i handel: otwieranie, klawisze, zamykanie, znikanie przedmiotów, ceny;
  - resztę: mapy i listy, klawisz wstecz, konsola, kamera, dźwięki, punkty świata.
- **Same mostki niczego nie zmieniają.** Dopóki żaden mod się nie podepnie, gra działa jak dotąd, także Kroniki i podstawka. Na razie nie podpina się pod nie nic, także nasz mod.
- **40 dźwięków New Balance było niemych**, bo ich pliki mają uszkodzoną końcówkę, przerwę w środku albo nietypowy format. To m.in. 12 dźwięków czarów (`MFX_…`), machnięcia i trafienia broni (`WOOSH_…`, `BLUNT_FLESH_…`, `METAL_HEAVY_H_…`), deszcz oraz otwieranie i zamykanie ekwipunku. Gra umie je teraz wczytać. Sprawdzone na prawdziwych plikach moda na komputerze. Trzy inne dźwięki były odtwarzane jako szum, teraz też są czytane poprawnie.
- Gdy jakiegoś pliku dalej nie da się wczytać, log poda jego format.
- Log podaje, ile mostków ma gra (`the game has … places for mods`), więc widać, czy APK jest nowy.
- Lista mostków: [docs/MODS.md](docs/MODS.md), tabela „Spare places”.
- Przejrzany prawdziwy `UNION_ABI.DLL`: co robią haki, których jeszcze nie obsługujemy, i do którego mostka pasują: [docs/union/HAKI_NB.md](docs/union/HAKI_NB.md).

### 0.10.4: czary lecą w cel, gdy wolne celowanie magią jest wyłączone
**Wystarczy zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Czar leciał w ziemię mimo zaznaczonego wroga.** New Balance ma osobne ustawienie wolnego celowania dla łuku (`[AST] AutoAIM`) i dla magii (`[AST] bToggleNontargetMagic`), a nasz mod czytał tylko to od łuku i stosował je też do czarów. Teraz każde działa osobno: przy wyłączonym dla magii czar leci w zaznaczonego.
- Uwaga: przy automatycznym celowaniu łukiem i włączonym wolnym celowaniu magią (tak jest domyślnie) czary lecą teraz tam, gdzie patrzy kamera.

### 0.10.3: runa i zwój Błysku mają dźwięk
**Wystarczy zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Błysk był niemy.** Ten czar robi nasz mod, a nie gra, i używał efektu `SPELLFX_TELEPORT_CASTNOSOUND`, w którym dźwięku nie ma. Teraz przy skoku słychać teleport: dźwięk ze skryptów moda, a gdy go tam nie ma, ten z Gothica II (`lib/spellsounds.js`).
- Log podaje raz dla każdego czaru bohatera, jaki ma dźwięk: linie `[spell] SPELLFX_… of the hero`. Pokażą, czy jakiś inny czar też milczy.

### 0.10.2: Union wraca do Kronik, bez moich haków do nich
**Wystarczy zip, z APK 0.10.1.** Sprawdzone testami na komputerze, w Kronikach jeszcze nie.
- **W Kronikach znów działają:** wtyczki DLL (np. QuickLoot), koło szybkiego wyboru i ustawienia Uniona. W 0.10.0 wyłączyłem tam przez pomyłkę cały mod, a miały zniknąć tylko haki do Kronik.
- **W Kronikach nie działają moje poprawki rozgrywki:** zasięg i trafienia, ruchy zwierząt w walce, wzrok, punkty postaci, drzwi, ławki i łóżka, ruchome obiekty. Tym zajmuje się silnik z poprawkami Quple.
- „Dalekie postacie rzadziej” działa tam znów (gra jest płynniejsza). Gdyby odległa postać dziwnie się zachowywała, wyłącz to w ustawieniach.
- **New Balance i Gothic bez zmian.**

### 0.10.1: Union z New Balance to osobny mod
**Potrzebny nowy APK i zip.** W grze jeszcze nie sprawdzone.
- **Moda „Union + New Balance” nie ma już w APK.** Dodaje się go jako zip w launcherze (menu „☰” → *Zainstalowane mody*) i włącza przełącznikiem. To on uruchamia wtyczki New Balance.
- Świeżo dodany mod jest od razu włączony i launcher tak go teraz pokazuje. Wcześniej pokazywał „wyłączony”, choć gra go uruchamiała.
- **Instalator New Balance jest w menu „☰”:** *Mody: New Balance (instalator)*, obok Spine i Sefaris. Z menu kafelka Gothic II zniknął.
- W APK zostały tylko mostki w silniku. Bez włączonego moda nic nie robią.
- Kroniki obsługuje silnik z poprawkami Quple, mod się tam nie włącza.
- Stary zip Uniona trzeba zastąpić nowym: dodanie nowego w launcherze samo go podmienia.

### 0.10.0: Kroniki robi silnik, New Balance robi Union
**Potrzebny nowy APK.** W grze jeszcze nie sprawdzone.
- **Scalona gałąź `upstream-touch-ui` od Quple:** jego poprawki do Kronik Myrtany, muzyka, skoki, dziennik, strzały i launcher.
- **Union nie włącza się w Kronikach.** Ich skrypty obsługuje sam silnik, a dwie poprawki tego samego naraz by sobie przeszkadzały. Nie ma tam więc też koła szybkiego wyboru, stron ustawień ani innych dodatków z Uniona.
- **Z Uniona wyszły moje poprawki do Kronik** (`archolos`, `companions`, `equipweapon`, `recordings`, `scripthooks`, `scriptjournal`, `scriptworld`, `unread`, `guildvalues`, `attackstart`). Ostatnia wersja z nimi to 0.9.173.
- **New Balance bez zmian:** to dalej mod do Gothica II, który działa z Unionem.
- Zostały reguły z oryginału, z których korzystają też inne gry: zasięg ciosu, wzrok zwierząt, punkty postaci, drzwi, dalekie postacie.
- **Kroniki 2.0: starych zapisów nie będzie na liście.** Silnik szuka ich teraz pod nazwą `thechroniclesofmyrtanamotd_save_slot_N.sav`, a wcześniej była `thechroniclesofmyrtana_save_slot_N.sav`. Pliki zostają na telefonie i można je przemianować (najpierw kopia). Zapisy New Balance, Gothica i Kronik 1.x mają nazwy bez zmian.
- Zapisy z 0.9.173 mają ten sam numer wersji zapisu. Wczytywanie starych zapisów po scaleniu nie było jeszcze sprawdzone.

## 30.12.2026
### 0.9.173: zwierzę, które odskakuje, dostaje cios
**Wystarczy zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Ciosy sięgały ścierwojada, ale nie zadawały obrażeń.** Z logu 0.9.172: 25 z 66 trafień gra uznała za unik, bo ścierwojad odskakiwał do tyłu nawet 11 razy w 10 sekund.
- W oryginale odskok chroni tylko tego, kto trzyma broń jednoręczną albo dwuręczną. Zwierzę bez broni dostaje cios normalnie i teraz tak jest też tutaj (`lib/hitrules.js`).
- Dotyczy Gothica 2, Kronik i New Balance. W Gothicu 1 oryginał nie ma tego warunku, więc tam bez zmian.
- Ta sama zasada działa dla bohatera: odskok z gołymi pięściami nie chroni.
- W logu jest linia `[hit] … is hit while jumping back`.

### 0.9.172: ciosy z bliska trafiają w zwierzęta
**Wystarczy zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Kroniki: miecz nie trafiał w ścierwojada, który stał tuż przed bohaterem.** OpenGothic mierzy odległość do punktu z pliku modelu, a u ścierwojada ten punkt leży około metra za jego ciałem. W logu było 274 cm przy zasięgu 240, choć do ciała było około 140 cm.
- Teraz zasięg jest liczony jak w oryginale: od środka atakującego do ciała celu, z zasięgiem jego broni albo pięści (`lib/fightreach.js`). Dotyczy to też ciosów wrogów. W przeciwnika na innej wysokości, na przykład na skale, cios nie trafia.
- W walce z ludźmi zasięg jest trochę krótszy niż w OpenGothic, tak jak w oryginale i w New Balance.
- **New Balance bez zmian:** gdy działa wtyczka DLL, zasięg liczy ona, a nowa reguła nie odpowiada.
- W logu są linie `[range]`: kto, czym i z jakiej odległości sięga.

### 0.9.171: Kurt naprawdę staje przy łóżku Jorna
**Wystarczy zip.** Działa na telefonie: Kurt staje w domu i zaczyna rozmowę.
- **Kurt cały czas spadał.** Log z 0.9.170 pokazał, że był ponad 1000 km pod mapą. Na czas zadania skrypt odsyła go poza świat (punkt `TOT2`), a tam nie ma ziemi. Potem gra stawiała go w domu, ale z prędkością z tego spadania, więc od razu przelatywał przez podłogę.
- Teraz mod szuka takich postaci w całym świecie, zatrzymuje je i stawia na podłodze przy ich punkcie (`lib/waypoints.js`). Zajmuje to kilka sekund. Stary zapis też się naprawi, także ten zrobiony już po nocy u Kurta.
- W logu powinna być linia `[routine] Kurt (46) was falling, … he stands there now`.
- Linie o obracaniu postaci są teraz tylko dla tych, które stoją blisko bohatera.

### 0.9.170: Kurt przychodzi po przebudzeniu, Jorn na moście staje tak jak w oryginale
**Potrzebny nowy APK** dla ustawienia Jorna (mały mostek w C++). Kurt działa też z samym zipem. Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Po nocy u Kurta nic się nie działo.** Kurt ma wtedy stać przy łóżku Jorna i sam zacząć rozmowę. Daleką postać gra stawia od razu na ziemi pod jej punktem. Jeśli punkt jest trochę pod podłogą domu, postać trafia głęboko pod dom.
- Teraz, gdy bohater jest blisko, taka postać po około 4 sekundach trafia na podłogę przy swoim punkcie (`lib/waypoints.js`). Dotyczy każdej gry z włączonym Unionem. Stary zapis też się naprawi, zaczynać od nowa nie trzeba.
- **Jorn stał na moście tyłem do Marvina** podczas rozmowy przy winie. Skrypt każe mu stanąć tak, jak wskazuje punkt trasy. OpenGothic brał ostatni punkt, do którego Jorn szedł, a oryginał bierze najbliższy. Teraz jest jak w oryginale.
- Mostek: miejsce `oCNpc::EV_AlignToFP`. Bez Uniona gra działa jak wcześniej.
- Log ma linie `[routine]`: kto został przestawiony albo obrócony i kto ma coś do powiedzenia, ale stoi daleko od swojego miejsca.

### 0.9.169: poprawka bandyty na moście działa też bez wtyczki DLL
**Wystarczy zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- **0.9.168 nic nie zmieniła w Kronikach.** Nowa reguła była uruchamiana razem z wtyczkami DLL, a w Kronikach żadna wtyczka DLL nie działa. Teraz uruchamia się w każdej grze zaraz po wczytaniu świata.
- Nowy test uruchamia cały moduł tak jak w Kronikach i sprawdza, czy reguła jest wywoływana. Na wersji 0.9.168 ten test nie przechodzi.
- W logu powinna być linia `4 guilds have no values in these scripts`.

### 0.9.168: bandyta na moście i inne postacie z zadań Kronik znowu chodzą
**Wystarczy zip.** Sprawdzone testami na komputerze, także na prawdziwych skryptach Kronik, w grze jeszcze nie.
- **Bandyta ścigany z Jornem stał na moście i próbował iść**, bo należy do gildii 63 („przyjazny człowiek”), dla której skrypty Kronik nie podają żadnych wartości. OpenGothic brał za nie zera. Taka postać nie umiała się obrócić, a każda deska, która nie jest idealnie płaska, była dla niej stromym stokiem.
- Oryginał ma na taki przypadek własne wartości w kodzie. Teraz są te same (`lib/guildvalues.js`). W Kronikach dotyczy to 63 postaci z zadań i scenek, także łowcy nagród i bandytów z tego pościgu.
- Gildie, które mają swoje wartości, zostają bez zmian. Zaczynać od nowa nie trzeba. Log pisze raz: `guilds have no values in these scripts`.

### 0.9.167: ognisko goblinów w Kronikach znowu ma drewno i płomienie
**Potrzebny nowy APK** (mały mostek w C++). Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Po ognisku zostawało samo światło** (wzgórze z Jornem i goblinami). Skrypty wysuwają to ognisko spod ziemi razem ze skrzynią. Zapis gry pamiętał miejsce skrzyni i światła, ale nie zwykłych części, czyli drewna i płomieni. Po wczytaniu były z powrotem pod ziemią.
- Teraz po wczytaniu części trafiają tam, gdzie stoi ruchomy obiekt, do którego należą (`lib/moverparts.js`). Dotyczy każdego takiego obiektu w każdej grze z włączonym Unionem. Stare zapisy też się naprawią, zaczynać od nowa nie trzeba.
- Mostek: miejsce `zCMover::Unarchive`. Bez Uniona gra działa jak wcześniej.

### 0.9.166: koniec skakania kamery w miastach Kronik
**Wystarczy zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Kamera skakała**, bo kilka razy na sekundę jedna klatka trwała dwa razy dłużej (około 50 ms zamiast 22 ms). Tyle czasu zabierała postać, która chce usiąść, położyć się albo pracować, a w jej miejscu coś stoi. Gra szukała wtedy wolnego miejsca dookoła, prawie tysiąc prób po kilka promieni, i powtarzała to w każdej klatce.
- Teraz taka postać próbuje ponownie po 1, 2, 4 i 8 sekundach (`lib/mobtries.js`). Log pisze raz, kto i gdzie nie ma miejsca: linia `[mob] … has no room at …`. Dotyczy każdej gry z włączonym Unionem.
- Log ma nowe linie (`lib/slowlog.js`): `[slow]` mówi, które miejsce w grze zajęło ponad 8 ms, a `[memory]` mówi, kiedy silnik JavaScript sprzątał pamięć.

### 0.9.165: zwierzęta atakują częściej, Kroniki i New Balance ładują się szybciej
**Wystarczy zip.** Sprawdzone testami i pomiarami na komputerze, w grze jeszcze nie.
- **Kretoszczur atakował za rzadko.** Skrypty każą zwierzęciu między ciosami poczekać albo się obrócić. W oryginale stoi wtedy w miejscu, a odskakuje tylko wtedy, gdy prawie wchodzi w bohatera. OpenGothic zamieniał każde czekanie i każdy obrót blisko wroga w odskok, a po każdym trafieniu kazał zwierzęciu najpierw iść w bok.
- Teraz jest jak w oryginale (`lib/fightmoves.js`). Dotyczy wszystkich postaci w Gothic 2, także ludzi i New Balance, więc walki mogą być trudniejsze.
- Log ma linie `[moves]`: co wróg bohatera robił przez ostatnie 10 sekund.
- **Kroniki długo wczytywały zapis**, bo każdy z naszych skryptów przeglądał od nowa cały kod gry (11 MB). Teraz robimy to raz (`lib/compiler.js`). Na komputerze ta część trwa 0,7 s zamiast 8 s, a wynik jest bajt w bajt ten sam.
- **New Balance długo startował**, bo biblioteka Uniona szukała po nazwie 241 funkcji silnika. Teraz mod zapamiętuje znalezione adresy (`lib/engineaddresses.js`). Pierwszy start po aktualizacji trwa jak dotąd, następne są krótsze: na komputerze 0,5 s zamiast 2,7 s.

### 0.9.164: niskie zwierzęta widzą bohatera, panel edytora przycisków da się przesunąć
**Potrzebny nowy APK.** Sprawdzona kompilacja i testy na komputerze, w grze jeszcze nie.
- **Kretoszczur atakował dopiero po ciosie, bo nie widział bohatera.** W Kronikach potwór wybiera tylko wroga, którego widzi, sam węch nie wystarcza. Oryginał liczy wzrok od czubka ciała, OpenGothic od kości głowy, a kretoszczur ma ją tuż przy ziemi, więc zasłaniała mu ją byle nierówność.
- Teraz niskie zwierzęta (do 150 cm) patrzą jak w oryginale (`lib/sight.js`). Przez ścianę i za siebie dalej nie widzą, zasięg jest ten sam. Kto podejdzie w Kronikach od tyłu, dalej nie będzie zauważony: tak chcą ich skrypty.
- Log ma linie `[sight]`: kto zauważył bohatera, a jeśli nie, to czy stał tyłem, czy coś zasłaniało.
- W C++ doszło tylko miejsce `oCNpc::CanSee`. Bez Uniona potwory widzą jak dotąd.
- **Edytor przycisków:** panel (DONE, układ, RESET, widoczność) ma na górze pasek „Przeciągnij tu, by przesunąć panel”. Panel nie zasłania już miejsca na przyciski (`common/ui/mobilecontrolsmodel.cpp`). Działa też bez Uniona.

### 0.9.163: QuickLoot zbiera wszystko dookoła, a nie jedną rzecz
**Wystarczy zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- Oryginalna wtyczka sprawdza klawisz w każdej klatce, bierze jedną rzecz i od razu szuka następnej, więc przytrzymane V zbiera wszystko przed bohaterem. U nas jedno naciśnięcie brało jedną rzecz.
- Teraz jedno stuknięcie **ZBIERZ** zbiera po kolei wszystko w zasięgu: rzeczy z ziemi i łupy z ciał. Na klawiaturze V można trzymać i iść.
- Nowe ustawienie **Zasięg zbierania**: przed bohaterem (jak na PC), 3 m dookoła (domyślnie), 5 m dookoła. Ściany zatrzymują zbieranie.
- Cudze rzeczy, rzeczy z cudzych pomieszczeń, skrzynie i nieprzytomni nie są zabierani przy okazji, tylko gdy bohater na nich patrzy. Kto zacznie od cudzej rzeczy, zbiera też pozostałe cudze.
- Te same rzeczy są na liście w jednej linii z sumą.

### 0.9.162: polski w ustawieniach i na ekranie zapisów Kronik
**Potrzebny nowy APK.** Sprawdzona kompilacja i testy na komputerze, w grze jeszcze nie.
- Napis nad „Ustawienia” i ekran zapisów były w Kronikach po angielsku. Gra szukała polskich słów tylko w tym menu, które akurat rysowała, a one są w menu głównym („Nowa gra”). Teraz sprawdza każde menu przy otwarciu (`common/ui/gamemenu.cpp`).
- Dotyczy też gry bez Uniona: polska wersja z takim samym menu dostanie polskie napisy. W innych językach nic się nie zmienia.

### 0.9.161: strony Uniona w ustawieniach Kronik są po polsku
**Wystarczy zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- Suwaki w zakładce Grafika, Ekwipunek i Pluginy były w Kronikach po angielsku. Gra rozpoznaje polski po słowach w otwartym menu, a w ustawieniach Kronik ich nie ma.
- Teraz Union sam poznaje język po nazwach zakładek („Dźwięk”, „Klawiatura”, „Mysz”), `lib/language.js`. Ustawiony inny język zostaje.
- Napis „CUSTOMIZE YOUR ADVENTURE” rysuje sama gra, więc zip go nie zmienia.

### 0.9.160: log mówi, co stoi przed bohaterem, gdy nie ma przycisku interakcji
**Wystarczy zip.** Zmienia tylko zapis w logu. Sprawdzone testami na komputerze.
- Log z wioski Silbach pokazał jedne drzwi (`SQ105_DOOR_01`): weszły w cel, a gra odmówiła, bo są zamknięte na klucz. To kaplica, klucz daje w zadaniu Lokvar, więc jest dobrze.
- Teraz, gdy bohater stoi około 3 sekund i nic nie jest w celu, log zapisuje, co ma przed sobą (ściana, obiekt, nic) i gdzie są najbliższe drzwi, których gra potrafi użyć (`lib/doors.js`).

### 0.9.159: drzwi wchodzą w cel tak jak w oryginale
**Wystarczy zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Przy drzwiach w Kronikach Myrtany nie było przycisku interakcji.** Oryginał sprawdza tylko, czy między bohaterem a środkiem drzwi nic nie stoi. OpenGothic chce jeszcze widzieć punkt przy klamce, w którym staje bohater. Gdy ten punkt leży w progu albo w ścianie, drzwi nigdy nie wchodzą w cel.
- Teraz dla drzwi obowiązuje reguła oryginału (`lib/doors.js`). Drzwi za ścianą, na innym piętrze i z boku bohatera dalej nie wchodzą w cel.
- Jeśli drzwi mimo to nie są w celu, log mówi dlaczego: jaki jest kąt, różnica wysokości i co stoi na drodze.

### 0.9.158: zapis w logu, co się dzieje przy drzwiach
**Wystarczy zip.** To narzędzie do znalezienia przyczyny, samych drzwi jeszcze nie naprawia. Sprawdzone testami na komputerze.
- Log z telefonu nie mówił nic o drzwiach, które się nie otwierają (Kroniki Myrtany). Gra odmawia czasem po cichu: drzwi nie wchodzą w cel, przy klamce brakuje miejsca albo postać nie ma do nich animacji.
- Teraz każdy taki krok to linia `[door]`: które to drzwi, jakiego klucza, wytrycha lub warunku chcą, czy bohater to ma i na czym stanęło (`lib/doors.js`).
- Muzyka Kronik z 0.9.157 gra (potwierdzone na telefonie).

### 0.9.157: muzyka Kronik Myrtany
**Potrzebny nowy APK i zip.** Sprawdzone na komputerze na prawdziwych skryptach 2.0.1 i zastępczych plikach muzyki, w grze jeszcze nie.
- **Muzyka w menu głównym:** gra wstęp `02A`, a po nim w kółko `02`, tak jak robi to `KmLib.dll`. Wcześniej gra szukała plików starszego wydania (`02.OGG`), a w 2.0.1 nazywają się one `.OGA`, więc nie grało żadne nagranie.
- **Muzyka w świecie Kronik** wraca z tego samego powodu: strefy (dzień, noc, walka) i utwory, które włączają skrypty.
- Utwór zapętla się od miejsca zapisanego w skryptach. Oryginał nakłada jeszcze koniec na początek, tutaj koniec gra do końca.
- Nazwy plików zna moduł (`lib/recordings.js`). C++: mostek `music.recorded()` i wczytywanie utworów, które mają nowe pola. New Balance, Gothic i starsze wydanie Kronik bez zmian.

### 0.9.156: zagadany przestaje mówić swoje, brakujące funkcje silnika
**Potrzebny nowy APK i zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Kazanie Vatrasa:** gdy bohater zagada do kogoś, kto akurat coś mówi, ta osoba milknie od razu i odwraca się do bohatera. Wcześniej kończyła najpierw całą kwestię. Dotyczy każdej postaci, tak jak w oryginale (`lib/engineways.js`). Kwestie w samej rozmowie zostają bez zmian.
- **Trafiony milknie** (`StopAllVoices`): cios albo zamrożenie ucina kwestię, gdy robi to wtyczka. Okrzyki bólu zostają.
- **Wtyczka kończy animację** (`StopAni`, `FadeOutAni`): na przykład ból po błyskawicy albo ruch przed unikiem bossa. Ciosów, które prowadzi gra, to nie skraca.
- **Bohater odchodzi od kapliczki lub postumentu** (`SetInteractMob`), gdy wtyczka skończy tam swoją pracę.
- `KillActiveSpells`, `oCMobInter::Reset` i `HitInterrupt` nie potrzebują niczego nowego, bo gra robi to sama. Znikają z logu jako braki.
- C++: tylko mostek `npc.stopSpeaking()`. Bez Uniona gra działa jak wcześniej.

### 0.9.155: punkty nauki za bossów w starych zapisach
**Wystarczy zip.** Sprawdzone testami i częściowo na prawdziwej bibliotece w emulatorze, w grze jeszcze nie.
- **Punkty nauki za bossa:** skrypty podają je wtyczce tylko raz, gdy tworzą postać. Zapisy sprzed 0.9.153 tych liczb nie mają, więc boss był wart 0 punktów. Teraz funkcja tworząca postać jest przeliczana bez ruszania gry (`lib/dryrun.js`), a żywe postacie dostają to, czego im brakuje, raz dla każdego świata (`lib/instancevars.js`). Tak samo wracają inne wartości, które skrypty podają tylko wtedy.
- Boss zabity przed tą wersją punktów już nie odda: trzeba wczytać zapis sprzed jego śmierci.
- Log pokazuje, kto co odzyskał, a po śmierci bossa także, ile punktów podają skrypty.

### 0.9.154: przeciwnik zmienia cel, zapis nagrody za bossa w logu
**Wystarczy zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Agro:** gdy skrypty dawały walczącemu nowego wroga, wyłączały mu „zmysły” i zaczynały stan walki od nowa. OpenGothic zostawał w starym stanie, więc zmysły były wyłączone do końca walki i postać nie czuła kolejnych ciosów (Ognisty golem trafiony przez Im'Arah nie reagował potem na bohatera). Teraz stan zaczyna się od początku, tak jak w oryginale (`lib/newtarget.js`). O tym, po ilu ciosach cel się zmienia, decydują skrypty gry.
- **Cel wybrany przez wtyczkę** (`oCNpc::SetEnemy`) dostaje też postać w grze. Wcześniej zmieniał się tylko w pamięci wtyczki.
- **Log po zabiciu bossa** (`lib/deathtalk.js`): linie `[death]` pokazują, o co skrypty pytały wtyczkę i co ona trzyma przy tej postaci, w tym punkty nauki. Sam brak punktów nauki za Im'Arah nie jest jeszcze naprawiony.

### 0.9.153: Im'Arah i inni bossowie, wejście do świata, wartości wtyczek w zapisie gry
**Wystarczy zip.** Sprawdzone testami i na prawdziwej bibliotece w emulatorze na komputerze, w grze jeszcze nie.
- **Specjalne ataki bossów:** wtyczka odlicza czas do nich stoperem Uniona, a ten był kasowany między turami postaci, więc odliczanie zaczynało się w kółko od nowa. Teraz stoper postaci żyje dalej (`lib/stopwatches.js`). Im'Arah robi wszystkie trzy: wachlarz ognistych pocisków, burzę z piorunami i pociski dookoła siebie.
- **Przeciwnicy bohatera mają turę co 50 ms** zamiast co 300 ms, a jedna długa tura nie zatrzymuje już pozostałych postaci na kilka sekund.
- **Wejście do nowego świata z przyzwańcem:** wtyczka pytała o imię stworzenia, które zostało w poprzednim świecie, dostawała błąd i przerywała przygotowanie całej lokacji (`OnLevelFullLoaded`, skrypty `RX_OnEnterLoc…`). Teraz robi je do końca.
- **To, co wtyczki trzymają przy postaciach, jest w zapisie gry** (`lib/remembered.js`): punkty nauki za bossa, zgoda na specjalne ataki, liczniki. Wcześniej znikało po wczytaniu gry i po powrocie do świata. Zapisy sprzed tej wersji już tych danych nie mają.
- Log pokazuje, ile doświadczenia i punktów nauki dostał bohater.
- Długie dźwięki (ponad 48 s), których długość gra podaje błędnie jako tysiące lat, liczą się jako 3 minuty.

### 0.9.152: smugi za bronią i strzałą, swobodne kroki w bok, jasność obrazu
**Potrzebny nowy APK i zip.** Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Smugi:** ostrze zostawia przy ciosie cienką, bladą smugę przy czubku, a strzała i bełt jasną kreskę, tak jak w oryginale (tam: `zShowWeaponTrails`, domyślnie włączone). Strzały z własnym efektem (ogniste, magiczne) zostają bez zmian. Wygląd jest ten sam, który był dobrany w starym porcie. Wyłącznik „Smugi broni i strzał” jest w zakładce Grafika (`lib/trails.js`).
- **Swobodne kroki w bok** (domyślnie wyłączone, zakładka Rozgrywka w ustawieniach moda): krok w bok nie okrąża zaznaczonego wroga. Cios i czar nadal obracają do niego. Blokada celu trzyma bohatera przodem tylko, gdy stoi (`lib/partialfocus.js`).
- **Jasność obrazu:** suwak w zakładce Grafika, od „jak w grze” do x4. Rozjaśnia razem świat i niebo (`lib/picture.js`).
- Układ i wygląd smug są w JavaScript. W C++ są mostki: `effects.texture`, `world.setBrightness`, reguła `partialFocus` oraz miejsca `oCAniCtrl_Human::ShowWeaponTrail` i `oCAIArrowBase::CreateTrail`. Bez modułu gra wygląda i działa jak wcześniej.

### 0.9.151: suwaki w zakładce Grafika, przewodnicy, bossowie, kolce, smoki i skrzynie
**Potrzebny nowy APK i zip.** Sam zip daje przewodników i bossów. Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Suwaki zasięgu rysowania są w zakładce Grafika**, pod ustawieniami gry („Rysowanie świata”, „Rysowanie postaci”). Osobnej strony już nie ma. Na starszym APK zostaje osobna strona.
- **Przewodnik czeka na bohatera.** Gdy bohater zostanie ponad 10 m z tyłu, przewodnik staje i patrzy na niego. Rusza dalej, gdy bohater podejdzie na 6 m albo go wyprzedzi (`lib/guides.js`).
- **Bossowie nie padają od ciosów, które odrzucają** (na przykład kamiennych golemów). Obrażenia liczą się jak wcześniej.
- **Kolce i spadające sufity zabijają każdego**, kto nie jest na nie odporny. Lawa i inne strefy zabierają bohaterowi co najmniej tyle, ile mówi skrypt moda, nawet w mocnym pancerzu.
- **Smoki:** celownik łapie cel, gdy sięga go cios bronią białą, także z większej odległości niż zwykły zasięg celownika (`lib/hitrules.js`).
- **Skrzynie:** działają `Mob_RemoveAllItems` (opróżnia skrzynię) i `Mob_ScrambleContainers` (nowe kombinacje zamków po wczytaniu gry).
- Reguły są w JavaScript i działają tylko z włączonymi wtyczkami. W C++ są mostki: miejsca `zCTouchDamage::FireDamageMessage` i `oCNpc::IsInFightRange`, `world.locks`, `empty` w `world.vob`, `in` w `menu.page`.

### 0.9.150: przycisk SnC i suwaki zasięgu rysowania
**Potrzebny nowy APK i zip.** Sam zip daje poprawkę SnC, jeśli w folderze System jest plik `Gothic_Keys.ini`. Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Okno SnC:** wtyczka czyta klawisze z własnego pliku `Gothic_Keys.ini`. Gdy był tam inny klawisz niż ten, który wciska przycisk, okno się nie otwierało. Na telefonie wtyczka dostaje teraz te same klawisze co przyciski na ekranie, plik na dysku się nie zmienia (`lib/keysfile.js`). Log wypisuje też klawisze, o które wtyczka pyta.
- **Nowa strona ustawień „Zasięg rysowania”:** suwak świata (od 20% do 100% zasięgu z ustawień gry) i suwak postaci (od 10 m do „tak daleko jak świat”). Działa od razu, w każdej grze, także w Kronikach (`lib/drawdistance.js`).
- Postacie dalej niż na suwaku nie są rysowane, ale dalej żyją i chodzą. Ktoś, kto walczy, jest widoczny zawsze.
- Bez ruszania suwaków gra rysuje jak wcześniej. W C++ są tylko mostki: `world.setDrawDistance` i plik z `union.file`, który wtyczka widzi też wtedy, gdy nie ma go na dysku.

### 0.9.149: ogłuszenie zamiast śmierci (New Balance)
**Wystarczy zip**, jeśli masz APK 0.9.148. Sprawdzone testami na komputerze, w grze jeszcze nie.
- **Bohater z gildii spoza oryginału (czarny mag, numer 19) ginął od razu, zamiast stracić przytomność.** Tak samo ginął każdy, kogo pokonał: strażnik, służka. Reguła liczyła tylko gildie ludzi z Gothica 2 (do 16), a New Balance ma ich więcej. Granica jest teraz brana ze skryptów moda.
- Nadal zabija ktoś, kto jest wrogiem, a także potwór. Tak jest w oryginale.
- Ta sama granica przy rozdeptywaniu chrząszczy.

### 0.9.148: łódź Fregyala, kryształy, Hoshkar i elementy świata (New Balance)
**Potrzebny nowy APK i zip.** Reguły sprawdzone testami na komputerze, w grze jeszcze nic.
- **Łódź Fregyala:** jest opcja „Pora odpływać”, bohater i Fregyal płyną z łodzią, a u celu wczytuje się Zachodnie Wybrzeże. Tak samo jadą windy i platformy. Towarzysze wsiadają razem z bohaterem.
- **Przycisk POMIŃ:** jest na ekranie tylko w czasie sceny, którą mod pozwala pominąć (rejs, koncert), w miejscu przycisku biegu. Da się go wyłączyć na stronie wtyczki `UNION_ABI.DLL`.
- **Elementy świata:** skrypt może dołożyć część świata z osobnego pliku albo ją zabrać, zapis gry to pamięta. Miejsce do kopania skarbu z notatki martwego pirata pojawi się też na starym zapisie.
- **Kryształy w mieście orków:** nie aktywują się same, gdy bohater podejdzie. Trzeba je włożyć w piedestał.
- **Hoshkar:** po teleporcie jest druga rozmowa i Hoshkar nie idzie w stronę urwiska.
- **Miejsca do kopania** leżą pod ziemią i nie dało się ich wybrać. Teraz się da.
- **Exodus:** skrypty dostają wiadomość o zmianie świata jeszcze w starym świecie, a bohater staje przy piratach.
- Reguły są w JavaScript, w C++ są tylko mostki. Bez modułu gra działa jak wcześniej, poza jednym: łatka ZenKit czyta teraz także punkt drogi zapisany jako obiekt.

### 0.9.147: stare zapisy po aktualizacji modyfikacji
**Potrzebny nowy APK i zip.** Sprawdzone na komputerze na skryptach Kronik Myrtany z udawaną aktualizacją, na prawdziwym zapisie z telefonu jeszcze nie.
- **„Cannot init …: not an instance” przy wczytywaniu:** zapis trzyma numery przedmiotów, postaci, funkcji i dialogów, a nowa wersja modyfikacji (np. New Balance) te numery przesuwa. Moduł przelicza je teraz na nowe (`lib/savesymbols.js`), także dla światów, które bohater już odwiedził.
- Rzecz lub postać ze zmienioną nazwą w skryptach jest szukana po wyglądzie. Przedmiot, którego nowa wersja już nie ma, znika z zapisu, a gra wczytuje się dalej. Log pokazuje linie `[save]`.
- Nowe zapisy mają w sobie nazwy ze skryptów (kilkaset KB więcej), więc przy następnej aktualizacji niczego nie trzeba zgadywać.
- Reguły są w JavaScript. W C++ jest odczyt spisu z zapisu i podstawienie nowego numeru. Bez modułu gra zapisuje i wczytuje jak wcześniej.

### 0.9.146: kowale z Khorinis (New Balance)
**Potrzebny nowy APK i zip.** Okna sprzedaży sprawdzone z prawdziwą wtyczką w emulatorze na komputerze, na telefonie jeszcze nic.
- **Harad, „sprzedaj broń za 20%”:** otwiera się okno wtyczki z bronią bohatera. Wcześniej wtyczka czytała pusty wskaźnik i okna nie było. Tak samo **Bosper i sprzedaż łuków**. Do tego wystarczy zip.
- **Postać, która pracuje bez końca (Brian i ostrzenie mieczy):** skrypt może poprosić o stan obiektu, którego ten nie ma. Oryginał bierze wtedy ostatni stan, u nas postać czekała wiecznie i blokowała dialog. Reguła jest w JavaScript (`lib/mobstates.js`), w C++ jest tylko nowe miejsce. Log zapisze linię `[mob]`, gdy reguła zadziała.

### 0.9.145: cofnięta muzyka menu
**Potrzebny nowy APK i zip.** Sprawdzone testami na komputerze, na telefonie jeszcze nie.
- Usunięte wszystko, co wersje 0.9.137 i 0.9.139–0.9.144 dodały do muzyki w menu: `GAMESTART.WAV`, odczyt plików WAV i OGG w modzie, przełącznik „Wstęp w menu głównym” i własny `SYS_MENU.MP3`.
- Muzyka w C++ jest znów taka jak w 0.9.136. Kroniki Myrtany mają swoją muzykę bez żadnej zmiany.
- Zostaje muzyka stref New Balance z plików MP3 (0.9.123) i ukryte strony klawiszy (0.9.138).

### 0.9.144: menu główne ze zwykłym motywem gry
**Wystarczy zip.** Sprawdzone testami na komputerze, na telefonie jeszcze nie.
- Wstęp `GAMESTART.WAV` jest domyślnie wyłączony, bo obecny New Balance go nie gra (sprawdzone w Winlatorze). Kto go chce, włączy „Wstęp w menu głównym” w Ustawienia → Pluginy → BASSMUSICCONTROLLER.
- Własny plik `SYS_MENU.MP3` w `_work/Data/Music` działa jak wcześniej.

### 0.9.143: własna muzyka w menu głównym
**Wystarczy zip** (na APK z 0.9.141). Sprawdzone testami na komputerze, na telefonie jeszcze nie.
- Plik `SYS_MENU.MP3` w folderze gry `_work/Data/Music` jest muzyką menu głównego: gra w kółko, także po powrocie z gry, zamiast wstępu i motywu Gothica. Bez tego pliku nic się nie zmienia.
- Log mówi, czy motywy `SYS_MENU.SGT` i `EGE_DAY_STD.SGT` są w plikach gry.

### 0.9.142: wstęp w menu głównym gra raz
**Wystarczy zip** (na APK z 0.9.141). Sprawdzone testami na komputerze, na telefonie jeszcze nie.
- `GAMESTART.WAV` to wstęp po starcie gry, a nie muzyka menu. Gra teraz raz, a gdy się skończy, wchodzi zwykły motyw menu. Wcześniej grał w kółko i wyciszał ten motyw.
- Przełącznik nazywa się teraz „Wstęp w menu głównym” (Ustawienia → Pluginy → BASSMUSICCONTROLLER).
- Log podaje, po ilu sekundach wstęp się skończył.

### 0.9.141: muzyka menu z New Balance bez szumu
**Potrzebny nowy APK i zip.** Sprawdzone testami na komputerze, na telefonie jeszcze nie.
- Przyczyna szumu: `GAMESTART.WAV` z New Balance to w środku plik OGG, a gra czytała go jako MP3. Teraz rodzaj pliku poznaje po zawartości, a nie po nazwie, i odtwarza też OGG.
- „Muzyka menu z moda” jest znów domyślnie włączona. Wyłączysz ją w Ustawienia → Pluginy → BASSMUSICCONTROLLER.

### 0.9.140: szum z pliku GAMESTART.WAV
**Sam zip usuwa szum na starym APK. Muzyka menu z moda wymaga nowego APK.** Sprawdzone testami na komputerze, na telefonie jeszcze nie.
- Według logu z telefonu przy szumie grał `GAMESTART.WAV`. Na starszym APK mod już go nie włącza, nawet z włączonym przełącznikiem.
- Nowy APK sprawdza próbkę pliku, zanim go zagra. Jeśli brzmi jak szum, zostaje motyw Gothica.
- Log podaje rodzaj pliku i jego pierwsze bajty, żeby dało się naprawić odczyt.

### 0.9.139: szum w głośniku
**Wystarczy zip, żeby wyłączyć muzykę menu New Balance. Poprawka odczytu WAV wymaga nowego APK.** Sprawdzone testami na komputerze, na telefonie jeszcze nie.
- Muzyka menu z New Balance jest teraz domyślnie wyłączona i gra zwykły motyw Gothica. Włączysz ją w Ustawienia → Pluginy → BASSMUSICCONTROLLER: „Muzyka menu z moda”.
- Naprawiony odczyt jednego rodzaju plików WAV (24 bity w polach 32-bitowych), który dawał szum. Nie wiadomo jeszcze, czy to on był przyczyną.
- Log podaje rodzaj pliku WAV, jego długość i to, czy brzmi jak muzyka, czy jak szum.

## 29.12.2026

### 0.9.138: bez stron klawiszy na telefonie
**Potrzebny nowy APK i zip.** Sprawdzone testami na komputerze, na telefonie jeszcze nie.
- W ustawieniach na telefonie nie ma stron „Sterowanie podstawowe” i „Sterowanie dodatkowe”: ustawiają klawisze klawiatury.
- Decyduje o tym JavaScript. C++ tylko pyta moda, które zakładki schować. Bez wtyczek Uniona i na komputerze strony zostają.

### 0.9.137: muzyka menu głównego z New Balance
**Potrzebny nowy APK i zip.** Sprawdzone testami na komputerze, na telefonie jeszcze nie.
- W menu głównym gra utwór, który wybrało New Balance (`GAMESTART.WAV`), z jego głośnością: po starcie gry i po powrocie do menu głównego.
- Gdy gra nie ma tego pliku albo nie umie go odczytać, zostaje zwykły motyw Gothica, a log podaje powód. Tak samo jest ze starym APK.
- C++ tylko czyta pliki WAV. Co i jak głośno gra, wybiera JavaScript. Bez Uniona menu gra jak wcześniej.

### 0.9.136: okno SnC w trybie absolutnym
**Wystarczy zip.** Sprawdzone testami i z prawdziwą wtyczką New Balance w emulatorze na komputerze, na telefonie jeszcze nie.
- Klawisz przycisku SnC widzi teraz tylko pętla wtyczki. Wcześniej mógł go zabrać skrypt albo hak silnika, który zapytał o niego pierwszy, i nic się nie działo.
- „Absolutne SnC” ma we wtyczce osobne okno, bez myszki. Mod je rozpoznaje, a „wstecz” je zamyka.
- Jeśli okno się nie otworzy, log podaje przyczynę: kto pytał o klawisz, czy gra stoi, w jakim stanie jest bohater.
- Log mówi też, czy gra ma plik muzyki menu, którego chce New Balance (`GAMESTART.WAV`). Samej muzyki ta wersja nie zmienia.

### 0.9.135: przycisk SnC otwiera okno

**Wystarczy zip.** Sprawdzone testami i z prawdziwym `UNION_ABI.DLL`, na telefonie jeszcze nie.

- **Przycisk SnC pokazywał „Nie znam się na otwieraniu zamków!” zamiast okna.** Klawisz przycisku trafiał też do skryptu, który otwiera zamki, a ten go zużywał. Teraz dostaje go tylko okno SnC.
- Log mówi, czy okno się otworzyło, a jeśli nie, które klawisze w `Gothic.ini` mają ten sam skrót.

### 0.9.134: wybory z menu nowej gry i menu pomocy

**Wystarczy zip.** Sprawdzone testami i z prawdziwym `UNION_ABI.DLL`, na telefonie jeszcze nie.

- **Nowa gra pamięta to, co wybrano w menu.** Tryb SnC, szybkość awansowania, siła i zdrowie potworów, mikstury i inne wracały do domyślnych po „Rozpocznij nową grę”. Na PC wtyczka ustawia domyślne przed menu, u nas robiła to dopiero po nim. Działało tylko przy drugiej nowej grze po włączeniu aplikacji.
- **Menu pomocy na telefonie.** Dotknij napisu „Menu pomocy: H” albo wejdź w ustawienia moda → Interfejs → „Menu pomocy”. Napis jest w grze tylko raz, więc druga droga jest na stałe. Temat wybiera się palcem, strony zmienia się przesunięciem w bok albo dotknięciem prawej lub lewej połowy, zamyka „wstecz”. Pomoc działa od pierwszej rozmowy z Xardasem, tak jak na PC.
- Ustawienie wybrane raz w zakładce Union da się potem zmienić także w menu gry.

### 0.9.133: SnC uczy broni, +10 i +50 palcem

**Wystarczy zip.** Sprawdzone testami i z prawdziwym `UNION_ABI.DLL` w trzech odmianach SnC, na telefonie jeszcze nie.

- **Umiejętności broni zdobyte w SnC trafiają do gry.** Broń jednoręczna, dwuręczna, łuk i kusza rosły tylko w pamięci wtyczki. Gra ich nie znała, więc ekran statystyk ich nie pokazywał, a po wczytaniu zapisu znikały. Punkty i kamienie były już wydane.
- **Okno SnC: przytrzymaj palec na plusie.** Pół sekundy to +10, półtorej sekundy to +50. Napis pokaże, ile już jest, a zakup jest po puszczeniu palca. Krótkie dotknięcie to dalej +1.
- Umiejętności, które przepadły wcześniej, nie wrócą same. Reset w oknie SnC liczy je jak kupione i mógłby zabrać tyle samo z obecnych, więc lepiej go nie robić na starym zapisie.

### 0.9.132: wytrzymałość łuku i kuszy, siła naciągu, waga broni

**Wystarczy zip.** Sprawdzone testami i z prawdziwym `UNION_ABI.DLL`, na telefonie jeszcze nie.

- **Strzał kosztuje wytrzymałość.** Do tej pory łuk i kusza były za darmo w obu trybach. Dynamiczna: około 18–20 punktów na strzał plus waga. Statyczna: 2 za łuk (8 z celnym strzałem), 7 za kuszę, plus waga broni.
- **Naciąg cięciwy działa.** Im dłużej bohater celuje, tym mocniejszy strzał: pełny naciąg (około 3 s, szybciej z umiejętnością) to 2 razy więcej obrażeń z łuku i 1,5 raza z kuszy. Wcześniej każdy strzał liczył się jak bez naciągu.
- **Celownik zmienia kolor** razem z naciągiem, tak jak ustawia go wtyczka.
- **Regeneracja mniej zwalnia na wolnym telefonie:** wtyczka liczy co 50 ms, a przy obciążeniu dostawała klatkę rzadziej. Poniżej 20 klatek na sekundę dalej będzie trochę wolniejsza.
- Tryb statyczny: wtyczka pobiera wytrzymałość za strzały, a za zwykłe ciosy, paradę, sprint i skok nie. Tak jest w jej kodzie.
- **Wtyczki znają prawdziwy stan ciała** (`oCNpc::GetBodyState`): pływanie, nurkowanie, skok, sprint, celowanie. Wcześniej słyszały zawsze „stoi”, więc wytrzymałość wracała też pod wodą.
- **Waga broni na plecach i przy pasie się liczy.** Wtyczka pytała o założoną broń i dostawała „nic nie ma”, więc sprint, pływanie i skradanie kosztowały tyle, co bez niej. Teraz bohater z ciężką bronią męczy się szybciej, jak na PC.
- Sprawdzone, bez zmian: koszt ciosów, parady, sprintu, skoku, pływania i skradania, waga pancerza i tarczy, choroby, głód, krwawienie.

### 0.9.131: mapy w całości i we właściwych proporcjach

**Potrzebny nowy APK** (i zip). Działa na telefonie.

- **Mapa mieści się na ekranie.** Duży obrazek mapy z New Balance był zwężany tylko na szerokość, więc góra i dół wychodziły poza ekran, a drzewa i jeziora były wysokie i chude.
- **Właściwe proporcje terenu:** liczone z rogów świata, które podaje skrypt mapy (`Doc_SetLevelCoords`), a gdy ich nie ma, 4:3 jak na ekranie oryginału. Strzałka bohatera ma wielkość z oryginału i liczy się z tego samego miejsca.
- C++: jeden mały most, zdarzenie `document:open`. Miejsce mapy liczy JS (`lib/maps.js`). Bez moda mapa jest rysowana jak wcześniej; listy i książki bez zmian.

### 0.9.130: pasek doświadczenia w „Ustawieniu pasków”

**Wystarczy zip.** Działa na telefonie.

- **Pasek doświadczenia (Union_XP_Bar) przesuwa się palcem** w tym samym oknie co życie, mana i wytrzymałość. Ma też swój rozmiar.
- **Trzy podpisy, każdy osobno:** punkty doświadczenia, LVL i LP. Każdy ma własne miejsce i wielkość liter. Dopóki ich nie ruszysz, punkty są nad paskiem, a LVL i LP idą razem z paskiem, jeśli na nim leżą.
- **Liczby w opcjach wtyczki dalej działają:** liczy się to, co zmienisz jako ostatnie. DOMYŚLNE w oknie wraca do miejsca z opcji.
- Bez przesuwania pasek wygląda dokładnie tak jak wcześniej.

### 0.9.129: dokumenty i mapy, pasek wczytywania, napisy „+2 Siła”

**Dokumenty i napisy: wystarczy zip. Pasek wczytywania: potrzebny nowy APK.** Sprawdzone testami i z prawdziwym `UNION_ABI.DLL`. Na telefonie działają mapy, listy i pasek wczytywania; mikstury i „+2 Siła” jeszcze niesprawdzone.

- **Mapy, listy i książki znów się otwierają** z ekwipunku w New Balance. Hak wtyczki (`oCItem::GetStateEffectFunc`) czyta numer funkcji z samego przedmiotu, a my go tam nie wpisywaliśmy, więc gra słyszała „ten przedmiot nic nie robi”. To samo dotyczyło mikstur i jedzenia: ich funkcja też się nie wykonywała.
- **Pasek wczytywania i zapisu** mieści się w swojej ramce. Gra liczyła brzeg ramki w pikselach własnego obrazka, a New Balance ma większy. Liczby są teraz takie jak w oryginale (1200/8192 ramki) i podaje je JS.
- **Napis „+2 Siła”, „+2 Mana”** po użyciu rzeczy, która podnosi atrybut na stałe: siła, zręczność, maksymalne zdrowie i mana, wytrzymałość, inteligencja. Gdy skrypty gry same o tym piszą, drugiego napisu nie ma (do tego potrzebny nowy APK; na starym mogą być dwa).
- C++: dwa małe mosty. `game:loading` ma pola `barLeft` i `barTop`, a `scripts.watch` widzi też `Print` i `PrintScreen`. Bez moda gra działa jak wcześniej.

### 0.9.128: ustawienie pasków z osobnymi przyciskami

**Wystarczy zip.** Sprawdzone testami, na telefonie jeszcze nie.

- **Cztery osobne przyciski, jak na PC:** POŁOŻENIE PASKA, POŁOŻENIE PODPISU, ROZMIAR PASKA, ROZMIAR PODPISU. Działa tylko ten, który jest wybrany (złoty), reszty nie da się ruszyć przez pomyłkę. Bez wyboru nic się nie zmienia.
- **Rozmiar tylko przyciskami − i +**, palec go już nie zmienia, a złoty róg zniknął. Pasek ma osobno szerokość i wysokość. Zmieniają się wszystkie paski naraz albo tylko ten, który stukniesz. Przytrzymany przycisk zmienia rozmiar dalej.
- Rozmiar paska nie zmienia już podpisu.
- **COFNIJ** cofa ostatnie zmiany, po kolei. **DOMYŚLNE** dotyczy tylko wybranej rzeczy, na przykład samego rozmiaru pasków; bez wyboru jest to WSZYSTKO DOMYŚLNE.
- **Nazwy na paskach:** „Zdrowie:” i „Mana:” są teraz także wtedy, gdy liczby pokazuje wtyczka zUtilities / ItemsAndStatusbar. Brakowało ich na zrzucie ekranu z 0.9.127.

### 0.9.127: ustawienie pasków i podpisy jak na PC

**Zip wystarczy, nowy APK jest wygodniejszy.** Sprawdzone testami, na telefonie jeszcze nie.

- **Ustawienie pasków:** nowa pierwsza pozycja w **Ustawienia gry → Interfejs** (New Balance). Interfejs znika i palcem przesuwa się paski życia, many i wytrzymałości oraz osobno ich podpisy. Złoty róg albo przyciski − i + zmieniają rozmiar wybranego paska lub podpisu. DOMYŚLNE przywraca wszystko, GOTOWE zamyka. Układ zostaje zapamiętany.
- Pasek przesuwany blisko innego wyrównuje się do niego. Pod wodą miejsce many zajmuje pasek powietrza.
- Na klawiaturze okno otwiera L-Shift + V, tak jak we wtyczce na PC.
- **Podpisy jak na PC:** „Zdrowie: 500/500” stoi nad paskiem, a nie w nim, tak samo mana i wytrzymałość. Ukrywają je te same pozycje w „Interfejs” co dotąd (nazwy i wartości pasków).
- **Nowy APK:** `menu.close()` zamyka menu od razu po stuknięciu. W starym APK trzeba samemu wrócić do gry, a ustawianie otworzy się samo.
- Dopóki nic nie zostanie przesunięte, paski rysuje gra, jak dotąd. Ikon efektów (na PC też są w tym oknie) jeszcze nie da się przesunąć.

### 0.9.126: koło szybkiego wyboru

**Wystarczy zip.** Sprawdzone testami, na telefonie jeszcze nie.

- **Koło szybkiego wyboru:** przycisk KOŁO otwiera dziewięć miejsc na dowolne używalne rzeczy z ekwipunku: mikstury, jedzenie, runy i zwoje, broń, stroje, księgi. Stuknięcie w puste miejsce otwiera wybór, w zajęte używa rzeczy. ZMIEŃ pozwala wstawić coś innego, zamienić miejsca albo usunąć.
- Czar trafia od razu do ręki, mikstura jest wypijana, a broń i strój zakładane. Rzecz, której bohater już nie ma, zostaje na kole na szaro.
- **Włączanie:** przycisk jest na początku wyłączony. Włącza się go w **Ustawienia → Pluginy → Koło szybkiego wyboru**, a w New Balance także w **Ustawienia gry → Rozgrywka**. Działa też w Kronikach i bez wtyczek.
- **Przycisk MIKSTURY usunięty:** koło zajmuje jego miejsce. Z tą listą zniknęły też jej pozycje „naostrz broń” i „wskrzeszenie”.
- Zdjęcia rzeczy pojawiają się po wczytaniu gry z włączonym modułem, wcześniej koło pokazuje same nazwy.

### 0.9.125: ekwipunek otwiera się po ponownym włączeniu Uniona

**Wystarczy zip.** Sprawdzone testami, na telefonie jeszcze nie.

- **New Balance:** po wyłączeniu i włączeniu Uniona w trakcie gry (menu modów) bohater z gildii powyżej 15 był dla gry potworem: ekwipunek nie otwierał się do wczytania zapisu. Moduł czytał granicę ludzkich gildii tylko przy wczytywaniu skryptów, teraz odczytuje ją także z trwającej gry. Przycisk COMBO nie miał z tym nic wspólnego.
- Tak samo wraca od razu pilnowanie nastawień postaci (`Npc_SetAttitude`).

### 0.9.124: kolba, szczypce i strzała nie zostają w dłoni

**Wystarczy zip.** Sprawdzone testami, na telefonie jeszcze nie.

- **Stół alchemiczny i runiczny:** po skończonej pracy kolba i szczypce znikają z dłoni. Wtyczka podmienia funkcję, która je niszczy (`oCNpc::EV_DestroyInteractItem`), ale szukała ich w miejscu, które u nas jest puste, i nic nie robiła. Teraz gra robi to po niej sama. To samo dotyczy jedzenia, picia i innych przedmiotów używanych w animacjach.
- **Łuk:** strzała nie zostaje w prawej dłoni. Wersje 0.9.86–0.9.88 wkładały ją tam na stałe i zapisywały w stanie gry. Po wczytaniu takiego zapisu strzała znika sama, a wtyczka nie doda następnej ani do dłoni, ani do plecaka.
- Nadmiarowe kolby i szczypce, które przez ten błąd mogły uzbierać się w ekwipunku, zostają. Można je sprzedać.

### 0.9.123: muzyka MP3 z New Balance

**Potrzebny nowy APK i zip razem.** Sprawdzone testami, na telefonie jeszcze nie. Ze starszym APK zip działa jak dotąd, bez tej muzyki.

- **New Balance:** w strefach grają utwory MP3 z wtyczki `BassMusicController`: w dzień, w nocy i w walce. Utwory przechodzą płynnie jeden w drugi. Strefa bez pliku MP3 gra jak dotąd.
- **Pluginy → Bass Music Controller:** muzyka wraca po walce do tego samego miejsca, bez muzyki walki, różne utwory w okolicy, cichsza muzyka w rozmowach.
- **C++ (mostek):** odtwarzacz plików MP3 (`common/sound/mp3music.cpp`, dekoder `dr_mp3`), obiekt `music` dla modów i miejsce `zCMusicSystem::PlayThemeByScript`. Bez Uniona gra ma muzykę jak wcześniej.
- **Licencja:** `dr_mp3` to domena publiczna lub MIT-0, wpis w `THIRD_PARTY.md` i plik `lib/dr_libs/LICENSE` (jest też w APK).

### 0.9.122: gotowy przycisk COMBO i jego włącznik

**Wystarczy zip.** Sprawdzone testami, czasy wybrane przez gracza na telefonie.

- **COMBO:** strzałka w lewo przez 25 ms, cios po 150 ms od kliknięcia przez 75 ms. Czasy są stałe, strona do ich ustawiania z 0.9.120 zniknęła.
- **New Balance, Ustawienia gry → Rozgrywka:** na górze jest włącznik przycisku COMBO, działa od razu.

### 0.9.121: Union znów działa w New Balance

**Wystarczy zip.** Błąd odtworzony i sprawdzony poza grą na prawdziwej `UNION_ABI.DLL`, na telefonie jeszcze nie.

- **New Balance:** wtyczki stawały w każdej klatce z błędem `event 'tick': TypeError: not a function`. Tak było od 0.9.116 do 0.9.120. Kronik to nie dotyczyło.
- Błąd w jednej części modułu nie zatrzymuje już pozostałych, w logu jest jedna linia z jej nazwą.
- Nowy test sprawdza, czy każda część ma wszystko, co woła pętla (`tests/js/union_parts.test.js`).

### 0.9.120: czasy przycisku COMBO do ustawienia

**Wystarczy zip.** Sprawdzone testami, na telefonie jeszcze nie.

- **New Balance, Ustawienia gry → Przycisk COMBO:** cztery czasy w ms do wyboru: jak długo trzymana jest strzałka w lewo, po jakim czasie idzie cios, jak długo jest trzymany i przerwa przed następnym combo. Działają od następnego kliknięcia.
- Bez zmian w ustawieniach przycisk działa jak dotąd: strzałka 300 ms, cios po 200 ms przez 100 ms.
- Strona jest tymczasowa: po wybraniu czasów zostaną wpisane na stałe, a strona zniknie (`lib/combosettings.js`).

## 28.12.2026

### 0.9.119: broń, celowanie i Jorn w Kronikach

**Wystarczy zip.** Sprawdzone testami, a zakładanie broni także na skryptach Kronik 2.0.1 poza grą. Na telefonie jeszcze nie.

- **Kroniki, znikająca broń:** po rozmowie zaczętej z bronią w ręku nóż, kilof, siekiera i młot wracają do ręki. Skrypt zabiera je na koniec rozmowy i zakłada na nowo, a zakładanie nie działało w pozycji walki.
- **Kroniki, celowanie:** gdy bohater ma wyciągniętą broń, towarzysz nie wchodzi w cel. Dotąd cel zostawał na Jornie i ciosy w potwora obok nie trafiały. Decyduje funkcja skryptów `C_CanFocusNpc`, jak w oryginale. Pozostałe jej zasady też działają.
- **Kroniki, Jorn i topielce:** gdy skrypt każe towarzyszowi zostawić najbliższego wroga (pływa, jest za daleko, za wysoko albo za przeszkodą), towarzysz sprawdza trzech następnych. W oryginale patrzy tylko na najbliższego. W logu jest wtedy linia `[companion]` z powodem.
- **Skrypty wtyczek:** `MEM_InstToPtr(slf)` ze zmienną działa jak w oryginalnym kompilatorze.
- Nowe moduły `lib/equipweapon.js` i `lib/companions.js`.

### 0.9.118: ostatnie haki Kronik

**Potrzebny nowy APK i zip razem.** Zip działa też na starszym APK, ale bez tych nowości. Sprawdzone składnią C++ i testami, na telefonie jeszcze nie.

- **Kroniki, minigry:** stoły do kości, kubków oraz kółka i krzyżyka pokazują ruchy. Obracają się też koła otwierające bramy.
- **Kroniki, spadające rzeczy:** most, głazy, ściana i pnącza w pieczarach mają swoje animacje i zostają tam, gdzie spadły.
- **Kroniki, pogoda:** deszcz ze skryptów pada tyle godzin, ile każe fabuła, a śnieg idzie za bohaterem. W południe wraca zwykła pogoda. Liczy się ustawienie deszczu gracza.
- **Kroniki, bramy i pułapki:** skrypt może zmienić ich prędkość.
- **Kroniki, pulpity z książkami:** zabierają manę tylko wtedy, gdy strona jest otwarta, i same ją zamykają. Rozmowa o liście czeka, aż gracz go zamknie.
- **Kroniki, napisy końcowe:** obie strony pokazują się przed końcem gry. Dotąd gra kończyła się od razu.
- **Kroniki, czar przeleczenia:** życie ponad limit widać na końcu paska.
- **Kroniki, flet:** milknie, gdy skrypt tego chce.
- **Kroniki, kody:** po wpisaniu MARVIN lub włączeniu nieśmiertelności skrypty to wiedzą, jak w oryginale.
- Nowy moduł `lib/scriptworld.js`, liczy wszystko w JavaScript. Mostki: `world.rain`, `screen.menu`, `screen.document`, `npc.stopSounds`, opcje `play`, `stop` i `at` w `world.vob`, miejsca `HandleResultString` i `HandleResultString#god`, prędkość bramy w pamięci skryptów.
- [Lista braków](docs/union/BRAKI.md): w Kronikach nie ma już nic ze stanem „brak”. Część rzeczy gra robi inaczej niż stary silnik, a schowek Windows jest odłożony.

### 0.9.117: bestiariusz i zlecenia w dzienniku Kronik, kusze na trzy bełty

**Potrzebny nowy APK i zip razem.** Zip działa też na starszym APK, ale bez tych nowości. Sprawdzone składnią C++ i testami, na telefonie jeszcze nie.

- **Kroniki, dziennik:** dwie nowe sekcje, bestiariusz i zlecenia na głowy. Pojawiają się, gdy bohater je odblokuje. Wpis ma obrazek, a potwór także obrażenia, odporności i słabości.
- **Kroniki, kusze „strzelające serią”:** trzy bełty bez przeładowania, potem przeładowanie. Dotąd ładowały się po każdym strzale.
- **Kroniki, wytrychy:** łamią się częściej, jak w oryginale. Szansę zmniejszają premie złodzieja, a zręczność działa jak dotąd.
- **Dla wtyczek:** hak `oCNpc::DoShootArrow` (postać strzela z łuku lub kuszy), w obu grach.
- Nowy moduł `lib/scriptjournal.js`. Mostki: `rules.configure({journalTopics})`, miejsca `oCNpc::DoShootArrow` i `oCMobLockable::PickLock#dice`.
- Lista braków: 20 haków New Balance to jedna łatka na wyciek pamięci starego silnika, tu niepotrzebna.

### 0.9.116: wspólne mostki dla New Balance i Kronik

**Potrzebny nowy APK i zip razem.** Zip działa też na starszym APK, ale bez tych nowości. Sprawdzone składnią C++ i testami, na telefonie jeszcze nie.

- **Kroniki, nieprzeczytane listy i książki:** mają w ekwipunku znak, dopóki bohater ich nie przeczyta.
- **Kroniki, pasek życia:** widać go u góry ekranu, gdy skrypt chowa resztę interfejsu, np. w konkursie picia.
- **New Balance, strzały:** strzała lub bełt, który doleciał, zawsze rani. Dotąd gra losowała trafienie z umiejętności i odległości, a wtyczka na PC to losowanie wyłącza. Dotyczy też wrogów.
- **New Balance, paski wrogów:** rzadcy, legendarni i epiccy mają własne ramki paska życia.
- **Dla wtyczek:** hak `oCItem::GetStateEffectFunc` widzi używany przedmiot i może podać inną funkcję.
- Mostki: miejsca `oCItem::GetStateEffectFunc` i `oCGame::UpdatePlayerStatus`, `rules.configure({sureShots})`, `barBack` i `barFill` w `hud:focus`, `nutrition` w `hud:label`, `world.symbol(nazwa, miejsce)`.
- Seria ciosów wrogów z Kronik nie potrzebowała mostka: poprawia błąd starego silnika, którego OpenGothic nie ma.

### 0.9.115: zaatakowany przewodnik walczy od razu (Jorn w Kronikach)

**Wystarczy zip.** C++ bez zmian. Sprawdzone testami i na skryptach Kronik 2.0.1 poza grą, na telefonie jeszcze nie.

- Jorn szedł dalej, gdy gryzł go potwór. Gra przed nowym stanem wykonuje jeszcze raz pętlę rutyny, a pętla przewodnika zleca całą drogę do następnego punktu, więc walka czekała na koniec marszu.
- Nowy moduł `lib/attackstart.js` dokłada za `ZS_Attack` obojętny rozkaz i walka zaczyna się od razu. Działa w każdej grze, której `B_Attack` ma cztery argumenty.
- Budowanie w Termux: gotowy plik to `Download/OpenGothic.apk`. Kopia „poprzedni” już nie powstaje.

### 0.9.114: porównanie broni, wyszukiwarka i historia w ekwipunku są w JavaScript

**Potrzebny nowy APK i zip razem.** Zip działa też na starszym APK, a nowy APK ze starym zipem nie pokaże porównania, wyszukiwarki i historii. Sprawdzone składnią C++ i testami, na telefonie jeszcze nie.

- Nowy moduł `lib/itemtext.js`: porównanie z noszoną bronią, kolumny historii, nazwa przy kratce. Wyszukiwarka jest w `lib/inventory.js`.
- Oznaczanie używanych strzał i bełtów liczy `lib/tools.js`.
- Mostki: `inventory:key`, `inventory:find`, `inventory:item`, `inventory:paint`, `inventory.typing`, `inventory.find`, `inventory.used`. Z C++ zniknęły `inventory.panel` i `inventory.search`.
- To była ostatnia grupa okien z logiką w C++.

### 0.9.113: paski, pasek nad postacią i celownik są w JavaScript

**Potrzebny nowy APK i zip razem.** Zip działa też na starszym APK, a nowy APK ze starym zipem nie pokaże liczb na paskach, ikon ani celownika. Sprawdzone składnią C++ i testami, na telefonie jeszcze nie.

- Nowy moduł `lib/bars.js` rysuje: liczby i nazwy na paskach, pasek życia nad imieniem, ikony ochrony i kradzieży, podgląd leczenia z mikstury lub jedzenia, celownik przy swobodnym celowaniu.
- Gra rysuje tylko swoje paski i imię, i mówi modułowi, gdzie są. Mostki: `hud:bars`, miejsca w `hud:focus`, `focus.aiming()`, tekst stałych w `world.symbol`.
- Rysowanie paska celu i liczb w podstawce wróciło do postaci sprzed Uniona.

### 0.9.112: dziennik, szybkie zapisy i kradzież z zUtilities są w JavaScript

**Potrzebny nowy APK i zip razem.** Zip działa też na starszym APK. Sprawdzone składnią C++ i testami, na telefonie jeszcze nie.

- Kolory nowych i zmienionych tematów w dzienniku podaje moduł (`logNew`, `logChanged` w `hud.configure`).
- Nazwy „QuickSave N”, wybór miejsca zapisu i tekst po zapisie i wczytaniu są w `lib/quicksaves.js`. Gra tylko pyta (`save:quick`, `load:quick`).
- To, czy ktoś widzi kradzież (żółta nazwa rzeczy), liczy `lib/theft.js`. Nowe mostki w postaci: `perceives` i `notices`.
- Wygląd i zasady bez zmian. Podstawka bez zmian.

### 0.9.111: Kroniki i SplashDamage, reguły są w JavaScript, w C++ zostały mostki

**Potrzebny nowy APK i ten zip razem.** Zip działa też na starszym APK (wtedy te rzeczy robi po staremu program). Sprawdzone składnią C++, testami
i na skryptach Kronik 2.0.1 poza grą, na telefonie jeszcze nie.

- Kroniki: do modułu Union przeszły poprawki z 0.9.105 i 0.9.106. Strzały nie ranią towarzyszy, postać, której nie wolno okradać, nie gubi broni i nie da
  się jej przeszukać, przedmioty mają opisy, w handlu liczy się złoto (`lib/scripthooks.js`), a rozmowa kończy się także wtedy, gdy mówi tylko druga
  strona (`lib/archolos.js`).
- SplashDamage: wybór wrogów, których trafia jeden cios, jest w `lib/addons/rules.js`. Zasady i ustawienia bez zmian.
- W C++ te reguły są usunięte. Nowe mostki: `scripts.hook`, miejsca `CreateHit`, `oCNpcInventory::Insert`, `oCItem::GetDescription`, w postaci `strike`,
  `reaches`, `sees`, `isHostile`. Z `rules.configure` znikły `splashTargets` i `splashDamage`.
- **Bez modułu Union tych poprawek w Kronikach nie ma**, tak jak zdarzeń zadań od 0.9.110. Podstawka bez zmian.

### 0.9.110: Kroniki, poprawki fabuły są teraz w JavaScript

**Wystarczy zip**, działa na APK 0.9.108 i 0.9.109 i na nowszych. Sprawdzone testami i na skryptach Kronik 2.0.1 poza grą, na telefonie jeszcze nie.

- Poprawki z 0.9.108 i 0.9.109 (zdarzenia zadań `KM_PerFrame`, wpisy w dzienniku po scenkach, błąd „List_ForFS: No valid pointer”, widoki paska many)
  są przeniesione z C++ do modułu Union (`lib/archolos.js`). Moduł dokłada je do skryptów przy wczytywaniu gry, pliki moda zostają bez zmian.
- Z C++ zostały usunięte, silnik jest w tych miejscach taki jak w 0.9.107.
- Działają także bez żadnych wtyczek i z wyłączonym wierszem „Scripts”. **Bez modułu Union fabuła Kronik 2.0 nie ruszy.**
- Podstawka i New Balance bez zmian.

### 0.9.109: Kroniki, błąd skryptów na końcu statku i brakujące wpisy w dzienniku

**Potrzebny nowy APK**, w zipie zmienia się tylko numer wersji. Sprawdzone składnią C++ i testami, w grze jeszcze nie.

- Ekran „ERROR OF THE SCRIPTS: List_ForFS: No valid pointer” pojawiał się, gdy ginęła postać, której nie wolno okradać (koniec sceny na statku).
  Skrypt przegląda wtedy jej ekwipunek, a gra nie dawała mu listy przedmiotów. Teraz daje ją przy śmierci, ogłuszeniu i ocknięciu się postaci.
- Po scenkach nie zapisywały się wpisy w dzienniku (koniec zadania ze statku, początek zadania na plaży). Funkcje skryptów wołane co klatkę
  nie miały żadnej postaci w `SELF`, w oryginale zawsze jakaś tam jest. Teraz jest to bohater.
- Pasek many ma swoje widoki, więc ściemnianie ekranu nie pisze już pod pusty adres (ponad 1100 błędów w logu).
- Podstawka i New Balance działają jak wcześniej.

### 0.9.108: Kroniki 2.0, scenki i zdarzenia zadań znów działają

**Potrzebny nowy APK**, w zipie zmienia się tylko numer wersji. Sprawdzone w grze: scenka z kapitanem i droga na plażę.

- Na statku, po rozmowie z Jornem „idzie kapitan”, nic się nie działo i fabuła stała. Zdarzenia zadań (początek scenki, dojście na miejsce,
  odliczanie, wpis w dzienniku) uruchamia funkcja skryptów `KM_PerFrame`. Same skrypty nigdy jej nie wołają, w oryginale robi to coś spoza nich
  (nie `KmLib.dll`, to sprawdzone; pewnie łatka Uniona z `KM_Patches.mod`), więc żadne z tych zdarzeń nie działało. Teraz woła ją gra.
- Tak samo wracają losowe zdarzenia w świecie (`RandomEventsManager`).
- Zapis, w którym fabuła już stanęła, powinien ruszyć dalej sam zaraz po wczytaniu.
- Mody bez tej funkcji, podstawka i New Balance działają jak wcześniej.

### 0.9.107: Kroniki, mniej pracy z postaciami daleko od bohatera

**Do przyspieszenia wystarczy zip.** Nowy APK dodaje tylko dokładniejszy pomiar w logu.

- Skrypty Kronik wstawiają na główną mapę do 2274 postaci, a OpenGothic liczył wszystkie w każdej klatce (20–50 ms w logu z telefonu). Oryginalny silnik
  wyjmuje ze świata te, które są dalej niż 45–50 m. Teraz postacie dalej niż 45 m od bohatera idą dalej 4 razy na sekundę, z całym czasem,
  który minął. To samo działało już z wtyczkami New Balance (`world.setFarTicks`), Kroniki ich nie mają, więc nic tego nie włączało (`lib/farnpcs.js`).
- Gdy kamera jest dalej niż 20 m od bohatera (scenka, wolna kamera) albo trwa gra z innym graczem, wszystkie postacie są znów liczone w każdej klatce.
- Wyłącznik: Ustawienia, Pluginy, Przyspieszenie, „Dalekie postacie rzadziej”.
- Log `[frames]` w nowym APK: ile postaci ma świat, ile z nich jest daleko i ile czasu zabierają.
- Bez wtyczek i bez skryptów LeGo nic się nie zmienia.

### 0.9.106: Kroniki, po rozmowie z Leą nikt nie chciał rozmawiać

**Potrzebny nowy APK**, w zipie zmienia się tylko numer wersji. Sprawdzone składnią C++ i testami, w grze jeszcze nie.

- Po krótkiej rozmowie, w której mówi tylko druga postać (Lea w tawernie), jej stan `ZS_Talk` nie kończył się nigdy. Bohater zostawał dla skryptów
  „niewidzialny” i nikt nie przyjmował rozmowy. Skrypt Kronik czeka, aż jego pętla zobaczy otwarty dialog, a ważna kwestia zaczynała się przed nią.
  Teraz pętla działa raz przy otwarciu dialogu, jak w oryginale.
- Taka zablokowana rozmowa kończy się sama także po wczytaniu zapisu, w którym już trwała.
- Tylko w modach z bibliotekami Ikarus i LeGo.

### 0.9.105: Kroniki 2.0 w miejscach, które ma już New Balance

**Potrzebny nowy APK**, w zipie zmienia się tylko numer wersji. Sprawdzone składnią C++ i testami, w grze jeszcze nie. Działa tylko w modach,
które z tego korzystają (skrypty Ikarus i LeGo).

- **Strzały gracza nie ranią towarzyszy** (`oCAIArrow::ReportCollisionToAI`).
- **Postaci, których nie wolno okradać**, zatrzymują broń po śmierci, a ich ciała się nie otwierają (`oCNpc::DoDie`, `oCNpc::OpenDeadNpc`).
- **Opisy przedmiotów** liczone przez skrypt, na przykład ile many da mikstura (`oCNpc::PutInInv`, `oCItem::GetDescription`).
- **Handel**: skrypty wiedzą, kiedy trwa, i liczą zarobione i wydane złoto (`oCInformationManager::OnTradeBegin`, pole `oCNpc.trader`).
- **Skrypty mogą ogłuszyć postać** (na przykład przy podpaleniu) oraz **włączyć i wyłączyć na niej efekt** (`oCNpc::DropUnconscious`,
  `AddEffect`, `RemoveEffect`).
- **Dźwięk z miejsca postaci**: funkcja `AI_Snd_Play3D`, której dotąd nie było. To zwykła funkcja Gothica II, więc działa też poza Kronikami.

### 0.9.104: lista braków dla wtyczek i Kronik

**Wystarczy zip.** Sprawdzone testami i na prawdziwej wtyczce New Balance na komputerze. W samej grze nic się nie zmienia.

- **Log pokazuje wszystkie haki wtyczki** (`lib/hooklist.js`): `+` gra obsługuje, `-` brakuje. Dotąd linia była ucinana po ośmiu nazwach i powstawała
  za wcześnie, więc pisała, że brakuje prawie wszystkich. Naprawdę gra obsługuje 116 z 319 haków New Balance.
- **Nowe narzędzie `tools/union/missing.py`**: z logu, pliku DLL albo audytu skryptów robi listę braków z podziałem na tematy, pokazuje miejsca
  wspólne dla New Balance i Kronik i wypisuje szkielet nowego haka (`--skeleton`).
- Lista: [docs/union/BRAKI.md](docs/union/BRAKI.md). Kroniki są w niej w wersji 2.0.1.

### Launcher bez kafelka New Balance, gałąź nazywa się teraz `touch-ui`

**Potrzebny nowy APK, zip bez zmian (0.9.103).** Na telefonie jeszcze niesprawdzone.

- **Nie ma kafelka New Balance** ani jego osobnego silnika (`nb/`, `libGothic2NotrNB.so`), który Uniona nie miał. APK jest mniejszy i buduje
  się krócej. New Balance uruchamia się kafelkiem **Gothic II**: folder z New Balance i mod `GothicII.ini`.
- Brakujący `System/GothicII.ini` launcher zapisuje teraz z kafelka Gothic II. Istniejącego pliku nie zmienia.
- Wypakowywanie instalatora New Balance (.exe) jest w menu kafelka Gothic II.
- `update.sh` pobiera gałąź `touch-ui` (dawniej `Onion`, stara nazwa kończyła się błędem).

### 0.9.103: funkcje wtyczki, które zmieniają świat i rozmowy

**Potrzebny nowy APK i zip.** Sprawdzone testami i na prawdziwej wtyczce New Balance na komputerze, w grze jeszcze nic.

Skrypty New Balance wołają funkcje wtyczki `RX_...`. Kilkanaście z nich szukało przedmiotów świata po nazwie albo listy rozmów, nic nie
znajdowało i po cichu nic nie robiło. Teraz odpowiada na nie świat OpenGothic (nowe pliki `lib/worldvobs.js` i `lib/dialogs.js`):

- **Wydobywanie rudy** (`RX_InteractMobOre`, `RX_InteractMobOreGetCount`): żyła ma zapas jak we wtyczce (żelazo 95–105, złoto 79–81,
  magiczna ruda 9–11) i się wyczerpuje. Zapas jest w zapisie gry. Wcześniej kopanie zawsze dawało zero.
- **Rozmowy innych postaci** (`RX_SetDialogNpc`) i **opcje dokładane przez wtyczkę** (`oCInfo::AddChoice`: `RX_Info_AddChoice`, sprzedaż
  broni u Reinara, zbroi u Darriona).
- **Skrzynie i drzwi**: `RX_LockChest`, `RX_LockDoor`, `Mob_SetLockedByName`, `RX_SetDoorKeyByCoords`.
- **Wyzwalacze** (`RX_EnableTrigger`), **ukrywanie obiektów** (`RX_ToggleVobVisible`, pamiętane w zapisie gry), `RX_VobExists`.
- **Postacie**: `RX_IsWaiting` (czeka) i `RX_IsCastingSpell` (rzuca czar) mówią prawdę, wcześniej zawsze 0.
- Mostki w C++: `world.vob`, `scripts.info`, `npc.waiting`, `npc.casting`. Bez modów nikt ich nie woła, więc sama gra działa jak wcześniej.
- Na starym APK te funkcje działają jak dotąd, czyli nic nie robią.
- Jeszcze nie działają: `RX_ShowWispRare` i `RX_ShowWispStone` (ognik pokazuje rzadkie rośliny i tabliczki), `RX_TogglePlayerControls`.

### 0.9.102: Union nie wchodzi w drogę Kronikom Myrtany

**Wystarczy zip.** Sprawdzone testami i na prawdziwej wtyczce New Balance na komputerze, w Kronikach na telefonie jeszcze nie.

- `zCredits`, `zVideoSubtitles` i `zLocalizedLogEntries` są na liście niepotrzebnych: w OpenGothic i tak nic nie robiły, a `zCredits` trzymał
  Uniona włączonego przez całą grę. Kroniki z samymi swoimi wtyczkami nie wczytują już programu gry dla wtyczek, więc startują szybciej.
- **Gra z LeGo w skryptach** (nowy plik `lib/lego.js`), także z dodatkowymi wtyczkami DLL: kamera scen i rozmów, tempo postaci, zdejmowanie
  zbroi, listy dziennika i wskaźniki postaci Ikarusa zostają takie jak bez Uniona. Haki wtyczek działają dalej. New Balance nie ma LeGo.
- Bez działającej wtyczki strony opcji rysuje gra, a zasada czarów obszarowych (stary APK) nikogo nie oszczędza.
- Na APK bez Uniona (gałąź `upstream-touch-ui`) moduł wczytuje się bez błędu i nic nie robi, pilnuje tego test.

### 0.9.101: „Ustawienia gry” i nowa gra bez atrap

**Potrzebny nowy APK i zip.** Sprawdzone na prawdziwej wtyczce na komputerze i testami, w grze jeszcze nic.

- **Zmiana ustawienia w trakcie gry** dociera do wtyczki. Oryginał woła wtedy funkcję wtyczki (`zCOption::InsertChangeHandler`), u nas
  nic się nie działo. Dotyczy trudności (życie, siła, ochrona i doświadczenie potworów, PN, życie za poziom) i combo z Gothic 1.
  Zmiana w zwykłym menu gry też jest teraz odczytywana od razu po jego zamknięciu.
- **Postać w celu**: kolor imienia według nastawienia, `$` przy tym, kogo można okraść, znak Gniewu Beliara, pasek życia nad postacią,
  życie wroga liczbą, pasek zachwiania. Nowy plik `mods/union/lib/focusinfo.js`.
- **Paski bohatera**: ukrywanie pasków, ich nazw i liczb. Domyślnie nazwy i liczby są widoczne, jak w oryginalnej wtyczce.
- **Usuwanie pustych ciał** działa (brakowało `oCGame::GetSpawnManager`). Ciało, w którym coś jest, zostaje.
- **Bez obracania do wroga** (broń biała, łuk, magia): działa po włączeniu. Na ekranie dotykowym domyślnie wyłączone.
- Z „Ustawień gry” zniknęło 9 pozycji, które tu nic nie mogą zmienić: napisy na zapisach, stare menu zapisów, liczby w dzienniku wtyczki,
  dwa układy ekwipunku wtyczki, „nie usuwaj ludzkich ciał” (OpenGothic ich nigdy nie usuwa), obrót ze starej walki, ślad krwi paktu
  i ustawienie, którego sama wtyczka nie czyta.
- **Nowa gra**: wszystkie opcje trafiają z menu do skryptów, sprawdzone strona po stronie.
- Po kilku minutach gry log wypisuje ustawienia, o które nikt jeszcze nie zapytał (`settings of the page that nobody has asked for yet`).
- Mostki w C++: `hideBars`, `focusValues` w `hud.configure`, `barPart` w `hud:focus`, `turnFree` w `rules.configure`.

### 0.9.100: zakładki dziennika i liczba przy przyspieszeniu

**Potrzebny nowy APK i zip.** Liczba przy zegarze działa już z samym zipem i starym APK. Sprawdzone w grze na telefonie.

- **Dziennik**: „Zakończone zadania” i „Bestiariusz” były zamienione. Gra brała zawartość listy z jej opisu (`USERSTRING`), a oryginał
  rozpoznaje listy po nazwie (`MENU_ITEM_LIST_MISSIONS_OLD` i inne). Teraz robi tak samo. Nazwy są w `mods/union/lib/journal.js`,
  a w C++ jest mostek `journalLists` w `rules.configure`. Bez Uniona dziennik działa jak dotąd.
- Po pierwszym otwarciu dziennika log pokazuje, który przycisk otwiera którą listę (`Journal: …`).
- **Przyspieszenie**: przy zegarze jest liczba z ustawień (`x2.5`), a nie dokładna prędkość ostatniej klatki (`x2.4814815521240234`).

### 0.9.99: zasady czarów obszarowych w JavaScript

**Potrzebny nowy APK i zip.** W grze czary obszarowe mają działać tak samo jak w 0.9.98.

- Zasięg wybuchu, pomijanie tego, kogo trafił już sam czar, i omijanie przyjaciół innych postaci są teraz w `mods/union/lib/blasts.js`.
  W C++ został mostek: gra mówi, kogo sięgają cząsteczki, i pyta o resztę.
- Zasięg to jedna liczba (`REACH`, 600 cm), więc zmiana wymaga od teraz tylko zipa.

### 0.9.98: czary obszarowe, podpalenia, szybkie menu, Błysk

**Potrzebny nowy APK i zip.** Hak czarów obszarowych i podpalenia sprawdzone na prawdziwej wtyczce na komputerze, w grze jeszcze nic.

- **Czary obszarowe** (deszcz ognia, wybuch i inne z efektem `_SPREAD`) ranią też wrogów obok celu, jak w oryginale (hak
  `oCVisualFX::SetCollisionEnabled`). Wybuch bohatera omija jego towarzyszy, przyzwańców i tych, którzy nie są wrogami.
- **Podpalenia i inne obrażenia w czasie od czarów**: wtyczka poznaje je po nazwie efektu, a dotąd jej nie dostawała, więc czary nie podpalały.
  Teraz dostaje nazwę efektu i poziom naładowania (`pFXHit`, `nSpellLevel`).
- Czar naładowany na wyższy poziom przychodzi do wtyczki z obrażeniami tego poziomu, a nie pierwszego.
- **Przycisk MIKSTURY** (siódme miejsce, wyłącznik `bButtonQuick`): lista z życiem, maną, wytrzymałością, szybkością, antidotum, ostrzeniem broni
  i wskrzeszeniem. Naciska klawisze wtyczki, a są na niej tylko te rzeczy, które są w skryptach moda.
- **Błysk** (runa i zwój): dwa szybkie stuknięcia w wolne miejsce ekranu przenoszą tam bohatera. Zasady wtyczki: do 30 m od kamery, niezbyt
  stromy grunt, 60 many z runy, 30 ze zwoju. Nowe zdarzenie `touch:world`.
- Efekt ze skryptów z pustą liczbą (`morph.fov`, `earthquake.eqk`) nie kończy już gry błędem.

### 0.9.97: własne obrażenia potworów bez broni jak w oryginale

**Wystarczy zip.** Zmierzone na prawdziwej wtyczce New Balance na komputerze, w grze jeszcze nie.

- New Balance dolicza niektórym potworom **bez broni** ich własne obrażenia (`damage[]` ze skryptów) drugi raz, u nas liczyły się raz.
  Przykład: siła 100 i własne 60 to teraz 220 zamiast 160. Siła liczy się raz, jak wcześniej.
- Dotyczy to: cieniostworów i krwawych ogarów, harpii, krwiopijców, jaszczurów, polnych bestii, goblinów, chrząszczy, owiec i
  jaszczuroludzi. Potwór, któremu skrypty nie wpisały własnych obrażeń (w logach harpia i toksyczny krwiopijca), bije tak samo jak dotąd.
- Reszta potworów i każdy, kto trzyma broń, bez zmian.

### 0.9.96: SnC, większe okno statystyk, zakładki dziennika

**Potrzebny nowy APK i zip.** Z samym zipem działają: SnC, przycisk SnC (na wolnym miejscu) i okno statystyk. Nowy APK jest potrzebny do
zakładek dziennika i własnego miejsca przycisku SnC. Sprawdzone na prawdziwej wtyczce na komputerze (bez dziennika), w grze jeszcze nie.

- **SnC** (rozwój za zadane obrażenia) nie liczyło nic: wtyczka porównuje życie przed ciosem i po nim, a dostawała dwa razy to samo. Teraz
  miecz i łuk dają punkty, a punkty i przedmiot zamieniają się w siłę, zręczność i życie.
- **Przycisk SnC** otwiera okno rozwoju. Jest tylko w tym trybie gry, można go wyłączyć w *Ustawieniach gry* i przesunąć w edytorze przycisków.
- **Okno statystyk** zajmuje całą wysokość ekranu i ma większe litery. Rozmiar zmienia się w *Ustawieniach gry*, strona *Okno statystyk*.
- **Dziennik:** zakładki pokazywały nie swoją listę, gdy mod miał je w innej kolejności niż gra (*Bestiariusz* i *Handel i rzemiosło*
  były zamienione). Teraz każda otwiera listę, którą wskazuje jej przycisk w menu.

### 0.9.95: skalowanie łuków, kusz i krwawienia, waga przedmiotów

**Potrzebny nowy APK i zip.** Z samym zipem działają waga i krwawienie, łuki i kusze liczą się po staremu. Policzone na prawdziwej wtyczce
New Balance na komputerze, w grze jeszcze nie.

- **Łuki** dodawały zręczność dwa razy (łuk 60, zręczność 40: 142 zamiast 102).
- **Kusze** rosły od zręczności zamiast od siły. Teraz wtyczka wie, że trafił bełt (`oSDamageDescriptor::pItemWeapon`), i liczy siłę.
- **Pudła:** z wtyczką, która sama liczy obrażenia, strzała trafiała zawsze. Teraz szansa trafienia i odległość liczą się przed trafieniem, jak
  w oryginale.
- **Krwawienie:** szansa, obrażenia i długość liczą się z założonej broni bohatera, a ta nie miała dla wtyczek obrażeń ani ich typu.
- **Waga** przedmiotów w plecaku była dla wtyczek zerem. Teraz liczy się do kosztu wytrzymałości, więc ciężki pancerz męczy bardziej.
  Wtyczki dostają też obrażenia, ochronę i teksty tych przedmiotów (`lib/objects.js`).
- **Dla modów:** miejsca `oCNpc::OnDamage*` mają na końcu dwa nowe argumenty: nazwę strzały i premię z cechy.

## 27.12.2026

### 0.9.94: osobny zielony ZBIERZ, prawdziwe liczby wytrzymałości

**Potrzebny nowy APK i zip.** Na starszym APK ZBIERZ stoi w pierwszym wolnym miejscu i nie jest zielony, liczby wytrzymałości działają z samym zipem.
Sprawdzone w testach, w grze jeszcze nie.

- **ZBIERZ** ma własne, piąte miejsce i zielony kolor, więc nie zasłania już przycisku BIEG. Można go przesunąć w edytorze przycisków, osobno
  dla eksploracji i walki (`lib/buttons.js`).
- **Pasek wytrzymałości** pokazuje te same liczby co karta postaci (120/120). Dotąd były dzielone przez 10.
- **Dla modów:** `touch.places` (ile jest miejsc na przyciski) i `color` w `touch.buttons`.

### 0.9.93: przycisk ZBIERZ, rozmiar ekwipunku

**Potrzebny nowy APK i zip.** Na starszym APK ZBIERZ otwiera skrzynię zwykłą akcją, a ustawień rozmiaru nie ma. Sprawdzone w testach
i na 483 840 układach okna, w grze jeszcze nie.

- **ZBIERZ** (Union_QuickLoot): gra odmawiała po cichu przy skrzyniach z własną funkcją skryptu, wyzwalaczem albo kluczem. Skrzynia z funkcją
  oddaje teraz rzeczy od razu, a funkcja działa jak przy otwarciu. Przy pozostałych przycisk używa skrzyni zwykłą akcją. Powód jest w logu (`[loot]`).
- **Rozmiar ekwipunku:** *Ustawienia gry → Rozmiar ekwipunku*, obok Rozgrywki. Kolumny (3–6), wiersze (3–8), wielkość kratek, szerokość
  i wysokość opisu, wielkość napisów, przywrócenie domyślnych. Działa od razu. W grze bez tych ustawień jest osobna strona *Ekwipunek*.
- **Dla modów:** `inventory.layout(...)`, `focus.loot({functions: true})`, pole `plain` w `focus.get()`. Bez Uniona okno wygląda jak wcześniej.

### 0.9.92: mniej pracy wtyczek na klatkę, krzyk trafionych przez wtyczkę

**Wystarczy zip** (na APK z 0.9.91; na starszym nie działają zamki skrzyń). Sprawdzone w testach i z prawdziwą `UNION_ABI.DLL` w udawanym
świecie na komputerze. Czas, temperatura i bateria na telefonie nie są jeszcze zmierzone.

- **Szybkość:** pętla wtyczek zabiera na komputerze ok. 1,5–1,8 ms na klatkę zamiast 3,1–3,2 ms (20 postaci w pobliżu, 6000 klatek).
- **Spokojny rytm** (`lib/rhythm.js`): gdy nic się nie dzieje, wtyczki pracują ok. 30 razy na sekundę zamiast 60. Pełne tempo wraca od razu
  w walce, przy oknach i klawiszach wtyczek, przy lecących czarach i gdy ich obraz się zmienia. `[Union] bSavePower=0` wyłącza ten rytm.
- **Mniej powtórzeń:** ustawienia czytane co klatkę są sprawdzane 2 razy na sekundę, przyciski na ekranie co 50 ms, a stałe części postaci zapisywane raz.
- **Nowy hak `oCNpc::OnDamage_Sound`:** postać trafiona przez samą wtyczkę (jej czary, strumienie, obrażenia obszarowe) wreszcie krzyczy
  (`SVM_<głos>_AARGH`). Przy strumieniu ognia New Balance krzyczy co kilka trafień, tak jak decyduje wtyczka.

### 0.9.91: zamki skrzyń siłą, runą i zręcznością, kamera przy runie teleportu

**Potrzebny nowy APK i zip.** Sam zip naprawia kamerę. Sprawdzone w testach i z prawdziwą `UNION_ABI.DLL` w udawanym świecie, w grze jeszcze nie.

- **Zamknięta skrzynia dla wtyczek:** znacznik „zamknięta” był zapisywany w złym miejscu pamięci, więc wtyczka New Balance uważała każdą skrzynię za otwartą
  i nie otwierała żadnej. Teraz jest na swoim miejscu, a `oCMobLockable::SetLocked` wołane przez wtyczkę otwiera skrzynię w grze.
- **Przycisk akcji przy zamkniętej skrzyni** (`lib/locks.js`) naciska klawisz wtyczki dla tego, co bohater trzyma: broń biała = siła (gdy jej nauczono), runa
  otwierania = magia, puste ręce = wytrychy (talent i 100 zręczności) albo runa z plecaka (75 many). Warunki, animację i teksty dają skrypty.
  Gdy z pustymi rękami się nie udało, następne naciśnięcie przy tej samej skrzyni (przez 10 s) to zwykłe otwieranie z gry.
- **Fokus:** skrzynia jest w celowniku także z bronią (gdy bohater umie wyważać) i z zaklęciem otwierania w ręku, jeśli nie ma w nim żadnej postaci.
- **Drzwi** otwiera tylko magia, bo wtyczka nie zna długości ich zamka.
- **Kamera przy runie teleportu:** menu bohatera z samym sobą nie patrzy już z góry na jego głowę, kamera zostaje tam, gdzie była (`lib/camera.js`).
- **API:** `focus.locks(on)`, `npc.handItem`, miejsce `oCMobLockable::Interact`. Bez Uniona gra działa jak dotąd.

### 0.9.90: przywołańcy odchodzą przy przemianie, zmianie świata i wczytaniu

Wystarczy zip (na APK z 0.9.86). Sprawdzone w grze na telefonie: przemiana, zmiana świata, wczytanie, *Odeślij* i ognik działają.

- **Przywołane stwory** (`lib/summons.js`): wtyczka New Balance odsyła je przy przemianie bohatera, przy przejściu do innego świata i po wczytaniu zapisu.
  U nas zostawały, bo wtyczka robi to na liście postaci starego silnika. Teraz robi to moduł, z jej zasadami. Zostają `NIXDOG` i `Ghost_CENT_INT`, a przy
  przemianie także totem. Wilczyca Jina odchodzi, jak we wtyczce, i można ją przywołać ponownie.
- **Stwory zostawione w innym świecie** znikają, gdy bohater tam wróci.
- **Liczniki skryptów** (ilu jest przywołańców, czy jest już Crait, Snapper, Jina...) są zerowane razem z nimi, więc da się przywołać następnych. Dotyczy to
  też przycisku *Odeślij*.
- **Ognik z amuletu** po zmianie świata i wczytaniu też jest resetowany: znikają wszystkie, a jeśli był przywołany, po chwili przychodzi nowy.

### 0.9.89: strzały nie rosną, cios w kilku wrogów

Wystarczy zip (na APK z 0.9.86). Sprawdzone w testach i z prawdziwą `UNION_ABI.DLL` poza grą, w grze jeszcze nie.

- **Strzały:** po schowaniu łuku przybywała jedna strzała. Wtyczka pyta silnik, czy bohater ma strzały do tej broni (`oCNpc::IsMunitionAvailable`) i czy ma
  jedną w dłoni (`oCNpc::HasMunitionInHand`). Obie funkcje nic nie robiły, więc wtyczka tworzyła nową strzałę. Teraz odpowiada na nie `lib/objects.js`.
- **Łucznicy** poza celownikiem mają dla wtyczek swoje strzały (`oCNpcInventory::GetAmount`), więc nie dostają co chwilę nowych.
- **Cios w kilku wrogów** (hak `oCAniCtrl_Human::HitCombo`, `lib/hitframe.js`): gdy cios bohatera bronią białą trafia, wtyczka może trafić też innych w zasięgu
  i zabrać za to wytrzymałość. Główny cel trafia gra, jak dotąd, i tylko raz. Bez celu w celowniku hak nie działa.
- **`oCNpc::IsInFightFocus`** wołane przez wtyczkę daje prawdziwą odpowiedź; dotąd zawsze „nie”.
- **Dziennik:** temat z nowym wpisem trafia na początek, gdy wtyczka zmienia `Log_AddEntry` (`lib/journal.js`). Z `zMiscUtils` decyduje jej ustawienie.
- **Log:** `[bag] a plugin gives the hero ...` mówi, co wtyczka włożyła bohaterowi do plecaka, a `[fight] a blow of the hero lands ...`, że hak ciosu działa.
- Nowy test pilnuje, żeby żadna funkcja z odpowiedzią nie była na liście tych, które nic nie robią.

### 0.9.88: jeden ognik naraz

Wystarczy zip. Sprawdzone w testach i z prawdziwymi wtyczkami poza grą, w grze jeszcze nie.

- **Ognik z amuletu albo płomyk** (`Union_Ognik`), nigdy oba: przywołanie jednego odsyła drugiego. Przycisk „Przywołaj oba” z 0.9.87 zniknął.
- **Shift+F5** i komenda `ognik` przywołują tego, który był wybrany ostatnio (na początku ognika z amuletu, a bez amuletu płomyk).

### 0.9.87: ognik z amuletu przywoływany jak w `nb-wisp`, razem z płomykiem

Wystarczy zip. Sprawdzone w testach i z prawdziwą `UNION_ABI.DLL` poza grą, w grze jeszcze nie.

- **Zasady z moda `nb-wisp`** są teraz w module (`lib/summonedwisp.js`), więc osobny zip nie jest potrzebny: pierwszy świat po włączeniu gry jest bez
  ognika (także gdy ma go zapis), przywołany zostaje po wczytaniu i zmianie świata, wraca po śmierci i po przemianie bohatera, i zawsze jest tylko jeden.
- **Przywołanie**: Shift+F5 (albo klawisz `KEY_SUMMON_WISP` z ustawień wtyczki), zakładka *Ognik* w menu modów, strona wtyczki w *Pluginy*, komenda `ognik`.
- **Dwa ogniki naraz**: gdy jest też `Union_Ognik` (płomyk), skrót i komenda przywołują i odsyłają oba. Każdy ma też własny przełącznik.

### APK: litery na klawiaturze w ekwipunku

Potrzebny jest nowy APK (`common/utils/androidinput.cpp`), moduł zostaje w wersji 0.9.86. Sprawdzone w testach, w grze jeszcze nie.

- **Szukanie w `Union_Adv_Inventory`**: klawisze ekranowej klawiatury miały ikonę „użyj” zamiast liter, bo gra rysowała je jak przyciski ekwipunku.
  Teraz wyglądają tak samo jak w menu. Bez wtyczki ekwipunek nie ma szukania, więc podstawka się nie zmienia.
- **Budowanie APK**: 0.9.86 nie kompilowało się (`modeffects.cpp`: brak nagłówka `npc.h`), poprawione.

### 0.9.86: 0.9.85 zgodnie z zasadami gałęzi

Wystarczy zip, a dla wyglądu hełmu i trofeum potrzebny jest nowy APK.

- **Zatrzymanie Uniona** zdejmuje z modeli to, co mod na nich pokazał (`npc.setDecor` należy do moda, jak jego efekty), a ognik nie zostaje pod kontrolą moda.
- **Bez nazw z wtyczek**: zmiana świata idzie tylko przez funkcję silnika `oCGame::TriggerChangeLevel`, a „założone” (trofea ze skryptów) moduł
  rozpoznaje po fladze `ITEM_ACTIVE` w obiekcie przedmiotu, którą zmieniła dowolna funkcja wtyczki.
- **Ognik** działa tylko w modyfikacji, której skrypty mają talenty `WISPSKILL`. Ognika z podstawki (Noc Kruka) dalej prowadzą jej skrypty.
- Rzeczy, które wtyczka zawiesza na bohaterze w trakcie wczytywania zapisu (`oCNpc::PutInSlot`), pojawiają się po wejściu do świata.

### 0.9.85: teleport do innego świata, korony i trofea, miejsca przycisków, ognik zbiera

Teleport, zakładanie, przyciski i ognik: wystarczy zip. Korona na głowie i trofeum przy pasie są **widoczne** dopiero z nowym APK (mały most `npc.setDecor`).

- **Teleport do innego świata**: runy i kamienie wołają `Wld_ChangeLevel_AB`, a wtyczka `oCGame::TriggerChangeLevel`, na które moduł nie odpowiadał. Teraz
  gra zmienia świat. Teleport w tym samym świecie (`AI_Teleport`): gdy hak `oCNpc::BeamTo` nie przeniesie postaci, robi to gra.
- **Hełmy i korony** (zbroja z `WEAR_HEAD`): mają własne miejsce, zbroja zostaje na bohaterze. Działają skrypty przedmiotu, ochrona i premie (`CHANGE_ATR`, np. mana).
- **Trofea i artefakty**: przedmioty magiczne z `ON_EQUIP`, dla których gra nie miała miejsca. Jedno trofeum naraz. Rzeczy z własną funkcją (`USE_...`) dają się użyć.
  Założone są zaznaczone w ekwipunku i zapisują się w zapisie gry.
- **Przyciski** COMBO, strzały i bełty, stwory, bieg: są teraz w edytorze *Układ przycisków*. Wcześniej w pauzie znikały, więc nie było czego przesunąć.
- **Ognik wędrujący** (`WISP_DETECTOR`): lata po przedmioty i przynosi je według umiejętności `WISPSKILL0..9`, zasady z gałęzi `touch-ui` (`lib/summonedwisp.js`).
  Płomyk z `Union_Ognik` nie zbierał, gdy bohater był w gildii ponad 16.
- **Funkcje wtyczki wołane przy wczytywaniu**, zanim jest bohater (`Ext_PutInSlot`, `RX_DamageCalcRunes`, `Mdl_RemoveOverlayMds_NoUpdate`), nie wyłączają się już na całą grę.

### 0.9.84: chodzenie z łukiem, jeden przewrót, znaczki przedmiotów

Potrzebny jest nowy APK. Cała logika jest w JS, w C++ są tylko małe mostki.

- **Łuk i kusza**: gdy wtyczka ma własne celowanie, bohater celuje kamerą, z celownikiem z jej ustawień (obrazek i wielkość), i może chodzić
  z naciągniętą cięciwą w ośmiu kierunkach. Automatyczne celowanie włącza się w ustawieniach wtyczki (`[AST] AutoAIM`).
- **Akrobatyka**: jedno naciśnięcie kroku w bok to jeden przewrót, długi na 2,75 m, a nie seria przewrotów po 4 m.
- **Trafienia czarów**: wtyczka decyduje, czy czar w ogóle działa na trafioną postać (`oCVisualFX::ProcessCollision`).
- **Cel bohatera**: wtyczka może pominąć postać przy wyborze celu (`oCNpc::FocusCheck`).
- **Ekwipunek**: znaczki przedmiotów z obrazków modyfikacji: nieprzeczytany list, broń z zadania, rodzaj broni (gdy włączony w ustawieniach) i tło nowych rzeczy.

### 0.9.83: upadki i czas trwania efektów New Balance

Wystarczy zip.

- **Trucizny, podpalenie, krwawienie, wzmocnienia i czasy odnowienia** trwają tyle, ile powinny. Hak `oCNpc::ProcessNpc` działa u nas co 100 ms
  (bohater) albo co 300 ms (inni), a odejmował czas jednej klatki, więc efekty trwały kilka razy za długo. Tempo wytrzymałości się nie zmienia.
- **Upadek z wysokości** znów rani. Hak `oCNpc::CreateFallDamage` dostawał prędkość zamiast wysokości i jego obrażenia ginęły. Teraz dostaje
  wysokość w cm, wartości gildii ze skryptów (`Gil_Values`), a gra robi lądowanie. Liczy tylko głęboki upadek, jak oryginał.
- **Reakcja na obrażenia**: postać zraniona przez samą wtyczkę (czar, efekt) dostaje `PERC_ASSESSDAMAGE`, więc reaguje na atakującego.

### 0.9.82: bohater z gildii New Balance nie ślizga się

Wystarczy zip.

- **Gildie ludzi** są brane ze skryptów modyfikacji. New Balance ma ich 21, a silnik znał 16. Bohater z gildii 19 był dla gry potworem z zerowymi
  ustawieniami ruchu, więc zsuwał się z każdego podłoża. Teraz gildie 15–19 mają te same ustawienia co zwykły człowiek.
- **Zbroja przy imporcie zapisu z PC**: gdy gra tworzy bohatera, założone rzeczy zostają na nim. Wcześniej zamiana jednego amuletu na drugi zdejmowała zbroję.

### 0.9.81: COMBO trzyma krok w lewo przez 200 ms

Wystarczy zip (na apce z przyciskiem COMBO).

- **COMBO**: krok w lewo trwa 200 ms zamiast sekundy, potem cios i puszczenie obu przycisków.

### 0.9.80: COMBO trzyma krok w lewo przez sekundę

Wystarczy zip (na apce z przyciskiem COMBO).

- **COMBO**: jedno kliknięcie trzyma krok w lewo przez 1 sekundę, naciska cios i puszcza oba przyciski. Czasy są stałe, bez czekania na animację.

### 0.9.79: jedno kliknięcie COMBO to krok w lewo i cios

Wystarczy zip (na apce z przyciskiem COMBO).

- **COMBO** nie powtarza się już samo. Jedno kliknięcie: krok w lewo, a gdy bohater go zacznie, cios z tego kroku; potem oba przyciski są puszczone.
- Kliknięcie w trakcie zapamiętuje jeden następny raz. Gdy poprzedni cios jeszcze trwa, krok czeka na jego koniec.
- W logu jest linijka `[button] the combo: …` z animacją kroku i ciosu.

### 0.9.78: bohater nazywa się "player"

Wystarczy zip.

- **Nazwa bohatera**: New Balance daje mu pustą nazwę, więc w logu nie było widać, o kogo chodzi. Teraz skrypty, wtyczki i log widzą `player`.
  Bohater, który ma nazwę (podstawka, inne modyfikacje), zachowuje swoją.

### 0.9.77: combo klika oba przyciski naraz

Wystarczy zip (na apce z przyciskiem COMBO).

- **COMBO** naciska krok w lewo i atak jednocześnie co pół sekundy i oba puszcza, więc pozycja bohatera wraca do normy przed następnym ciosem.
  Wcześniej krok w lewo był trzymany cały czas.

### 0.9.76: wrogowie z New Balance atakują sami

Wystarczy zip. Sprawdzone w testach, w grze jeszcze nie.

- **Nastawienie postaci**: skrypty New Balance ustawiają prawie każdemu człowiekowi "neutralny" już przy tworzeniu. Oryginalny silnik zaraz potem
  daje postaci nastawienie jej gildii (`oCNpc::InitByScript`), OpenGothic zostawiał "neutralny". Bandyci, poszukiwacze i bossowie (Im'Arah) nie
  atakowali więc, dopóki bohater ich nie uderzył. Teraz jest jak w oryginale (`lib/attitudes.js`).
- **Stare zapisy** są poprawiane raz, przy pierwszym wejściu do każdego świata. Nastawienia nadane przez zadania w nowych zapisach zostają.
- Im'Arah poza Doliną Adanosa czeka na pierwszy cios: tak chce skrypt modyfikacji (`AIV_ENEMYOVERRIDE`).

### 0.9.75: boss teleportuje się obok gracza, przycisk combo

Teleport: wystarczy zip. Przycisk combo potrzebuje nowej apki (`input.hold`). Sprawdzone w testach i na wtyczce New Balance poza grą, w grze
jeszcze nie.

- **Krótki teleport bossa maga** (co kilka sekund, gdy widzi bohatera) nie działał nigdy. Silnik ma dwie funkcje `TraceRayNearestHit`: z listą
  rzeczy do pominięcia i z jedną rzeczą. Druga odpowiadała zawsze "nic nie ma", a rogi trójkąta podłogi były w odwrotnej kolejności, więc
  podłoga wyglądała dla wtyczki jak sufit. Wtyczka nie znajdowała miejsca, a część ataków (pioruny) trafiała w punkt 0,0,0 świata.
- **Podpalenie i krwawienie** od wtyczki wyłączały się w trakcie walki (`UNION_ABI.DLL+0x1885F0`): brakowało `oCAniCtrl_Human::IsJumpStanding`.
- **Przycisk COMBO** (z bronią w ręku): trzyma krok w lewo i co pół sekundy zadaje cios. Drugie dotknięcie, schowanie broni, śmierć i każde okno
  go kończą. Można go wyłączyć w ustawieniach moda. Nowe API: `input.hold(control, on)`.

### 0.9.74: runy dają się założyć, spokojniejsze statystyki

Wystarczy zip. Sprawdzone w testach i na wtyczce New Balance poza grą, w grze jeszcze nie.

- **Nie dało się założyć runy** (`oCNpc::Equip`), niezależnie od kręgu magii. New Balance zakłada runy i zwoje samo, przez księgę czarów starego
  silnika, której tu nie ma: zaznaczało runę u siebie, a gra nic nie robiła. Teraz gra robi to samo co wtyczka. Tak samo było z amuletami i
  pasami, one też się zakładają i zdejmują.
- **Przewijanie statystyk:** tekst przesuwa się o 1/6 drogi palca, także po szybkim machnięciu. Zmiana z 0.9.68 dotyczyła tylko okien z myszką,
  statystyk nie objęła.

### 0.9.73: bossowie: teleport, lecące pociski i muzyka

Muzyka bossa potrzebuje nowego APK, reszta działa po wgraniu samego zipa. Sprawdzone w testach i na wtyczce New Balance poza grą, w grze
jeszcze nie.

- **Boss nie teleportował się na krótki dystans.** Wtyczka pomijała postacie, bo w naszym obiekcie wyglądały na uśpione. Do tego jej promienie,
  którymi szuka wolnego miejsca, nic nie zwracały, a zmiana pozycji nie trafiała do gry. Teraz boss znika i pojawia się w miejscu, które
  wybrała wtyczka (`lib/things.js`, `lib/objects.js`).
- **Nie było widać czaru lecącego w bohatera.** Zwykły strzał maga: haki dostawały 0 zużytej many i nic nie strzelały (`lib/spells.js`).
  Ataki specjalne: pociski wtyczki naprawdę lecą, zatrzymują się na ścianach i ranią przez te same haki obrażeń co ciosy
  (`lib/flights.js`), np. wachlarz 23 ognistych pocisków.
- **Muzyka bossa** (`lib/shots.js`, `lib/options.js`): funkcja wtyczki kończyła się błędem przy pytaniu o długość utworu. Teraz muzyka strefy
  cichnie, gra utwór bossa, a gdy bohater odejdzie albo utwór się skończy, wraca muzyka strefy. Ustawienie muzyki gracza zostaje bez zmian.
- **Nowe dla modów (cienkie mosty):** `effects.info`, `effects.play`, `effects.silence`, `effects.music`, a `effects.sound(nazwa)` podaje długość.

### 0.9.72: czary przy New Balance i trolle rzucające kamieniami

Potrzebne jest nowe APK. Sprawdzone w testach i na wtyczce New Balance poza grą, w grze jeszcze nie.

- **Nikt nie mógł rzucić czaru** (`oCSpell::Invest`, `oCSpell::Cast`): boss mag stał i nic nie robił, bohater miał to samo. Haki New Balance
  same wykonują całą pracę czaru, a nasz obiekt czaru nie miał efektu, więc od razu się poddawały i gra słyszała „brak many”. Teraz obiekt
  jest pełny, a odpowiedź haka trafia do gry (`lib/spells.js`). Czary ładowane biorą tyle many na krok, ile chce wtyczka.
- **Trolle rzucają kamieniami** (`Fighting`, `DoAniEvents`): z ponad 8 metrów troll bierze zamach, a kamień leci łukiem, rani, odbija się od
  ziemi i się toczy. Lot, trafienie i obrażenia liczy sama wtyczka, gra tylko pokazuje kamień (`lib/things.js`, `lib/life.js`).
- **Czego przy trollu brakuje:** kamienia nie widać w ręce przed rzutem, a rzut goblinem to na razie sama animacja.
- **Nowe dla modów:** `effects.mesh`, `effects.place`, `world.ray` i miejsca `oCNpc::Fighting` oraz `zCModel::DoAniEvents`.
- **Zostawione:** `zCEventManager::OnMessage`. Blokada poleceń trwa tam przez kilka etapów jednej sekwencji, a przerwana sekwencja zostawiłaby
  postać zamrożoną.

### 0.9.71: stany SI i życie postaci

Potrzebne jest nowe APK: w C++ doszło pięć miejsc, które pytają haki. Cała obsługa jest w JavaScripcie (`lib/life.js`). Sprawdzone w testach i na
wtyczce New Balance poza grą, w grze jeszcze nie.

- **Rytm zajęć jak na PC** (`DoAIState`): New Balance wykonuje pętlę większości zajęć co 500–900 ms. U nas po przyspieszeniu z 0.9.67 szła co
  100 ms, więc losowe gesty i odzywki wypadały częściej niż na PC. Teraz rytm wyznacza wtyczka, a nowy stan zaczyna z czystym licznikiem.
- **Cios nie zawsze przerywa** (`Interrupt`): przeciwnik w ataku specjalnym (np. boss) kończy go mimo trafienia. Pozostali reagują jak dotąd.
- **Muzyka walki** (`GetEnemyThreat`): liczy się wróg w pobliżu, który atakuje bohatera. W miejscach o nazwie `WALD` gra muzyka zagrożenia.
- **Zwłoki** (`CheckInsertNpc`, `UseDeadNpcRoutinePos`): ciała, które mod chce zachować, nie znikają po śnie ani po zmianie świata, a ciała do
  wskrzeszenia zostają tam, gdzie postać zginęła.
- **Rozliczona cała grupa 13 funkcji:** 5 działa, 6 nic by nie dało (gra robi to samo), zostały 2: rzucanie kamieniami przez trolle (`Fighting`)
  i blokada poleceń postaci (`zCEventManager::OnMessage`).

### 0.9.70: rozmowa znowu się zaczyna

Zip wystarcza na obecnym APK. Sprawdzone w testach, w grze jeszcze nie.

- **Xardas nie zagadywał na początku nowej gry.** Od 0.9.67 pętle stanów postaci działają 10 razy na sekundę. Rozkaz nowego stanu
  (`AI_StartState`, także rozmowa) przepuszcza przed siebie pętlę rutyny, a ta za każdym razem coś dokłada, więc rozkaz mógł czekać bez
  końca. Z tego samego powodu Cavalorn odpowiadał dopiero po kilku kliknięciach.
- **Zip:** w APK od 0.9.67 do 0.9.69 pętle wracają do dawnego tempa (`lib/looptime.js`).
- **Nowe APK:** rozkaz czeka za pętlą najwyżej raz, a szybkie pętle zostają (`common/world/objects/npc.cpp`).

### 0.9.69: małe haki zasad gry

Potrzebne jest nowe APK: w C++ doszło pięć miejsc, które pytają haki, a cała obsługa jest w JavaScripcie. Sprawdzone w testach i na wtyczce New
Balance poza grą, w grze jeszcze nie.

- **Pajęczyna.** Postać, którą złapała sieć pająka, nie obraca się i nie idzie, dopóki sieć nie puści (`oCAniCtrl_Human::TurnDegrees`,
  `oCNpc::EV_RobustTrace`, `oCNpc::RbtGotoFollowPosition`). Dotyczy postaci, którymi steruje gra. Bohatera to miejsce jeszcze nie trzyma.
- **Łowiectwo.** Skóra zabrana z ciała zwierzęcia liczy się do umiejętności, raz z jednego ciała (`oCNpc::PutInInv`). New Balance liczy to
  tylko w swoim trybie z `IsFullSnc = 1`.
- **Koniec przemiany w zwierzę.** Hak `oCSpell::EndTimedEffect`: bohater zostaje tam, gdzie było zwierzę, ma co najmniej 1 punkt życia, a
  zmienna `HeroTransScroll` wraca do zera.
- **Spis haków** w Onion.md: 98 z 241 funkcji działa, 68 zostało do zrobienia.

### 0.9.68: walka na zboczu, postać, która stoi w walce, i hak całego ciosu

Zip wystarcza na przewijanie, zasięg ciosu i nowe rozkazy w walce. Hak `oCNpc::OnDamage` i ruchy bez animacji wymagają nowego APK. Sprawdzone
w testach i na wtyczce New Balance poza grą, w grze jeszcze nie.

- **Zasięg ciosu na zboczu.** Oryginał mierzy drogę ciosu po ziemi, a różnicę wysokości sprawdza osobno (`oCNpc::IsSameHeight`). Gra liczyła
  jedno i drugie razem, więc człowiek i goblin na pochyłym terenie mogli stać obok siebie i żaden nie sięgał.
- **Postać, która stoi w walce i nic nie robi** (Cavalorn): po 4 sekundach bez ruchu i ciosu dostaje nowe rozkazy, a log pisze, co ją
  zatrzymało: cel, odległość, wysokość, zasięg, animacje i ostatni ruch (`lib/standoff.js`, wyłącza to `[Union] bNewOrders=0`).
- Zasłona i odskok postaci, której model nie ma takiej animacji, kończą się od razu. Wcześniej postać czekała na nie bez końca.
- **Cały cios** (`oCNpc::OnDamage`): haki wtyczek działają teraz przed ciosem i po nim. New Balance ma tam uniki, ochronę przyjaciół, wrogość
  obozu, nagrody za zabicie i zasady bossów. Wcześniej wtyczka mogła tylko powiedzieć "nie" przed ciosem.
- `oCNpc::IsInFightFocus`: wtyczka dostaje prawdziwą odpowiedź, gdy pyta, czy cel jest przed postacią.
- **Przewijanie okien wtyczek** jest o połowę mniej czułe.

### 0.9.67: opisy w statystykach, walka i rutyny postaci

Wymaga nowego APK (miejsca walki, czas pętli stanów i odczyt pliku tłumaczeń są w C++, reszta to JavaScript). Sprawdzone w testach i na
wtyczce New Balance poza grą, w grze jeszcze nie.

- **Brakujące opisy i nagłówki w statystykach.** Wtyczka bierze je ze swojego pliku `System/AB_Translation.lbr`. Widziała, że plik jest, ale
  gra go nie dawała, więc tabela opisów była pusta. Teraz go dostaje. Porównywanie tekstów z tabelą przyspiesza jedna funkcja emulatora.
- **Opisy nie wchodzą na ramkę.** Kolumna opisów przesuwa się w stronę wartości, a bardzo długie napisy są mniejsze (`lib/textfit.js`).
  Komunikaty jeden pod drugim ("Nowy wpis w dzienniku!" i temat) nie nachodzą już na siebie.
- **Wybór ruchu w walce** (`oCNpc::FindNextFightAction`): wtyczka może zmienić ruch przeciwnika, np. mniej się zasłania na wyższym poziomie
  trudności albo atakuje, gdy stoisz tyłem.
- **Kombinacje ciosów** (`oCNpc::FightAttackMelee`): serie bossów New Balance i chwiejna walka pijanych. Wtyczka podaje kolejne ciosy, gra je
  wykonuje.
- **Rutyny:** pętla stanu postaci w pobliżu bohatera (`ZS_..._Loop`) działa z wtyczkami 10 razy na sekundę, a nie raz na sekundę lub rzadziej.
  W oryginale działa w każdej klatce. Ustawia to `world.setLoopTime`, bez Uniona nic się nie zmienia.
- Postać, która nie może dojść do łóżka czy ławki, pytała wtyczki w każdej próbie (ok. 70 ms na sekundę). Teraz najwyżej raz na sekundę.

### 0.9.66: komunikaty na ekranie i widoczne statystyki

Zip wystarcza na statystyki i na większość komunikatów. Komunikaty w trakcie rozmowy wymagają nowego APK. Sprawdzone w testach i na wtyczce
New Balance poza grą, w grze jeszcze nie.

- Napisy pierwszej strony statystyk miały kolor zupełnie przezroczysty: nazwane kolory silnika (`GFX_WHITE` i 40 innych) były zerami, bo
  nadaje je kod gry, który u nas nie działa. Teraz wpisuje je `lib/colors.js`, dla obu części Gothica.
- `AI_PrintClr` i `AI_PrintMiddle` ("brak strzał", "nie znasz tej umiejętności") nie pokazywały nic. Ich tekst (`zCView::Printwin`) jest teraz
  komunikatem gry.
- Misja zaczęta, ukończona i nieudana, doświadczenie, premie i otrzymane przedmioty: na telefonie to, co rysują wtyczki, znikało na czas rozmowy,
  a w rozmowach dostaje się je najczęściej. `screen.draw` ma znacznik `talk: true`, z nim rzecz widać też w rozmowie i w scence.

### 0.9.65: napisy w oknie statystyk mieszczą się w ramce

Sam zip, na programie z 0.9.64. Sprawdzone w testach, w grze jeszcze nie.

- Napis wtyczki, który zaczynałby się przed lewą krawędzią jej okna ("Szansa na dodatkowe krwawienie:"), jest mniejszy i kończy się tam, gdzie
  chce wtyczka.
- Log zapisuje raz dla każdej zakładki, co wtyczka na niej rysuje. Pierwsza zakładka była w grze pusta, przyczyna jeszcze nieznana.

### 0.9.64: strony ustawień rysuje JavaScript

Wymaga nowego APK (zdarzenie `menu:paint`). Sprawdzone w testach i na podglądzie poza grą, w grze jeszcze nie.

- Układ stron z długimi nazwami (nowa gra New Balance) jest teraz w `lib/menupage.js`. Z C++ zniknęło całe jego rysowanie: został tylko
  ogólny mostek, który podaje modom wiersze strony i maluje to, co mod odda. Dalsze zmiany wyglądu nie wymagają już nowego APK.
- `screen.draw` umie narysować jednolity prostokąt (`fill`).

### 0.9.63: ustawienia nowej gry i okno statystyk pod palcem

Wymaga nowego APK (nowe zdarzenie `menu:open` i układ strony ustawień są w C++), reszta to JavaScript. Sprawdzone w testach, a okno
i poziom trudności także w emulatorze z prawdziwą wtyczką. W grze jeszcze nie, APK nie był jeszcze zbudowany.

- Okno statystyk New Balance (pięć tarcz) otwiera przycisk postaci, w miejsce prawie pustego ekranu gry. Stuknięcie w tarczę albo
  przesunięcie palcem w bok zmienia zakładkę, przesunięcie w górę i w dół przewija tekst, „wstecz” zamyka okno. Otwiera się na tych
  warunkach, które ma sama wtyczka (np. bez broni w ręku). Gdy odmówi, następne naciśnięcie otwiera zwykły ekran gry.
- Poziom trudności nowej gry działa: wejście na stronę Gothic, Nightmare albo Nightmare+ zapisuje go tak jak na PC. Dotąd każda nowa gra
  była „Gothic”.
- To, co gracz zmieni w menu gry, jest ważniejsze od tego, co wtyczka zapisała wcześniej. Dotąd taka zmiana działała dopiero po
  ponownym uruchomieniu.
- Strony ustawień z długimi nazwami: przełączniki są przy prawej krawędzi, nazwa ma całe miejsce przed nimi i w razie potrzeby dwa
  wiersze. Strony, na których wszystko się mieści (także menu podstawowej gry), wyglądają jak dotąd.
- Wtyczki dostają prawdziwy rozmiar ekranu (`zVidResFullscreenX/Y`), więc ich okna mają właściwą wielkość.
- Naprawione: klawisz naciśnięty w menu głównym wyłączał klawisze wtyczki na całą sesję, a animacje bohatera szły przez chwilę z
  szybkością 0%.

### 0.9.62: wytrzymałość, jej pasek i szybkość animacji

Wytrzymałość i pasek działają z samym zipem (JavaScript). Szybkość animacji wymaga nowego APK, bo doszła mała funkcja w C++.
Sprawdzone w testach, w emulatorze z prawdziwą wtyczką i w grze: pasek, sprint i wolniejsze ciosy po spadku wytrzymałości do zera działają.

- Wytrzymałość New Balance: sprint, skok, ciosy i blok ją zużywają, chód i odpoczynek przywracają. Liczy ją sama wtyczka, dostała tylko
  prawdziwe numery animacji (dotąd były puste albo z błędnymi nazwami).
- Bez wytrzymałości bohater nie zada ciosu ani nie zablokuje. Pełne wyczerpanie kosztuje raz 5% zdrowia i na chwilę spowalnia ruchy.
- Pasek wytrzymałości z liczbami, nad paskiem doświadczenia. Przy zatruciu zmienia się w pasek trucizny. Kiedy jest widoczny, decydują
  skrypty moda. Pasek i liczby można wyłączyć w ustawieniach wtyczki `UNION_ABI.DLL` (Ustawienia, Pluginy).
- Szybkość animacji (nowe APK): zręczność i zmęczenie zmieniają szybkość ruchów postaci. Bez nowego APK ruchy mają zwykłą szybkość.
- Jeszcze nie działa: osobne przyspieszenie pojedynczych animacji (`fpsRate`), które mod daje niektórym broniom.

### 0.9.61: style walki bronią z New Balance

Bez nowego APK, sam JavaScript. Sprawdzone w testach i w emulatorze z prawdziwą wtyczką, w grze jeszcze nie.

- Ludzie i szkielety walczą stylami z moda (jednoręczna, dwuręczna, rapier, tarcza, włócznia, topór, dwie bronie). Wtyczka losuje styl na
  początku walki, zależnie od gildii i broni. Dotąd nie robiła tego nigdy, bo nie widziała, że postać walczy.
- Wtyczki widzą stan postaci (`ZS_ATTACK` i inne) oraz animację, którą postać właśnie gra. Wtyczka New Balance pyta o nią w ponad 100 miejscach.
- Wtyczki mogą puszczać animacje także po numerze, nie tylko po nazwie. W logu: `[ani] a plugin plays ...`, raz na każdą nazwę.
- Przed nałożeniem stylu zdejmowane są tylko te, które postać ma. Dotąd gra przy każdym czytała plik z dysku, co mogło dawać przycięcia.
- Jeszcze nie działa: szybkość ciosów bohatera zależna od statystyk i zmęczenia. Gra nie pozwala skryptom zmieniać szybkości animacji.

### 0.9.60: obrażenia zależą od siły i umiejętności

Bez nowego APK, sam JavaScript. Sprawdzone w testach i w emulatorze z prawdziwą wtyczką, w grze jeszcze nie.

- Wtyczka, która sama liczy obrażenia (New Balance), dostaje szansę trafienia postaci (umiejętności walki w procentach), rodzaj obrażeń,
  prawdziwą gildię i broń, którą zadano cios. Dotąd szansa trafienia wynosiła zawsze 0, więc każdy cios był słaby, bez względu na siłę.
- Cios, który nie trafi w szansę, dalej jest słaby: to zasada Gothic 2. Przy umiejętności 10% to większość ciosów.
- W logu przy ciosach bohatera: siła, zręczność i szansa trafienia (`[hit] ...; strength 81, dexterity 30, chance to hit 40 %`).
- Skrypty śmierci bossów (`AI_OnDead_...`): sprawdzone, wtyczka woła je sama, raz na śmierć. Nic nie trzeba było naprawiać. W logu widać
  każdą funkcję skryptów, którą woła wtyczka: `[script] a plugin calls AI_ONDEAD_...`.

### 0.9.59: przyciski na ekranie do biegu, przywołańców i strzał

Bez nowego APK, sam JavaScript. Sprawdzone w testach i w emulatorze z prawdziwą wtyczką, w grze jeszcze nie.

- Trzy przyciski na ekranie dotykowym, widoczne tylko wtedy, gdy mają co robić (w podstawce i w modach bez tych funkcji nie ma żadnego):
  - **BIEG**: włącza i wyłącza sprint moda, świeci się w trakcie.
  - **STWORY** (gdy masz przywołańców): atak na wybrany cel, tryb aktywny/pasywny, przywołanie do bohatera (co 30 s), odesłanie.
  - **STRZAŁY / BEŁTY** (gdy nosisz łuk albo kuszę): lista rodzajów z liczbą sztuk.
- Przyciski naciskają klawisze wtyczki, więc działają jej własne warunki. Gdy rozkaz dla stworów nie zadziała we wtyczce, wykonuje go moduł.
- Każdy przycisk można wyłączyć w ustawieniach wtyczki `UNION_ABI.DLL` (Ustawienia, Pluginy).
- Poprawka: wtyczki znają nazwy klawiszy (`LSHIFT + G`). Dotąd tabela nazw była pusta i żaden klawisz z ich ustawień nie działał, także na
  klawiaturze. Na telefonie klawisze, które wysyłają przyciski gry (np. skradanie to `C`), dalej nie uruchamiają funkcji wtyczek.

### 0.9.58: strzały, czary, przywołańce i cele wrogów

Potrzebny nowy APK (wszystkie sześć haków). Sprawdzone w testach i w emulatorze z prawdziwą wtyczką, w grze jeszcze nie.

- Strzały i bełty: haki `oCAIArrow::SetupAIVob` (lot), `CanThisCollideWith` (kogo mogą trafić) i `ReportCollisionToAI` (trafienie). W New Balance
  niektórzy bossowie strzelają prosto i szybciej, a wybuchowe bełty i strzały wybuchają i ranią postacie wokół.
- Czary: hak `oCVisualFX::CanThisCollideWith`. W New Balance czary postaci nie ranią jej sojuszników.
- Przywołańce: hak `oCSpawnManager::SummonNpc`. Cele wrogów: hak `oCNpc::GetNextEnemy`.
- Wtyczka może sama zadać obrażenia (`oCNpc::OnDamage`), np. w chwilę po wybuchu. Dotąd takie ciosy przepadały. W logu: `[hit] a plugin hits`.
- Efekty (`oCVisualFX`) i dźwięki tworzone przez wtyczki grają w grze, także w miejscu bez postaci. Dla modów: `effects.visual`.
- Poprawki: rozmiar i flagi klas wtyczek były zamienione miejscami.

### 0.9.57: parowanie i prawdziwe losowanie

Potrzebny nowy APK (parowanie i losowanie). Sprawdzone w testach i w emulatorze z prawdziwą wtyczką, w grze jeszcze nie.

- Losowanie wtyczek: funkcja `rand()` dawała za każdym razem tę samą liczbę (41), więc wszystkie szanse liczone nią przez wtyczki wychodziły zawsze
  tak samo. Winna była kopia odpowiedzi robiona przy każdym wywołaniu; teraz odpowiedź pamięta swój stan. `srand` też działa.
- Nowe haki: `oCAniCtrl_Human::CanParade` (czy blok albo odskok zatrzymuje cios) i `oCAniCtrl_Human::StartParadeEffects` (iskry i dźwięk bloku).
  Blok w pierwszej chwili animacji to idealne parowanie New Balance: wraca wytrzymałość, a kolejne pod rząd dają więcej.
- Wtyczki widzą podczas tych haków animacje, które obie postacie naprawdę grają.
- Cząsteczki tworzone przez wtyczki (np. iskry `DEFLECT_SPARKS`) pokazują się w grze, przy dłoni postaci. Ta część działa bez nowego APK.

### 0.9.56: długość broni i zasięg ciosów

Potrzebny nowy APK (zasięg i trzy nowe haki). Na starszym APK działa reszta. Sprawdzone w testach i w emulatorze z prawdziwą wtyczką, w grze
jeszcze nie.

- Zasięg ciosu przy włączonej wtyczce (Gothic 2) liczy się jak w oryginale: od środka atakującego do ciała celu, z długością broni albo pięści
  atakującego. Gra dodawała jeszcze `FIGHT_RANGE_BASE` celu, więc z wartościami New Balance ciosy sięgały za daleko. New Balance może ten zasięg
  zmienić: większy potwór sięga dalej. `[Union] bOriginalReach=0` przywraca liczenie gry. Bez wtyczek nic się nie zmienia.
- Haki wtyczek założone na wywołania funkcji, a nie na jej początek (`Hook_CallPatch` Uniona). Dotąd nie były widoczne, więc hak
  `oCNpc::AssessEnemy_S` z New Balance nigdy nie działał (poprawka opisu z 0.9.14, że New Balance go nie zahacza, była błędna).
- Nowe haki: `oCNpc::IsInFightFocus` (czy cel jest przed atakującym; New Balance daje szersze kąty dla dużych i małych potworów),
  `oCNpc::AssessPlayer_S`, `oCNpc::AssessBody_S`.
- Wtyczki dostają broń trzymaną w dłoni (`oCNpc::GetWeapon`), nazwę i wielkość modelu postaci oraz odpowiedź `oCNpc::IsInFightRange`.
- Śmierć zadana przez wtyczkę wykonuje się raz. W logu ta sama śmierć bohatera powtarzała się około 40 razy.
- W logu są linie `[range]`: kto kogo dosięga, czym i z jakiej odległości.

### 0.9.55: ciosy potworów ranią bohatera

Samo JS, bez nowego APK. Sprawdzone w testach i w emulatorze z prawdziwą wtyczką, w grze jeszcze nie.

- New Balance liczy obrażenia sama i sama powala albo zabija (`oCNpc::DropUnconscious`, `DoDie`, stan `ZS_Unconscious`). Gra dostawała tylko
  liczbę punktów życia. Bohater zaczyna z 10 punktami, więc pierwszy cios wilka go powalał, a w grze stał dalej z 1 punktem i kolejne ciosy nic
  nie zmieniały. Teraz gra naprawdę powala albo zabija postać, także ludzi pobitych przez bohatera.
- Po ciosie policzonym przez wtyczkę gra pokazuje trafienie (zachwianie, krew, dźwięk, okrzyk), a życia nie zabiera drugi raz.
- Kierunek, w którym patrzy postać, był dla wtyczek odbity (oś X zamiast Z). Kąty liczone przez wtyczki są teraz takie jak w grze.
- Hak `oCNpc::EV_AttackForward` nie wyłącza się po błędzie `wrong read at 0x34` (`IsInCombo`, `IsInPostHit` mają odpowiedź).
- Nowe odpowiedzi silnika: `SetHeadingYWorld`, `SetHeadingWorld`, `SetHeadingAtWorld` (obrót potworów i ludzi, nie bohatera),
  `AssessDefeat_S`, `StartAIState` dla śmierci i nokautu. Kilka funkcji, które gra robi sama, nie zgłasza się już w logu.
- W logu są linie `[hit]`: kto kogo trafił i ile życia było przed ciosem i po nim.

### 0.9.54: wilki i inne potwory z New Balance walczą

Samo JS, bez nowego APK. W grze jeszcze niesprawdzone.

- Potwory zaczynają w New Balance z podniesionymi łapami (`Npc_SetToFistMode`), a ich pierwszy stan (`ZS_MM_AllScheduler`) zaczyna się od
  `AI_RemoveWeapon`. Zwierzę nie ma animacji chowania łap, więc OpenGothic czekał na nią bez końca: stan wilka się nie zaczynał, wilk nic
  nie widział i nie oddawał ciosów. Teraz potwór opuszcza łapy od razu, jak w oryginale (`lib/beasts.js`). Działa też w starych zapisach.
- Hak `EV_RemoveWeapon` nie jest już pytany bez przerwy dla każdego stojącego tak zwierzęcia (do 219 ms na 5 s w jednym z logów).
- W logu są linie `[monster]`: kto ma cel i kto atakuje, w jakim stanie i z jaką bronią.
- Nowe odpowiedzi silnika dla wtyczek: `oCNpc::CanSee`, `StandUp`, `CreatePassivePerception`, `SetTalentValue`, `HasInHand`, `Equip`,
  `EquipItem`, `EquipWeapon`, `EquipArmor`, `UnequipItem`, `oCAniCtrl_Human::IsStanding`, `GetWeaponString` oraz `SummonNpc`, `SpawnNpc`
  i `DeleteNpc` menedżera postaci (przywołania). Zbroi bohatera wtyczka tą drogą nie zdejmie.
- `lib/scriptcalls.js`: małe funkcje Daedalusa, przez które JS woła funkcje gry dostępne tylko dla skryptów.

### 0.9.53: obrazki w oknie alchemii i run

Samo JS. Obrazki wymagają APK z 0.9.51 lub nowszego.

- Obrazki przedmiotów w oknach New Balance: moduł nie przekazywał dalej, że aplikacja umie je rysować (`screen.models`), więc puste
  miejsca zostawały także w nowym APK.
- Hak `oCMobInter::CanChangeState` (stoły, skrzynie) oraz haki `EV_AttackLeft`, `EV_AttackRight` i `EV_Parade` nie wyłączają się po
  pierwszym użyciu: `oCMOB::GetModel` i `oCAniCtrl_Human::StopTurnAnis` mają odpowiedź.
- Duże grafiki okien wtyczek są czytane w tle (`screen.preload`), zanim zostaną narysowane pierwszy raz.
- Przycięcie po wczytaniu świata (około 1,3 s): hak `RemoveOverlay` działa dla bohatera, a dla innych postaci tylko w pobliżu
  i w czasie przeznaczonym na klatkę.

### 0.9.52: trucizny, podpalenie i zamrożenie z New Balance

Samo JS, bez nowego APK.

- Hak `oCNpc::ProcessNpc`: w oryginale działa dla każdej postaci w każdej klatce i tam New Balance liczy trucizny, krwawienie, podpalenie,
  zamrożenie, ogłuszenie i regenerację. Teraz wtyczki są pytane po kolei: bohater co 100 ms, żywe postacie w pobliżu co 300 ms, najwyżej
  około 4 ms w klatce. `[Union] iProcessNpcMs` zmienia czas dla bohatera, 0 wyłącza hak.
- Efekty wtyczek na postaciach (`oCVisualFX::CreateAndPlay`) odtwarza gra przez `Wld_PlayEffect`.
- Animacje, które wtyczka wysyła postaci (`zCEventManager::OnMessage` z `EV_PLAYANI`), są odtwarzane.
- Odpowiedzi dla `zCVob::GetTrafoModelNodeToWorld` i kopiowania `oSDamageDescriptor`.
- Jeszcze nie działa: spowolnienie samych animacji przez zamrożenie (prędkość modelu wymaga nowego APK).

### 0.9.51: nazwy i obrazki przedmiotów w oknach New Balance

- Nazwy: pola klas skryptów (`C_ITEM.NAME`, `C_NPC.ID`...) mają po wczytaniu gry miejsca z klas OpenGothic, a nie z oryginalnego silnika.
  Dane przedmiotu trafiały więc w złe miejsca pamięci wtyczki: przepisy nie miały nazw ani opisów, a przy stole runicznym wtyczka
  czytała zły adres i okno znikało. Teraz miejsca liczy `lib/members.js`, jak kompilator Gothica. To samo dostaje
  `zCParser::GetSymbol` dla pól klas.
- Obrazki: `oCItem::RenderItem` rysuje przedmiot w oknie wtyczki. **Potrzebne nowe APK**: `screen.draw` przyjmuje `{model, ...}`,
  przedmiot narysowany jak w plecaku (`screen.models` mówi, że aplikacja to umie). W starszym APK okno działa bez obrazków.
- Haki `InterruptInteraction` (łóżko) i `StopInteraction` (drzwi) nie wyłączają się: funkcje obiektów `oCMobInter::Reset`,
  `oCMobDoor::GetScemeName` i podobne mają odpowiedź. Hak `RemoveOverlay` czeka, aż po wczytaniu świata jest bohater.

### 0.9.50: zapis gry i zakładki rzemiosła w New Balance

- Zapis: hak `CGameManager::Write_Savegame` pyta silnik `CGameManager::MenuEnabled(int&)`, czy gra trwa. Odpowiedź nie wpisywała nic do
  podanego miejsca, więc wtyczka zawsze odmawiała. Teraz wpisuje. Przed zapisem wtyczki dostają też `Escape`, jak przy otwarciu menu na
  komputerze: wtedy skrypty sprawdzają, czy wolno zapisać (`RX_CheckCanSavePlace`).
- `zCInput::GetState` dostaje numer akcji gry (`GAME_*`), a nie klawisza. 1 to krok w lewo, a nie Escape.
- Zapis gracza zostaje wykonany także wtedy, gdy wtyczka odmówi. Ustawienie `[Union] bPluginMayStopSaving` = 1 w zakładce Union daje
  ostatnie słowo wtyczce, jak na komputerze. Pozycji „Zapisz grę” wtyczka już nie ukrywa (`[AST] bCanSaveGame`).
- Rzemiosło: `dynamic_cast` do typów silnika zawsze dawał 0, bo SDK Uniona ma je w przestrzeni nazw (`oCItem@Gothic_II_Addon`), a program
  gry nie. Teraz nazwy we wtyczce są takie jak w grze (`lib/types.js`). Zakładka z recepturami dostaje więc prawdziwe przedmioty.
- Gdy okno pokazuje naraz dużo nowych przedmiotów, część dostaje dane w następnych klatkach. Długa klatka wyłączała całe okno.

## 26.12.2026

### 0.9.49: panel rzemiosła i strona ustawień New Balance

- Rzemiosło: po kliknięciu wtyczka tworzy przedmiot z receptury (`oCWorld::CreateVob`), żeby pokazać jego opis. Dostawała 0, czytała
  z pustego adresu i cały jej panel był wyłączany. Teraz dostaje przedmiot z danymi ze skryptów (`lib/itemdata.js`), tak samo
  `oCItem::InitByScript` i `oCObjectFactory::CreateItem`.
- Ustawienia: strona „Ustawienia gry” jest w MENU.DAT pusta, bo na komputerze wtyczka rysuje na niej własne okno. Teraz ustawienia
  pokazuje strona moda (`lib/gamesettings.js`): te same grupy i klucze, nazwy i opisy ze skryptów gry.
- Nowe APK: `menu.page` z polem `replaces` otwiera stronę moda zamiast pustego menu, a „Sterowanie dodatkowe” pokazuje klawisze
  zamiast strzałki. W starszym APK strona jest osobną pozycją „Ustawienia moda”.

### 0.9.48: zbroja bohatera i dotyk w oknach rzemiosła

- Zbroja: wtyczka New Balance zakłada `ITAR_HER_M` i od razu woła `RX_ApplyHeroHead` (nowa głowa), a ta `Mdl_SetVisualBody(..., NO_ARMOR)`.
  OpenGothic zdejmuje wtedy zbroję. Ochrona z 0.9.47 gubiła jej nazwę: hak `oCNpc::RemoveItemEffects` działa w środku
  `oCNpc::UnequipItem`, gdy miejsce na zbroję jest już puste. Teraz puste miejsce nie kasuje nazwy (`lib/armor.js`, z testem).
- Dotyk: okna rzemiosła czytają miejsce kliknięcia tylko ze swojego kursora, a ten jest przy `[AST] bToggleCraftMouse = 1`. Na ekranie
  dotykowym Union daje 1 także wtedy, gdy w Gothic.ini jest 0. Wybór w zakładce Union jest ważniejszy.
- Log: skąd jest ustawienie myszy (zakładka Union, Gothic.ini, ekran dotykowy) i czy gra nie dała założyć zbroi z powrotem.

### 0.9.47: ustawienia wtyczek i zbroja po głowie New Balance

- Zakładka Union pokazywała wartość domyślną wtyczki, nie tę, którą wtyczka czyta. New Balance czytał `[AST] bToggleCraftMouse = 0`
  z Gothic.ini, a zakładka pokazywała 1, więc kursor menu rzemiosła był wyłączony i dotyk nic nie wybierał. Teraz zakładka pokazuje
  prawdziwą wartość, a wybór gracza jest zapisywany także wtedy, gdy jest równy domyślnemu (inaczej wygrywałby plik).
- Zbroja: Xardas zdejmuje starą zbroję i zakłada `ITAR_HER_M`, a w tej samej klatce skrypt nowej głowy wywołuje
  `Mdl_SetVisualBody(..., NO_ARMOR)`, które w OpenGothic zdejmuje zbroję. Ochrona zakładała zbroję z początku klatki (już zdjętą).
  Teraz bierze tę, którą bohater miał przed skryptem (haki bohatera w tej klatce ją zapamiętują).

### 0.9.46: log zbroi i kursora wtyczki

- Bohater dalej traci zbroję: gra zakłada `ITAR_HER_M` i zaraz ją zdejmuje. Log podaje teraz każde `oCNpc::Equip` wtyczki
  dla bohatera (co wtyczka widzi, co bohater nosi, co zrobiono) i każdą zmianę zbroi bohatera.
- Przy stole sterowanie już znika, ale dotyk nic nie wybiera: menu New Balance czyta miejsce kliknięcia ze swojego kursora,
  a ten się nie pokazuje. Log podaje okna z kursorem wtyczki (na ekranie, nigdzie, zamknięte) i ustawienia myszy wtyczek
  (`[AST] bToggleCraftMouse`).

### 0.9.45 + APK: zbroja zostaje na bohaterze, sterowanie znika przy stole alchemicznym

- Zbroja: oryginalny `oCNpc::Equip` zdejmuje przedmiot, który jest aktywny, a zakłada nieaktywny. W 0.9.44 przedmiot
  z wiadomości `EV_EquipItem` nigdy nie był aktywny, więc hak New Balance wołał `Equip` drugi raz i zbroja spadała.
  Teraz przedmiot jest aktywny, gdy postać go nosi, a `Equip` nic nie robi, gdy gra już zrobiła to, czego chce wtyczka.
- Haki mobsi: `oCMobInter::GetScemeName` (schemat moba) i `oCMobInter::GetTransitionNames` (nazwy animacji zmiany stanu,
  jak w oryginale). Bez nich haki `CanChangeState` i `StopInteraction` się wyłączały.
- `oCNpc::InMobInteraction` mówi prawdę: gra podaje schemat moba postaci (C++: `compatibilityState.mob`, nowy APK).
- Duże okno wtyczki, gdy bohater używa moba (alchemia, stół runiczny), chowa sterowanie OpenGothic: palec jest myszą,
  „wstecz” to Escape. Okno New Balance nie pokazuje kursora Windows, więc stara reguła go nie widziała.
- Log: gdy bohater używa moba, log podaje duże obrazki wtyczek i to, czy wtyczka ma kursor.

### 0.9.44: haki mobsi bez wyłączania, zbroja zostaje, okno alchemii bez sterowania

- Haki mobsi New Balance pytają grę o `oCMobInter::GetUseWithItem`, `IsInState` i `IsInteractingWith`. Tych funkcji nie było,
  więc haki `CanInteractWith`, `HasUseWithItem`, `CanChangeState` i `StopInteraction` się wyłączały. `lib/objects.js`
  odpowiada teraz: przedmiot potrzebny do moba (`useWithItem`), stan moba i „tak” dla postaci przy mobie.
- Bohater tracił zbroję: hak NB na `oCNpc::EV_EquipItem` zakłada zbroję sam przez `oCNpc::Equip`, a ta funkcja nic nie robiła.
  Teraz zakłada przedmiot postaci w grze.
- Okno alchemii NB wtyczka rysuje sama (`zCView::Blit`, kursor `AS_CRAFT_CURSOR.TGA`), bez wstawiania go na ekran. Teraz
  narysowany kursor albo duże okno w ostatniej klatce też włącza tryb okna: sterowanie OpenGothic znika, palec jest myszą.
- `zCInput::GetMousePos`: ruch palca to ruch myszy, więc kursor wtyczki idzie za palcem.

### 0.9.43: interakcja z mobami, `EV_EquipItem`, ustawienia wtyczek w menu gry

- Hak New Balance `oCMobInter::CanInteractWith` pyta też o `oCMobInter::GetFreePosition`, czyli wolne miejsce przy mobie.
  Tej funkcji nie było, więc dotyk interakcji nie działał przy żadnym mobie. Postacie dalej próbowały co klatkę, około
  4000 razy na 5 s. `lib/objects.js` odpowiada teraz: jest miejsce, a pozycją jest miejsce postaci.
- `oCNpc::EV_EquipItem`: hak czytał przedmiot z wiadomości, a tam był pusty adres, więc hak się wyłączał. Wiadomość ma
  teraz przedmiot o nazwie zbroi.
- Rozmowa: gdy hak `oCNpc::CanBeTalkedTo` mówi „nie”, log podaje postać i to, o co hak pytał grę.
- Ustawienia wtyczek (np. `[AST]` New Balance) trafiają do pliku ustawień gry, jak w oryginale: `zCOption` zapisuje wartość,
  której jeszcze nie ma. Menu opcji gry pokazuje je zamiast pustych pól. Wybór z zakładki Union też tam trafia.

### 0.9.42 + APK: klawiatura dla wtyczek Uniona, `oCGame::CallScriptStartup`

- Klawiatura, tylko w JS. Do tej pory wtyczki zawsze widziały puszczony klawisz, więc skróty New Balance nie działały:
  - `zCInput::KeyPressed` i `GetState` mówią, czy klawisz jest wciśnięty;
  - `KeyToggled` mówi, czy klawisz wciśnięto w tej klatce wtyczek.
  Klawisze gry są zamieniane na kody DirectInput (`DIK_*`) w `lib/pointer.js`.
- Haki `CGameManager::HandleEvent` i `oCGame::HandleEvent` dostają klawisz wciśnięty w świecie, w kolejności jak w
  oryginale. Klawisz, którego hak użył, nie trafia już do modów. Gra obsługuje klawisze jak dotąd.
- Nowe miejsce silnika `oCGame::CallScriptStartup`: skrypty `STARTUP_` świata przy pierwszym wejściu.
- Test `tests/js/union_keys.test.js`.

### 0.9.41 + APK: przedmioty w ręce, zakładanie przez AI, przerwanie moba, usuwanie postaci

- Nowe miejsca silnika (most):
  - `oCNpc::EV_InsertInteractItem`, `EV_ExchangeInteractItem`, `EV_DestroyInteractItem`: zdarzenia animacji, w których
    przedmiot trafia do ręki, zmienia się na inny albo znika, np. menzurka przy stole alchemicznym. Gra robi to, gdy hak wywoła
    oryginał;
  - `oCNpc::EV_EquipItem`: `AI_EquipArmor`, z nazwą zbroi jak w oryginale;
  - `oCMobInter::InterruptInteraction`: postać zdjęta z moba od razu (cios, teleport, scenka). Gra robi to i tak;
  - `oCSpawnManager::DeleteNpc`: postać znika ze świata. Gra robi to i tak.
- `lib/hooks.js`: wiadomość `oCMsgManipulate` ma też slot ręki; nowy obiekt `spawnManager` dla haków.
- Razem działa 75 z 308 haków `UNION_ABI`.

### 0.9.40: stół alchemiczny przyjmuje bohatera (`oCMobInter::IsAvailable`)

- Hak New Balance `oCMobInter::CanInteractWith` pyta silnik o `oCMobInter::IsAvailable`, czyli czy mob jest wolny. Tej
  funkcji nie było, więc hak zawsze mówił „nie”. Nikt nie mógł użyć stołu alchemicznego, a postacie ponawiały próbę w każdej
  klatce (4000 wywołań w 5 s, około 300 ms).
- `lib/objects.js` odpowiada teraz „wolny”. Gra pyta haki moba dopiero wtedy, gdy sama znalazła dla postaci wolne miejsce na
  nim albo gdy postać już go używa.

### 0.9.39 + APK: haki mobsi (stół alchemiczny i runiczny, skrzynie, zamki)

- Nowe miejsca silnika w `Interactive` (most):
  - `oCMobInter::CanInteractWith`: czy postać może użyć moba, z warunkami, kluczem, wytrychem i przedmiotem;
  - `StartInteraction`: postać podchodzi i zaczyna;
  - `StopInteraction`: koniec, gra robi go i tak;
  - `CallOnStateFunc`: funkcja stanu, np. `POTIONALCHEMY_S1`. Wywoływana też dla moba bez funkcji, jak w oryginale;
  - `CanChangeState`: zmiana stanu;
  - `HasUseWithItem`: przedmiot do użycia.
- Nowe miejsca w `PlayerControl` i `InventoryMenu`: `oCMobLockable::PickLock` (klawisz zamka) i `oCMobContainer::Open` (otwarcie
  skrzyni).
- `lib/hooks.js`: mob dla wtyczek to `oCMobInter` swojej klasy (`oCMobContainer`, `oCMobDoor`, `oCMobFire`...), z nazwą, nazwą
  fokusu, schematem (`LAB`, `RMAKER`), stanem, liczbą stanów, funkcjami, przedmiotem, kluczem i kodem zamka. Log mówi, co hak
  zrobił dla bohatera: „the hook of oCMobInter::CallOnStateFunc for the hero (LAB ...)”.
- `lib/sites.js`: adresy i układ klas mobów dla Gothica 1 i 2. `tools/union/hook_sites.py` zna już pola dopisane ręcznie
  (`oCInformationManager.Info`, `oCInfo.listChoices`), więc ponowne wygenerowanie ich nie gubi.

### 0.9.38 + APK: 10 nowych małych haków, lista wszystkich haków

- Onion.md, „Haki: co jest i co da się zbudować”: wszystkie 308 haków `UNION_ABI` w czterech grupach:
  - działa: 61;
  - małe, do zrobienia następne: ~35;
  - średnie, potrzebny nowy obiekt silnika: ~75;
  - wnętrze starego silnika, OpenGothic robi to inaczej: ~75.
- Nowe miejsca silnika (most) i wiersze w `lib/hooks.js`:
  - `oCNpc::CanBeTalkedTo`: rozmowa z postacią, „nie” haka jej nie zaczyna;
  - `oCNpc::OpenDeadNpc`: łupienie ciała;
  - `oCNpc::DoDropVob`: upuszczenie przedmiotu, „nie” haka zostawia go w ekwipunku;
  - `oCNpc::BeamTo`: teleport `AI_Teleport` (nazwa punktu);
  - `oCNpc::EquipBestWeapon`: `AI_EquipBestMeleeWeapon`/`RangedWeapon`;
  - `oCNpc::RemoveOverlay`: zdjęcie nakładki animacji;
  - `oCNpc::IsHuman`: pytanie;
  - `oCGame::Pause`/`Unpause`: menu, ekran rozdziału;
  - `oCGame::CloseLoadscreen`: koniec ekranu wczytywania.
- `lib/hooks.js`: funkcja, która w tej grze ma mniej argumentów (`oCGame::Pause` Gothica 1), dostaje tylko tyle, ile ma.
- `lib/sites.js`: adresy nowych funkcji dla Gothica 1 i 2 (z gothic-api), także w `tools/union/hook_sites.py`.

### 0.9.37 + APK: kamera scenek i rozmowy w JavaScripcie

- Silnik daje JS ogólny dostęp do kamery (`camera.state`, `camera.look`, `camera.lookAt`, `camera.space`, `camera.point`,
  docs/MODS.md). Sam nic nie zmienia w kamerze: bez moda, który ją ustawia, kamera jest jak w podstawce.
- `lib/camera.js` (tylko z wtyczkami Uniona):
  - **kamera sceny**, która krąży bez punktów celu (start New Balance, wieża Xardasa), patrzy w środek swojej drogi, a gdy
    bohater jest w środku tej drogi, na bohatera;
  - **kamera rozmowy** patrzy na oboje z kierunku między nimi, a nie stamtąd, gdzie patrzą. W ciasnym pokoju szuka strony z
    miejscem: najpierw tej zwykłej, potem odbitej, potem innych;
  - gdy rozmówca mówi z daleka (ponad 15 m), kamera patrzy na twarz bohatera.
- Log: „the camera of the scene ... goes round without a target” i „[talk] the camera of the dialog: ...”.
- Testy: `tests/js/union_camera.test.js`.

### 0.9.36 + APK: poprawki silnika przeniesione do JavaScriptu

Onion działa tylko w JavaScripcie (`mods/union`), a silnik daje mu jedynie most. Wcześniejsze poprawki w C++ są cofnięte. To, co
dało się zrobić, jest teraz w JS:

- **Zbroja i głowa**: cofnięte w C++ `Mdl_SetVisualBody` (`gamescript.cpp`). `index.js` patrzy przez `scripts.watch` na
  `Mdl_SetVisualBody(bohater, ..., NO_ARMOR)`. To robi `RX_APPLYHEROHEAD` New Balance po każdej rozmowie. Bohater od razu
  zakłada z powrotem tę zbroję, którą miał, jak w oryginale.
- **Warunek zbroi na liczbie, która nie jest atrybutem** (NB: 92, wytrzymałość w AIVAR):
  - cofnięte w C++ `Item::checkCondUse`;
  - `lib/hooks.js` przy `oCNpc::CanUse`: gdy gra mówi „nie” tylko przez taki warunek, a atrybuty silnika się zgadzają, odpowiedź
    to „tak”. Ocenia to wtyczka w swoim haku.
  - W silniku zostaje tylko most: sprawdzenie po spadku atrybutu pyta to samo miejsce `oCNpc::CanUse`.
- **Dalekie postacie (FPS)**:
  - cofnięte w C++ `Camera::unionRuns` w `worldobjects.cpp`;
  - silnik daje JS jedno ustawienie `world.setFarTicks(zasięg, krok)` (docs/MODS.md);
  - `index.js` włącza je razem z wtyczkami: postacie dalej niż 45 m co 250 ms. Bez wtyczek jest jak w podstawce.
- **Kamera scenek i kamera rozmowy**: cofnięte (`cscamera.cpp`, `camera.cpp`, `dialogmenu.cpp`, `mainwindow.cpp`) razem z logami
  kamery i zdejmowania zbroi. JavaScript nie ma dostępu do kamery, więc tej poprawki teraz nie ma. Zostaje stara poprawka
  podstawki: kamera bez punktów celu nie daje czarnego obrazu.
- Most haków w rozmowie (`onChoicePlace`) zostaje.

### 0.9.35: zapis zablokowany przez wtyczkę jest widoczny (w JavaScripcie)

- Cofnięte: poprawki walki potworów i zapisu w C++ (`npc.cpp`, `mainwindow.cpp`) — Onion działa tylko w JavaScripcie.
- `lib/hooks.js`: gdy hak wtyczki na `CGameManager::Write_Savegame` albo `oCSavegameManager::SetAndWriteSavegame` nie wywoła
  gry (New Balance zapisuje tylko w miejscach skryptów, chyba że włączone jest „Zapisywanie w dowolnym miejscu”), log
  „the game is not saved...” i napis „A plugin does not allow saving here” (`screen.print`).

### 0.9.34: czarne przejście nie zabiera sterowania

- Log 0.9.33: na początku nowej gry wtyczka kładzie na ekran czarny obrazek (`BLACK.TGA`, przejście). Ze starszym APK mysz
  Windows jest „pokazana”, więc Onion brał to za okno do klikania i chował przyciski gry aż do rozmowy z Xardasem.
- `lib/views.js`: czarny albo biały obrazek na cały ekran (`BLACK`, `WHITE`, `...FADE...`) nie jest oknem wtyczki.

### 0.9.33: kursor wtyczki także w jej oknach, log dużych okien

- Okno craftingu i alchemii New Balance nie używa myszy Windows, tylko własnego kursora (`AS_CRAFT_CURSOR.TGA`, gdy ustawienie
  `AST.bToggleCraftMouse` jest włączone). `lib/views.js` szuka teraz kursora także w oknach w środku okien wtyczki.
- Log: gdy otwiera się duże okno wtyczki, Onion zapisuje jego obrazki i rozmiary oraz to, czy jest kursor wtyczki i mysz Windows
  („a big window of a plugin is open: ...”). Po tym widać, czemu palec nie klika w menu.

### 0.9.32 + APK: sterowanie zostaje (okno gry jest na wierzchu)

- Po 0.9.31 zniknęło sterowanie: New Balance pokazuje mysz Windows, gdy okno gry nie jest na wierzchu — `GetForegroundWindow` dawał 0,
  a tytuł okna nie był „Gothic II - 2.6 (fix)”. Wtedy Onion oddawał dotyk oknu wtyczki, którego nie było.
- APK: `GetForegroundWindow` daje okno gry, `GetWindowTextA` jego tytuł z programu gracza (`common/union/unionvm.cpp`,
  `common/union/winapi2.cpp`).
- `lib/pointer.js`: mysz Windows przejmuje dotyk tylko wtedy, gdy na ekranie jest okno wtyczki z obrazkiem, większe niż 1/16 ekranu
  (`views.hasWindow()`), więc sterowanie zostaje także ze starszym APK.

### 0.9.31 + APK: dotyk dla okien wtyczek, które pokazują mysz Windows

- Okna New Balance (alchemia, crafting, stół runiczny, statystyki, menu pomocy) nie rysują kursora jako okna gry: pokazują mysz
  Windows (`while(ShowCursor(1)<0);`, chowają `while(ShowCursor(0)>=0);`, sprawdzają `GetCursorInfo`) i czytają ją przez
  `GetCursorPos` → `ScreenToClient` → `screen->anx/any`, a klik przez `zinput->GetMouseButtonPressedLeft`. `ShowCursor` zawsze dawał
  0, `GetCursorInfo` nic nie pisał, więc Onion nie wiedział, że okno chce myszy.
- APK: `ShowCursor` liczy jak Windows (od -1), `GetCursorInfo` podaje `CURSOR_SHOWING` i pozycję (`common/union/unionvm.cpp`);
  `union.cursorShown()` mówi modowi, że wtyczka pokazuje mysz (`common/scripting/api/api_union.cpp`).
- `lib/pointer.js`: palec steruje myszą także wtedy, gdy wtyczka pokazuje mysz Windows: dotknięcie to klik w tym miejscu, przesunięcie
  w górę/dół to kółko, „wstecz” to Escape. W logu: „a window of a plugin wants the mouse”. Ze starym APK działa jak dotąd (tylko
  okna z obrazkiem kursora).

### 0.9.30: haki ataków, śmierci i wyboru w rozmowie

- Log 0.9.29: część `UNION_ABI.DLL+0x1F2520` już się nie wyłącza. Klatka 18–24 ms.
- `oCNpcMessage::IsInUse` / `SetInUse` (0x763130 / 0x763110, Gothic 1: 0x6BBEC0 / 0x6BBEA0) mają odpowiedź: haki
  `EV_AttackForward`, `EV_AttackLeft`, `EV_AttackRight` i `EV_UseItemToState` New Balance wyłączały się na nich. Wiadomość nie jest w
  użyciu w pierwszej klatce swojej pracy, a jest w następnych (gra pyta miejsce co klatkę) (`lib/hooks.js`, `lib/objects.js`).
- `oCNpc::DoDie`: hak woła `zCModel::FadeOutAni` (czytał pod 0xFFFFFFFC na modelu wtyczek) — teraz to nic nie robi, jak `StopAni`;
  animację śmierci robi OpenGothic.
- `oCInformationManager::OnChoice`: pole `Info` (0x28) było szukane w złej tabeli pól, więc kwestia nie trafiała do menedżera rozmów
  i hak dalej czytał pod 0x58. Jest w `lib/sites.js`.

### 0.9.29: broń bohatera dla wtyczek (część UNION_ABI+0x1F2520)

- Część New Balance `UNION_ABI.DLL+0x1F2520` (co klatkę rysuje okno z tekstami i kolorami, m.in. o broni bohatera) pyta
  `oCNpc::GetEquippedMeleeWeapon` i `oCNpc::GetEquippedRangedWeapon`. Nie miały odpowiedzi i biegły w kodzie gry na obiektach
  wtyczek; potem kopia tekstu czytała pod 0x278 i ta część się wyłączała. Teraz odpowiadają rzeczy założone przez bohatera (i postać
  w fokusie): broń biała, broń dystansowa, a `oCNpc::GetEquippedArmor` pancerz zamiast 0 (`lib/objects.js`, `lib/tables.js`).
- APK: błąd w kodzie gry pokazuje też miejsce wtyczki, które go wywołało (pierwszy adres DLL na stosie), bo funkcje gry nie mają
  ramek i ślad pomijał to miejsce (`common/union/unionvm.cpp`).

### 0.9.28: kolejne haki — wybór w rozmowie, upadek, śmierć

- Log: kamera i łachmany działają, klatka 23–26 ms (było 46–52 ms).
- `oCInformationManager::OnChoice` (New Balance): hak szuka wybranej odpowiedzi na liście kwestii, która trwa
  (`oCInformationManager.Info`, `oCInfo.listChoices`) i czyta jej instancję. Tam było 0: odczyt pod 0x58 i hak wyłączony. Teraz
  menedżer rozmów ma kwestię z listą odpowiedzi i symbolem kwestii (`lib/hooks.js`, `lib/tables.js`, `lib/sites.js`). Nowy APK
  podaje symbol kwestii, miejsce odpowiedzi na liście i ich liczbę (`common/ui/dialogmenu.cpp`); ze starym APK lista ma jedną odpowiedź.
- `oCNpc::CreateFallDamage`: hak tworzy `oSDamageDescriptor` i go kończy; destruktor (0x4962F0 w Gothic 2, 0x48D7C0 w Gothic 1) nie
  miał odpowiedzi. Ma (`lib/objects.js`).
- `oCNpc::DoDie`: hak pyta o numer animacji po nazwie (`zCModel::GetAniIDFromAniName`, 0x612070 / 0x47EC50), który biegł w kodzie
  gry i czytał pod 0x0. Teraz odpowiada lista numerów animacji Uniona.

### APK: postacie daleko od bohatera rzadziej (tylko z Unionem)

- Klatka New Balance to w większości postacie OpenGothic (33–62 ms): New Balance wstawia ich setki, a OpenGothic robił każdą w każdej
  klatce. Oryginalny silnik wyjmuje postacie dalsze niż 45–50 m ze świata (menedżer spawnu).
- `common/world/worldobjects.cpp`: z wtyczkami Uniona postać dalej niż 45 m od bohatera idzie dalej co 250 ms, z całym czasem, który
  minął (plan dnia, walka, ruch), część z nich w każdej klatce, nie wszystkie w tej samej. Bliskie postacie, rozmówca, cel bohatera i
  ten, kto celuje w bohatera — w każdej klatce, jak dotąd. Gra bez wtyczek bez zmian.

### APK: kamera sceny, która krąży bez celu

- Log: łachmany zostają. Kamera przy kwestiach bohatera to nie kamera rozmowy, tylko kamera sceny (`mode Cutscene`) New Balance:
  krąży wokół bohatera (środek jej drogi to miejsce, gdzie on stoi), jej klucze nie mają celu ani obrotu, a OpenGothic patrzył przez
  cały czas w jedną stronę (`angles (0 90 0)`), w ściany. Kamera sceny bez kluczy celu, której wszystkie klucze patrzą tak samo, a
  droga ma ponad 1 m, patrzy teraz w środek swojej drogi, na bohatera, gdy stoi w środku (`common/world/triggers/cscamera.cpp`).
  Tylko z wtyczkami Uniona.
- Klatki: haki wtyczek biorą 2–55 ms na 5 s (gra robi 200 tysięcy wywołań sama). Klatka 46–52 ms to w większości postacie
  OpenGothic (33–62 ms), nie Union.

### APK po 0.9.27: ubranie zostaje przy zmianie głowy, kamera rozmowy zawsze w swoim trybie

- Log 0.9.27 pokazał, kto zdejmuje ubranie: `RX_APPLYHEROHEAD` New Balance (z `HERO_POISONED` → `B_CHECKMENUOPTION`, po każdej
  rozmowie i w menu) daje bohaterowi głowę przez `Mdl_SetVisualBody(hero, ..., NO_ARMOR)`. OpenGothic przy `NO_ARMOR` zdejmował
  zbroję (dla sceny CoM), a oryginalny silnik zmienia wtedy tylko ciało. Z wtyczkami Uniona zbroja zostaje; gra bez nich (CoM)
  robi jak dawniej (`common/game/gamescript.cpp`).
- Wideo 0.9.27: gdy mówi Xardas, kamera patrzy na oboje; gdy mówi bohater, kamera lata po pokoju i patrzy od nich w ściany. Z
  wtyczkami Uniona rozmowa ma zawsze tryb kamery rozmowy (patrzy na dwie postacie z wolnej strony); log mówi, jaki tryb był
  zamiast niego (`[talk] the camera was not the one of the dialog`), a co 1,5 s rozmowy gdzie jest kamera (`[talk] the camera`).

### 0.9.27: AIVAR bohatera dla haków, kamera rozmowy tylko z Unionem, zapisy w logu

- Log z nowym APK (New Balance): Xardas stoi 260 cm od bohatera, a kamera dalej patrzy w ściany. Po rozmowie coś zdejmuje
  bohaterowi `ITAR_HER_M`: `UnequipItem` robi gra, a hak `RemoveItemEffects` woła `oCNpc::CheckAllCanUse`.
- `lib/hooks.js`: bohater idzie do haków cały, ze swoimi AIVAR. Haki przedmiotów czytają tam wartości moda (New Balance: AIVAR
  92, wytrzymałość, warunek jego zbroi), a dotąd widziały stare liczby i mogły odpowiedzieć, że bohater nie może nosić zbroi.
  Log mówi, gdy hak `oCNpc::CanUse` odpowiada bohaterowi „nie”, i jakie funkcje silnika przy tym woła.
- Nowy APK: zmiany kamery rozmowy (kąt z kierunku między postaciami, rozmówca daleko, szukanie wolnej strony) działają tylko wtedy,
  gdy działają wtyczki Uniona. Gra bez nich ma swoją dawną kamerę.
- Nowy APK, zapisy w logu: `[talk] the camera: ...` (tryb kamery, gdzie stoi, na co patrzy, kąty, odległość, gdzie stoją obie
  postacie) przy każdej kwestii, do 24 razy; `[equip] the armor ... of the player is taken off: ...` z powodem (rzecz wyszła z
  plecaka, atrybut spadł, `AI_UnequipArmor`, `Npc::unequipItem`) i funkcjami skryptów, które wtedy działają.

### 0.9.26: haki tylko dla postaci blisko bohatera, rzadziej

- Log 0.9.25 (New Balance): 55–70 ms na klatkę, postacie 70–85 ms. `EV_RemoveWeapon` i `IsMonster` szły do haków dla setek
  postaci w całym świecie.
- `lib/hooks.js`: oryginalny silnik prowadzi AI tylko postaci blisko bohatera (resztę menedżer wyjmuje ze świata przy 50 m).
  Pytania, funkcje skryptów i rozkazy AI postaci dalej niż 45 m gra robi sama, bez haków. Ta sama postać wraca do haków z tym samym
  rozkazem AI co 1 s (było 0,5 s), a haki tego rodzaju mają 3 ms klatki (było 6 ms).
- Log haków dla bohatera obejmuje też zdejmowanie i efekty przedmiotów (`UnequipItem`, `AddItemEffects`, `RemoveItemEffects`), do 12
  wpisów na hak: ma pokazać, co zdejmuje ubranie bohaterowi.
- Test (`tests/mods/union_test.cpp`): postać dalej niż 45 m nie idzie do haków.
- Ubranie bohatera (nowy APK, `common/game/inventory.cpp`, `common/world/objects/item.cpp`): zbroje New Balance mają warunek na
  liczbie 92 (`AIVRX_NPC_ATR_STAMINA`, wytrzymałość w AIVAR), a nie na atrybucie silnika. OpenGothic czytał tam 0 i przy każdym
  spadku atrybutu bohatera (rana, osłabienie na początku rozdziału „Ukryte zagrożenie”) zdejmował mu zbroję. Warunek na liczbie,
  która nie jest atrybutem silnika, ocenia wtyczka (`oCNpc::CanUse`), a sprawdzenie po spadku atrybutu pyta to samo miejsce
  `oCNpc::CanUse` co zakładanie. W grze bez modów przedmioty mają warunki tylko na atrybutach, więc nic się nie zmienia.
- Kamera rozmowy (nowy APK, `common/ui/dialogmenu.cpp`): na screenach z 0.9.25 Xardasa nie widać wcale, bohater stoi przy
  krawędzi, a kamera patrzy w pokój. Kamera patrzy na środek między dwiema postaciami; gdy punkt rozmówcy jest daleko, środek
  wypada w ścianach. Teraz: postać, której model nie stoi tam, gdzie ona (kości w środku świata), liczy się od miejsca, w którym
  stoi; rozmówca dalej niż 15 m (głos z daleka, postać trzymana przez moda gdzie indziej) — kamera patrzy w twarz bohatera.
  Log `[talk] the camera of the dialog: ... cm away` mówi raz na rozmówcę, jak daleko jest i gdzie jest jego model.
- Kamera rozmowy w ciasnym pokoju (nowy APK, `common/camera.cpp`): ściana za kamerą przyciągała ją do środka między
  postaciami, więc stały na krawędziach ekranu albo poza nim, a kamera kręciła się przy ścianach. Jak w oryginale kamera szuka
  wolnego miejsca: najpierw strona, o którą prosi rozmowa, potem strona odbita, potem pozostałe; bierze pierwszą, gdzie jest
  miejsce (co najmniej 85% odległości), albo tę z największym miejscem.

### 0.9.25: kamera rozmowy, rozkazy AI zawsze w grze

- Log 0.9.24 (New Balance): łachmany są (hak `EquipArmor` dla bohatera oddaje zakładanie grze), ale kamera w rozmowie z Xardasem
  patrzy w ściany, a `EV_RemoveWeapon` dalej 1200 razy na sekundę.
- `common/ui/dialogmenu.cpp` (nowy APK): kamera rozmowy liczy kąt z kierunku jednej postaci do drugiej, a nie z tego, gdzie patrzą.
  Postać, która nie odwraca się do rozmówcy (albo stoi z boku), stawiała kamerę przy ścianie. Gdy patrzą na siebie, kąt jest ten sam
  co wcześniej, więc gra bez modów wygląda tak samo.
- `lib/hooks.js`: rozkaz AI (`often`), który hak zrobił sam, gra robi i tak, a jej wynik mówi, czy rozkaz się skończył. Hak potrzebuje
  animacji modelu starego silnika, których tu nie ma: postać zostawała z bronią, a gra pytała w każdej klatce. Teraz ta sama postać
  wraca do haków co 500 ms. Zamiast tego, co było w 0.9.24 (gra po 2 s).
- Test (`tests/mods/union_test.cpp`): hak, który robi rozkaz sam i go nie kończy.

### 0.9.24: rozkazy AI, których hak nie kończy; log haka dla bohatera

- Log 0.9.23 (New Balance): `EV_RemoveWeapon` dalej 1300 razy na sekundę. Hak wtyczki robi tę wiadomość sam (animacje modelu
  starego silnika, których tu nie ma), nie oddaje jej grze i nie kończy: postać zostaje z bronią, a gra pyta w każdej klatce.
- `lib/hooks.js`: miejsce, które wraca w każdej klatce (`often`), a hook przez 2 s mówi „nie skończone” i nie daje go grze: gra robi
  je sama (co 10 s haki dostają je znowu). Log mówi o tym raz.
- Bohater bez łachmanów dalej (zakładanie 107 razy w jednej klatce). Żeby zobaczyć, co hak robi: dla bohatera log mówi, czy hak
  oddał grze zakładanie, i jakie funkcje silnika wołał z wynikami (`the hook of oCNpc::EquipArmor for the hero (ITAR_...): ...`).
  `lib/runtime.js` zapisuje wywołania funkcji silnika, gdy hooks.js o to prosi.
- Kroniki Myrtany: po krótkiej rozmowie z Aną (`ZS_Talk` z ważnym info) `ZS_TALK` czeka na `ZSTALKBUGFIX2`, którego nic nie
  ustawia; bohater zostaje z `AIVAR[4]=1` i nikt więcej nie rozmawia. To skrypty Ikarusa (nie wtyczki Union); do sprawdzenia.
- Testy (`tests/mods/union_test.cpp`): hak, który nie kończy rozkazu AI (po 2 s gra), log haka `EquipArmor` dla bohatera.

### 0.9.23: bohater zakłada pancerz z haka, rozkazy AI rzadziej

- Log 0.9.22: bohater dalej bez łachmanów po rozmowie z Xardasem. Hak `EquipArmor` wtyczki sam pyta `oCNpc::CanUse(item)`, zanim
  założy pancerz (poza miejscem gry, które pyta `CanUse` w `Inventory::setSlot`). Union odpowiadał na to 0, a dla bohatera hak wtedy
  pisze „nie możesz tego użyć” i nic nie zakłada (inne postacie zakłada mimo to, dlatego Xardas miał ubranie). Gra ponawiała
  zakładanie: 107 razy po 6,5 ms (sekundowe przycięcia).
- `lib/objects.js`: `oCNpc::CanUse` jak w oryginale: warunki przedmiotu (`cond_atr`, `cond_value`) z atrybutami postaci, krąg runy
  z talentem magii.
- `lib/hooks.js`: rozkaz AI, który trwa w każdej klatce (`EV_RemoveWeapon` 1500 razy na sekundę): gdy hak pozwolił grze go wykonać,
  ta sama postać wraca do haków dopiero po 500 ms, resztę gra robi sama.
- Testy (`tests/mods/union_test.cpp`): hak `EquipArmor`, który sam pyta `CanUse` (za słaby na pancerz: nie zakłada), i rozkaz AI po
  500 ms.

### 0.9.22: łachmany bohatera po dialogu, mniej pytań

- Log 0.9.21: 38–44 ms na klatkę (0.9.20: 100 ms), ale `IsMonster` dalej zjadał czas klatki (8000 razy w 5 s), a bohater po rozmowie
  z Xardasem (`AI_UnequipArmor`, potem `AI_EquipArmor`) zostawał bez łachmanów.
- Przyczyna łachmanów: wtyczka sama zmienia flagi przedmiotu (`oCItem::SetFlag` i `ClearFlag(ITEM_ACTIVE)` w swoich `Equip` i
  `RemoveItemEffects`). Obiekt przedmiotu był zapisywany tylko wtedy, gdy wartość w grze się zmieniła, więc w pamięci zostawało
  „założony”. Hak `EquipArmor` widział założony przedmiot i go zdejmował zamiast założyć. Teraz pola przedmiotu są wpisywane przy
  każdym wywołaniu.
- Odpowiedź na pytanie o samą postać (`IsMonster`) jest ważna 2 s, inne pytania 250 ms.

### 0.9.21: haki nie spowalniają gry

- Log 0.9.20 (New Balance, nowa gra): bez wywrotki i z ubraniami, ale 10 klatek na sekundę. Postacie liczyły się 90 ms na klatkę,
  z czego 68 ms to haki wtyczek: rozkazy AI (`EV_GotoVob`, `EV_PlayAni`...) gra wykonuje w każdej klatce, dopóki trwają, a pytania
  (`IsHostile`, `CanSense`, `FreeLineOfSight`, `IsMonster`) zadaje setki razy na klatkę.
- `lib/hooks.js`: pytania, funkcje skryptów i miejsca, które wracają w każdej klatce (`often`: rozkazy AI), mają razem 6 ms klatki. Po
  nich gra robi je w tej klatce sama, tak jak bez wtyczek. Odpowiedź na to samo pytanie jest ważna 250 ms, a nie jedną klatkę.
  Zakładanie, ciosy, śmierć, zapis i dialogi zawsze idą do haków.
- Co 5 s log mówi, ile trwały haki i które najdłużej (`the hooks of the plugins took ...`), gdy to dużo, i ile razy gra zrobiła je sama.
- Testy: `tests/mods/union_test.cpp` (pytanie po wyczerpaniu czasu klatki dostaje odpowiedź gry).

### 0.9.20: wywrotka przy nowej grze i postacie bez ubrań

- **Przyczyna obu błędów** (testy A–F na telefonie): haki zakładania i zdejmowania. Wtyczka sprawdza przedmiot tak jak silnik:
  `oCItem::GetInstance` musi dać numer instancji, a `oCItem::HasFlag(ITM_CAT_ARMOR)` kategorię wśród flag. Obiekt przedmiotu dla wtyczek
  nie miał ani jednego, ani drugiego (numer brany ze skryptów, których przy pierwszym świecie jeszcze nie było). Hak `UnequipItem`
  kończył więc bez oryginału: przedmiot zostawał w miejscu na ciele, a gdy znikał z ekwipunku, miejsce wskazywało już nieistniejący
  przedmiot. To psuło pamięć i gra padała w `ZS_DEAD` (`set_instance`). Hak `EquipArmor` nie zakładał pancerza: bohater i Xardas byli
  bez ubrań.
- Przedmiot dla wtyczek ma teraz numer instancji od gry, kategorię wśród flag i miejsce noszenia (`wear`; nowy APK podaje je z gry,
  bez niego pancerz jest na tułowiu).
- `lib/hooks.js`, dwie ogólne zasady miejsc:
  - `parts`: funkcje silnika, które w oryginale robią pracę miejsca, a OpenGothic robi ją od razu. Hak `EquipArmor`, który sam woła
    `oCNpc::EquipItem` dla tej samej postaci i przedmiotu (tak robi `UNION_ABI`), pozwala grze założyć przedmiot;
  - `must`: miejsca, których stan OpenGothic trzyma poza pamięcią wtyczek (`UnequipItem`, `AddItemEffects`, `RemoveItemEffects`). Hak
    nie może tego zrobić sam, więc gra robi swoją pracę po hakach, także gdy nie zawołały oryginału.
- Nowy APK: przedmiot, który wychodzi z ekwipunku (zużycie, oddanie, kradzież), zawsze zwalnia swoje miejsce na ciele, cokolwiek
  powiedzą haki modów.
- Testy: `tests/mods/union_test.cpp` (hak `EquipArmor`, który woła `EquipItem` tylko dla pancerza z instancją; hak `UnequipItem`
  bez oryginału).

### 0.9.18: haki walki, czarów, zapisu i dialogów

- **32 kolejne miejsca dla haków wtyczek** (nowy APK), wszystkie zahaczone przez `UNION_ABI` New Balance:
  - walka: wyciąganie i chowanie broni (`EV_DrawWeapon`, `EV_RemoveWeapon`), ciosy do przodu, w lewo, w prawo i w biegu, parowanie,
    strzał (`EV_Attack*`, `EV_Parade`, `EV_ShootAt`), części ciosu (`OnDamage_Script`, `OnDamage_Hit`, `OnDamage_Anim`, `OnDamage_Events`),
    utrata przytomności i upadek (`DropUnconscious`, `CreateFallDamage`);
  - rozkazy AI: `EV_PlayAni`, `EV_StandUp`, `EV_GotoVob`, `EV_UseItemToState`;
  - czary: `EV_CastSpell`, `oCSpell::Invest`, `oCSpell::Cast`;
  - zapis i wczytanie: `oCGame::LoadGame`, `LoadSavegame`, `CGameManager::Write_Savegame`, `oCSavegameManager::SetAndWriteSavegame`,
    skrypty startowe świata (`CallScriptInit`), zmiana poziomu (`oCTriggerChangeLevel::TriggerTarget`);
  - dialogi i handel: `CollectChoices`, `AddChoice` (tekst wyboru, który hak zmieni, jest pokazany), `OnChoice`, `OnTradeBegin`;
  - dokumenty: `oCDocumentManager::Show` (`Doc_Show`).
  Razem z 0.9.16 i 0.9.17 ma miejsce w grze 51 haków `UNION_ABI` z 309.
- Obiekty silnika, których gra nie ma, są robione dla haka na czas wywołania, w miejscach pól oryginału (z nagłówków gothic-api):
  rozkaz AI (`oCMsgWeapon`, `oCMsgAttack`, `oCMsgMagic`...), czar (`oCSpell`), opis obrażeń (`oSDamageDescriptor`: obrażenia, które hak
  wpisze, idą do gry), informacja dialogu, wybór, wyzwalacz poziomu, opis zapisu.
- Miejsca gry bez postaci (zapis, dialog), teksty i liczby z ułamkiem w argumentach miejsc, `union.callFast` dla funkcji `__fastcall`
  (`union.version` 6).
- Testy: `tests/mods/union_test.cpp` (hak `OnDamage_Hit` podwaja obrażenia w opisie, gra je dostaje; hak `OnTradeBegin` bez postaci,
  `__fastcall`, nie pozwala zacząć handlu).

### 0.9.17: haki wrogości, zmysłów, śmierci i podnoszenia

- **Kolejne miejsca dla haków wtyczek** (nowy APK): `oCNpc::IsHostile` (czy inny jest wrogiem), `CanSense` (co postać wyczuwa),
  `FreeLineOfSight` (czy widzi bez ściany), `IsMonster`, `CanDrawWeapon` (wyciąganie broni), `DoDie` (śmierć, z zabójcą) i `DoTakeVob`
  (podnoszenie z ziemi). `UNION_ABI` New Balance zahacza je wszystkie: razem z 0.9.16 ma miejsce w grze 19 jego haków.
- Pytania, które gra zadaje wiele razy w klatce, idą do wtyczek raz: to samo pytanie w tej samej klatce ma tę samą odpowiedź, a po 120
  pytaniach jednego miejsca w klatce odpowiada sama gra, żeby nie spadała płynność.
- Testy: `tests/mods/union_test.cpp` (hak `IsHostile`, pytanie raz na klatkę).

### 0.9.16: haki zakładania, zdejmowania i atrybutów

- **Kroniki Myrtany: rozmowy działają** (log 0.9.15: Ezekiel, Maiwen, Vrazka, Jorn po kolei). Pętla `ZS_Talk` zeruje `AIVAR[4]` bohatera,
  gdy hak Ikarusa na `oCInformationManager::Update` ustawi `INFOMANAGER_HASFINISHED`.
- **Nowe miejsca dla haków wtyczek** (nowy APK): `oCNpc::Equip` (gracz zakłada albo zdejmuje w ekwipunku), `EquipArmor`, `EquipWeapon`,
  `EquipFarWeapon`, `UnequipItem`, `AddItemEffects`, `RemoveItemEffects` i `ChangeAttribute`. `UNION_ABI` New Balance zahacza je
  wszystkie. Każda wtyczka, która je zahacza, działa tak samo.
- Hak może dać oryginałowi inne liczby (`ChangeAttribute` z inną wartością): idą do gry (`original([...])` w `places.wrap`).
- Gdy gra wykonuje pracę miejsca, to, co przy tym woła, też idzie do haków, jak w oryginale (`EquipItem` woła `EquipArmor` i
  `AddItemEffects`), ale nie to samo miejsce jeszcze raz. Przed oryginałem zmiany haków w postaciach idą do gry, po nim to, co zrobiła gra,
  wraca do nich.
- Zmiany, które wtyczka zrobiła w pamięci postaci, trafiają do gry także dla maksimów zdrowia i many, siły, zręczności i ochrony
  (nowe `npc.setAttribute`, `npc.setProtection`). Zmiany samych modów (`setHealth`, `heal`, `kill`, sieć) nie idą do haków `ChangeAttribute`.
- `union.define` zna `fastcall` (`union.version` 5): moduł odpowiada na `zCView::GetViewport`, przez który `HEDIN_AUTOQUICKLOOT` wyłączał
  część siebie.
- Wiersz „Scripts” był „failed” w Kronikach, choć łatki `.patch` działały w części; teraz „part”.
- Miejsce, którego APK nie ma (starszy APK), nie jest liczone jako działające (`places.list`).
- Testy: `tests/mods/union_test.cpp` (hak `ChangeAttribute` daje oryginałowi podwójną wartość).

### 0.9.15: dialogi Kronik, pełna lista haków w logu

- **Kroniki Myrtany: tylko pierwsza rozmowa się udaje.** Log 0.9.14 pokazał przyczynę: `ISHEROINVISIBLE` czyta `PC_HERO.AIVAR[4]`
  (`AIV_INVINCIBLE`), które rozmowa ustawia na 1, a po niej nic go nie zeruje. Kroniki mają sześć haków Ikarusa na
  `oCInformationManager::Update`, które oryginał woła co klatkę, a OpenGothic nie wołał wcale. Nowy APK woła je co klatkę z obiektem
  `oCInformationManager` (rozmówca, bohater, `IsDone`) pod adresem, który znają skrypty (`MEMINT_oCInformationManager_Address`).
- **Diagnostyka** (nowy APK): ślad maszyny skryptów zapisuje także przypisania (`PC_HERO.AIVAR[4]:=0`, również `+=`). Po zamknięciu
  dialogu log `[talk]` pisze, co robi pętla i koniec stanu rozmowy postaci, oraz gdy stan rozmowy kończy się przed dialogiem.
  Haki Ikarusa bez odpowiedzi są w logu (linie `not implemented call [HookEngineI]`).
- Moduł Union wypisuje w logu raz pełną listę haków wtyczki, do których gra nie dochodzi (stan pokazuje pierwsze 8).
- Poprawka opisu z 0.9.14: `UNION_ABI` New Balance tylko woła `oCNpc::EquipItem` i `AssessEnemy_S` (opakowania gothic-api), nie zahacza ich.
  Te miejsca działają dla wtyczek, które je zahaczają; w New Balance działa z nich `CanUse`.
- Testy: `tests/mods/parser_test.cpp` (przypisania w śladzie).

### 0.9.14: ekran wczytywania, pliki silnika, haki EquipItem, CanUse, AssessEnemy_S

- **Naprawione**: hak `oCGame::OpenLoadscreen` dostawał przy nowej grze i wczytaniu zapisu `gameStart` = 1. W oryginale 1 jest tylko przy starcie
  programu, a `UNION_ABI` New Balance wybiera obrazek tylko przy 0, więc ekran zostawał czarny. Teraz każde wczytanie w grze idzie z 0 (moduł i nowy APK).
- **Nowe**: pliki silnika dla wtyczek (`mods/union/lib/files.js`): `zCObjectFactory::CreateZFile`, konstruktory i funkcje wirtualne `zFILE_VDFS`
  i `zFILE_FILE` (`Exists`, nazwy, ścieżki). Plik istnieje, gdy gra ma plik tej nazwy w archiwach; tak `UNION_ABI` liczy obrazki
  `LOADING_<świat>_NN-C.TEX`. Tablice funkcji obu gier w kolejności programu daje `tools/union/hook_sites.py` (gothic-api).
- **Nowe miejsca haków** niezależnych od gry: `oCNpc::EquipItem` (zakładanie przedmiotu), `oCNpc::CanUse` (warunki przedmiotu),
  `oCNpc::AssessEnemy_S` (postać zauważa wroga). Gra zakłada przedmiot tylko wtedy, gdy haki zawołają oryginał, jak na PC.
- **Nowe w grze** (nowy APK): `places.wrap(name, fn)` i `places.list()`: mod jest pytany wokół miejsca gry, które robi to samo co funkcja
  oryginalnego silnika (`common/scripting/engineplace.h`), i decyduje, czy gra wykona swoją pracę (`original()`).
- **Diagnostyka** (nowy APK): log `[talk]` rozmowy, która się nie zaczęła, pisze także odczytane zmienne skryptów (`PC_HERO.AIVAR[6]=1`).
  Kroniki Myrtany kończą rozmowę na `ISHEROINVISIBLE`; następny log pokaże dlaczego. Łatka `patches/zenkit-opengothic.patch` (`DaedalusVm::trace_read`).
- Testy: `tests/js/union_files.test.js`, `tests/mods/union_test.cpp` (fałszywe wtyczki z hakami `CanUse` i `EquipItem`), `tests/mods/parser_test.cpp` (odczyty w śladzie).

### 0.9.13: haki niezależne od gry

- **Nowe**: hak wtyczki na początku funkcji silnika działa, gdy OpenGothic robi to samo, dla każdej wtyczki i modyfikacji (`mods/union/lib/hooks.js`).
  Moduł woła wtedy funkcję w maszynie x86: haki działają po kolei jak na PC, a oryginał oddaje to, co policzyła gra. Pierwsze miejsca:
  `oCNpc::GetAttitude`, `GetPermAttitude`, `IsDead`, `CanSee`, `GetTalentSkill`, `GetTrueGuild` (przy externalach skryptów, które w oryginale je wołają)
  i `oCGame::OpenLoadscreen` (ekran wczytywania). Adresy obu gier: `mods/union/lib/sites.js` z `tools/union/hook_sites.py` (gothic-api).
- **Nowe w grze** (nowy APK): `scripts.watch(name, fn)`. Mod widzi wynik dowolnej funkcji skryptów, którą gra obsługuje sama, i może podać inny.
  Bez obserwującego moda kosztuje tylko odczyt znacznika (`common/scripting/scriptwatch.h`, `GameScript::bindExternal`). Zdarzenie `game:loading`
  `{world, gameStart, picture}` przy otwarciu ekranu wczytywania.
- **Usunięte**: `screen.loadingPicture` i wzór obrazka pod `UNION_ABI.DLL` z 0.9.12. Zastępuje je ogólny hak `oCGame::OpenLoadscreen`.
- Stan wtyczki wymienia brakujące haki z nazwami funkcji silnika zamiast adresów.
- Testy: `tests/mods/union_test.cpp` (fałszywe wtyczki z hakami `GetAttitude` i `OpenLoadscreen`), `tests/mods/parser_test.cpp` (wartości `scripts.watch`).

### 0.9.12: obrazek wczytywania New Balance, rozmowy w logu, przyspieszenie (nowy APK)

- **Naprawione**: czarny ekran wczytywania New Balance. Jego `LOADING.TGA` jest pusty, a obrazek daje `UNION_ABI` w haku
  `oCGame::OpenLoadscreen`: losowy `LOADING_<świat>_NN` z tych, które są w archiwach. Moduł Union podaje ten wzór przez nowe
  `screen.loadingPicture(pattern)`, gra bierze z niego obrazek przy zmianie świata, nowej grze i wczytaniu zapisu.
- **Naprawione**: przyspieszenie zwalniało grę (do 15 kl./s). Robiło krok świata na każde 50 ms gry, a krok kosztuje w New Balance
  20–65 ms, więc każda klatka była dłuższa od poprzedniej. Teraz najwyżej dwa kroki po 75 ms na klatkę.
- Rozmowa, która się nie zaczęła (Kroniki: nikt nie odpowiada): log pisze, co zawołał `B_AssessTalk` i co dostał
  (`[talk] ... has not taken ZS_Talk, its scripts called: ...`). Maszyna skryptów ZenKit zapisuje wywołania na życzenie
  (`DaedalusVm::trace`, łatka `patches/zenkit-opengothic.patch`), test w `tests/mods/parser_test.cpp`.
- Log: `Mdl_ApplyOverlayMds`/`Mdl_RemoveOverlayMds` tylko dla brakującego pliku (New Balance pisał ich tysiące).
- Test: `tests/mods/union_test.cpp` (wzór obrazka dla `UNION_ABI.DLL`).

### 0.9.11: błąd skryptu moda nie wywraca gry (nowy APK)

- **Naprawione**: New Balance w OpenGothic padał (`SIGSEGV`, adres `0x18`) przy `Wld_InsertNpc` → `B_RefreshAtInsert` → funkcja z DLL. Funkcja
  zgłosiła błąd, a gra wywracała się przy jego zapisie do logu. Opis błędu powstaje teraz bez wykonywania kodu moda (bez `toString`,
  getterów i Proxy), a wyjątek C++ z funkcji gry dla skryptów staje się błędem skryptu, zamiast przejść przez QuickJS.
- `crash.log` ma linię `in a mod: <mod>: <funkcja skryptu>`, gdy gra padła w trakcie funkcji, na którą odpowiadał mod.
- Log silnika New Balance (kafelek **New Balance**) nie ma Uniona. Moduł pisze teraz, że Union działa z kafelka **Gothic II** z modem
  `GothicII.ini` ([Onion.md](Onion.md#który-kafelek)).
- Test: `tests/mods/modhost_test.cpp` (błędy z getterem, Proxy, pętlą w `toString`, przerwaniem i wyjątkiem C++).

### 0.9.10: wspólna pamięć Ikarusa i Uniona (nowy APK)

- Pamięć skryptów Ikarusa i LeGo oraz pamięć wtyczek Uniona to teraz jedna przestrzeń adresowa, jak jeden proces na komputerze. Ikarus czyta
  exe gracza razem z łatkami `.patch` i obiekty wtyczek, a wtyczka czyta i zapisuje bloki Ikarusa. Mapa adresów:
  [docs/IKARUS.md](docs/IKARUS.md#the-addresses).
- Obiekt postaci w pamięci wtyczek (`lib/objects.js`) jest też jej wskaźnikiem dla Ikarusa: `MEM_InstToPtr` i `MEM_PtrToInst` wskazują ten
  sam obiekt (`npc.pointer`).
- Bloki Ikarusa leżą tylko w `0x1000000..0xF000000` i `0x30000000..0x6FFF0000`. Ikarus zapisuje w exe tylko sekcje danych. Wtyczka sięga do
  pamięci Ikarusa tylko z wątku skryptów.
- Nie ma jeszcze wywołań funkcji DLL ze skryptów (`CALL__thiscall` do wtyczki) ani wspólnych globalnych obiektów silnika.
- Zip 0.9.10 bez nowego APK działa jak 0.9.9: postać nie ma wtedy `pointer`, więc Ikarus ma własne uchwyty postaci.
- Testy: `tests/sharedmemory_test.cpp`, `tests/js/union_objects.test.js`, nowe przypadki w `tests/mem32_test.cpp`.

## 25.12.2026

### Czarny ekran, Kroniki Myrtany, adresy Ikarusa (nowy APK)

- **Naprawione**: czarny ekran po wczytaniu świata i w rozmowie z Xardasem (New Balance). Skrypt rozmowy włącza kamerę przerywnika `EVT_START_CAM`.
  Kamera bez punktów celu patrzyła z pozycji na samą siebie (`asin(0/0)`), więc jej kąty były NaN i obraz czarny. Teraz patrzy tak jak jej
  punkty, jak w oryginale. Dwa punkty o tym samym czasie też nie dają już NaN.
- **Naprawione**: czerwona ramka w Kronikach Myrtany przy starcie: `illegal access of unbound member OCNPC.INVENTORY2_OCITEMCONTAINER_CONTENTS`
  w `B_UnfuckItemFlags` (`List_ForFS: No valid pointer`). To Ikarus, nie Union. Postać ma teraz listę przedmiotów w pamięci Ikarusa: na czas
  `B_RefreshAtInsert`, a dla bohatera stale (odświeżaną co sekundę).
- **Naprawione**: mod z Ikarusem, który ma 53–74 tys. symboli, nie startował (`std::bad_alloc`). Blok symboli w pamięci Ikarusa leżał na adresach
  programu gry (`0x401004..0x82E000`), a potem silnik nie mógł przypiąć tam bajtów `.text`. Bloki bez stałego adresu omijają teraz obraz
  `Gothic2.exe` (`0x400000..0x1000000`). Test: `tests/mem32_test.cpp`. Opis obu pamięci (Ikarus i wtyczki Uniona): [docs/IKARUS.md](docs/IKARUS.md#the-addresses).
- Ekran wczytywania: najpierw czarne tło, a na nim obrazek z przezroczystością. `LOADING.TGA` z New Balance wczytuje się (512x512), więc biel
  brała się z przezroczystych miejsc rysowanych bez tła. Log podaje też format obrazka.
- `[frames]`: nowa część `the animation` (animacje i kamera) oraz `the rest`, czyli czas najdłuższej klatki poza zmierzonymi częściami, z liczbą
  przejść czekających na GPU. W logu `d249542b` ok. 585 ms z 642 ms nie było zmierzone.
- Wszystko w C++, więc działa od nowego APK. Zip modułu Union się nie zmienia.

### Ekran wczytywania i przycięcia (nowy APK)

- **Naprawione**: biały ekran przy wczytywaniu nowej gry w New Balance. Gdy obrazek `LOADING.TGA` się nie wczytał, silnik rysował pusty obrazek,
  czyli biały prostokąt. Teraz tło jest czarne, a log pisze rozmiar obrazka albo przyczynę jego braku (`the picture of the loading ...`).
- Linia `[frames]` rozbija świat na części: postacie, ich spostrzeżenia, skrypty gry, funkcje klatek Ikarusa, fizykę, zdarzenia modów i funkcje
  skryptów z modów. W logu 0.9.8 świat zajmował 50–78 ms najdłuższych klatek, a mody 2–16 ms. Nowa linia pokaże, co w świecie zwalnia.
- Obie zmiany są w C++, więc działają od nowego APK. Zip modułu Union się nie zmienia.

### New Balance: łatki .patch (Union 0.9.9)

- **Naprawione**: 14 łatek z `System/` w `AB_Scripts.vdf` (`AB_Patch.patch`, `zDontDeleteMonsters.patch`…) nie było czytanych. Silnik szukał łatek
  w paczkach tylko w `System/Autorun`. Moduł sam pyta o znane pliki, więc działa to już na obecnym APK. Nowy APK wymienia je w logu.
- **Naprawione**: `the characters of the plugin are not made: ... 0x82DF77 is not answered`. Moduł wpisywał do programu gry w pamięci wtyczek także
  kod z łatek, a `Union.patch` skakał nim z `CreateNpc` do własnego kodu. Teraz wpisuje tylko dane. Kod po sekcjach programu rozpoznaje jako
  `not needed in OpenGothic`.
- **Naprawione**: `AB_Patch.patch` cały brany za łatkę innego silnika przez komentarz za `#engine [G2A]`.
- **Nowe**: w łatkach działają zmienne (`INT begin = 0x...`), `IF`/`ELSE`/`END`, opcje `@SYSTEMPACK:SEKCJA:Klucz` (brak opcji to 0, jak w Unionie),
  odczyt pamięci `@adres` i komentarze `;`.
- **Nowe**: zasady gry z `AB_Patch.patch` w module (`lib/patchrules.js`): broń z `ownerGuild = 123` bije zręcznością (86 broni złodziei i rapierów),
  kusza bije siłą. Opis wszystkich łatek New Balance: `lib/patchinfo.js` i Onion.md.
- Nowy APK: zdarzenie `combat:attributes` także przy strzale (`ranged: true`), a broń ma `instance`, `ownerGuild`, `flags`, `crossbow`. Bez niego
  broń złodziei działa (moduł czyta ją ze skryptów gry), a kusze zostają na zręczności.

### New Balance: skrypty Autorun i napis o Khorinis (Union 0.9.8)

- **Naprawione**: skrypty z `System/Autorun` nie wchodziły w New Balance, a log pokazywał `event 'parser': null`. To był brak pamięci.
  Kompilator robił obiekt z każdego z 270 tys. symboli i potrzebował 219 MB przy limicie modów 192 MB. Teraz trzyma je w tablicy, a obiekt robi tylko
  z tych, których dotyka. Na obecnym APK potrzebuje 83 MB, na nowym (`parser.table()`) 28 MB. Nowy APK podnosi też limit o 384 MB na czas zdarzenia `parser`.
- **Naprawione**: czerwony napis „Plik z lokalizacją Khorinis nie pasuje do modyfikacji New Balance!”. Wypisują go skrypty, gdy `UNION_ABI.DLL` ustawi
  `RX_CheckNwVobs`. Wtyczka szuka w świecie (`oCWorld::SearchVobByName`) punktów `FP_SWEEP_MANSION_005` i `FP_NW_NEWFORT_004`, a świat w pamięci wtyczek
  nie miał vobów. Teraz odpowiada punktami świata OpenGothic (`mods/union/lib/worldsearch.js`).
- **Naprawione**: `ZUNIONMENU.D: "NAMESPACE" is not known` (oraz `ZUNIONTRIGGER.D`, `ZUNIONVOB.D`). Menu wtyczek rozumie bloki `namespace`, a skryptów
  bez `Parser = Menu` nie czyta.
- Log silnika nie pisze już „not run yet” o skryptach, łatkach i DLL. Pisze, że są dla modułu Union. Zmiana jest w C++, więc pojawi się z nowym APK.
- Dla gry wystarczy zip. Nowy APK daje mniej pamięci (`parser.table()`), wyższy limit przy kompilacji i nowy tekst w logu.

### Licencje (Union 0.9.7)

- **Nowe**: [THIRD_PARTY.md](THIRD_PARTY.md) z licencjami bibliotek z `lib/` i danych z gothic-api, oraz listą tego, czego nie ma w programie ani w repozytorium
  (gra, Union, zParserExtender, wtyczki, Ninja, Ikarus, LeGo, Toolkit) i dlaczego.
- Dane `mods/union/lib/tables.js` (adresy i układ pól) pochodzą z gothic-api (Copyright 2025 Gratt & Union Team, BSD 3-Clause). Jej licencja
  jedzie teraz z modułem: `mods/union/LICENSE-gothic-api.txt`, w programie i w zipie.
- APK ma licencje w `assets/licenses/` (`CMakeLists.txt` i `android/build-apk.sh`). Działa od następnego budowania APK. Dla samego moda wystarczy zip.

### Skrypty wtyczek: zParserExtender, Ninja i .patch (Union 0.9.6)

- **Nowe**: moduł Union kompiluje w pamięci skrypty z modyfikacji, tak jak Union na PC. To skrypty zParserExtender (`.d` i `.src` w `System/Autorun`) oraz łatki Ninja (`Ninja/<ŁATKA>/` w VDF).
  Obsługiwane są: `META` (`Parser`, `Engine`, `Mod`, `After`, `MergeMode`, `NativeWhile`, `Namespace`, `Using`), hooki z `NAZWA_OLD()`, `namespace`, `while`, `extern`, `Ninja_<ŁATKA>_Init` i `NINJA_*`.
- Łatki `.patch` Uniona trafiają do programu gry w pamięci wtyczek DLL, zanim wtyczki ruszą. Obsługiwane są `#engine`, `#patch`, `#disable` i zapisy `HEX`/`INT`/`FLOAT`/`BOOL`.
- Cała logika jest w JavaScript (`mods/union/lib/compiler.js`, `autorun.js`, `unionpatch.js`). Podstawka się nie zmienia.
  Silnik daje tylko most `parser` (symbole i kod DAT w chwili wczytania, zdarzenie `parser`) i `union.text`/`ninja`/`patches`. Bez modułu Union skrypty wczytują się jak dotąd.
- W zakładce Union jest nowy wiersz **Scripts**: co weszło, co pominięto i dlaczego, a co ma błąd (plik i linia). Wiersz można wyłączyć.
- Plik z błędem nie wchodzi wcale, także jako część `.src` albo łatki Ninja.
- Czego jeszcze nie ma: nowych funkcji silnika z zParserExtender, `Ninja_<ŁATKA>_Menu`, `OU` i animacji z Ninja, Ikarusa i LeGo z Ninja, `Parser = Menu`, `#assembler` w `.patch`.
- Wymaga nowego APK. Sprawdzone w testach na komputerze, w tym w maszynie skryptów ZenKit. Z prawdziwymi modyfikacjami jeszcze niesprawdzone.

### Kroniki Myrtany: brak startu przez zapchaną pamięć (Union 0.9.5)

- **Naprawione**: gra zajmowała całą pamięć telefonu przy wczytywaniu świata i system ją zamykał. To błąd w odczycie pliku świata, a nie w Unionie, więc bez Uniona byłoby tak samo.
- Przyczyna: gdy świat ma np. 10, 266 albo 522 materiały, pierwszy bajt tej liczby wygląda jak znak nowej linii. Biblioteka ZenKit go pomijała, odczytywała ok. 1,3 mld materiałów i rezerwowała na nie ok. 200 GB. Zgadza się to z logiem z telefonu.
- Uszkodzony plik świata daje teraz komunikat, zamiast zapychać pamięć.
- `GOTHICENGINEIMPROVELOADSPEED` z Kronik jest na liście niepotrzebnych: przyspiesza wczytywanie w oryginalnym silniku. Start jest krótszy o ok. 0,7 s.
- Budowanie samo podmienia starszą łatkę ZenKit na nową.
- Wymaga nowego APK. Błąd odtworzony i naprawiony w teście na komputerze, w samych Kronikach na telefonie jeszcze niesprawdzone.

### Okna New Balance na dotyk (Union 0.9.4)

- **Naprawione białe pola** w oknie alchemii. Obrazki rysowane trybem „dodawania” pomijały przezroczystość, więc ich puste miejsca świeciły na biało.
- **Okna wtyczek obsługuje się palcem**: dotknięcie to kliknięcie, przesunięcie w górę lub w dół to kółko myszy, przycisk „wstecz” zamyka okno. Na czas okna sterowanie gry znika, więc nic go nie zasłania. Wcześniej okna nie dało się zamknąć i zostawało na ekranie.
- Gdyby wtyczka sama nie zamknęła okna po „wstecz”, mod przestaje je rysować i oddaje sterowanie.
- **Naprawione trzy miejsca z logu**: część pętli `UNION_ABI`, która wyłączała się na `StartAIState`, oraz funkcje skryptów `RX_AddCheckVobToLocation` i `PrintScreenColor`. W tym samym teście co wcześniej nie wyłącza się już nic.
- Funkcje silnika, których nie ma, oddają teraz 0 albo pusty tekst, zamiast wyłączać część wtyczki (520 funkcji Gothica 2, wcześniej ok. 260). Log nadal je wymienia.
- `GOTHICENGINEIMPROVER` i `ZSEARCHVOBFIX` są na liście niepotrzebnych: przyspieszają oryginalny silnik. Start jest dzięki temu krótszy o ok. 0,8 s.
- **Przycięcia**: duże obrazki wtyczek wczytują się w tle, a `Gothic.ini` zapisuje się rzadziej. Według logu z telefonu wtyczki zajmują średnio 2,7 ms na klatkę, więc nie one są główną przyczyną. Dlatego log ma nową linię `[frames]`: ile było wolnych klatek i na co czekała najdłuższa.
- Dla modów JS: `touch.pointer`, zdarzenie `touch:pointer`.
- Wymaga nowego APK. Na telefonie jeszcze nie sprawdzone.

### Praca `UNION_ABI.DLL` w grze (Union 0.9.3)

- **Naprawione**: w 0.9.2 po zwykłym uruchomieniu gry nie startowała żadna wtyczka DLL. Mod pytał o godzinę już w menu, gdzie świata jeszcze nie ma, i błąd zatrzymywał wszystkie. Błąd doszedł w 0.9.2.
- **Naprawiony biały lub czarny ekran**: New Balance zasłania ekran obrazem, który sam powoli znika. Pętla wtyczki zatrzymywała się na błędzie i obraz zostawał. Teraz znika po ok. 5 s.
- **Pętla `UNION_ABI.DLL` działa co klatkę**. Składa się z ok. 110 części. W teście ze skryptami New Balance przechodzą wszystkie. Gdy któraś zawiedzie, wyłącza się tylko ona, a log podaje jej miejsce.
- **Ustawienia z `Gothic.ini`**: wtyczki czytają prawdziwe ustawienia gracza (np. sekcję `[AST]` z New Balance) i zapisują tam swoje. Sekcji, z których korzysta sam OpenGothic, nie zmieniają.
- Wtyczka dowiaduje się, czy to nowa gra, wczytany zapis, czy przejście do innego świata. Nowe w API modów: `savegame.game()`.
- Wtyczki pracują najwyżej ok. 60 razy na sekundę i nie zajmują więcej niż ok. 1/3 czasu klatki. Log podaje, ile im to zajmuje.
- Ok. 260 prostych funkcji silnika, których jeszcze nie ma, nic nie robi zamiast zatrzymywać wtyczkę. Log wymienia te, których wtyczka użyła.
- Czego jeszcze nie ma: zmiennych postaci z New Balance w zapisie gry oraz zmian w walce i ekwipunku, które wymagają tych brakujących funkcji.
- Wymaga nowego APK. Na telefonie jeszcze nie sprawdzone.

### Obce rozmowy i poziomy na początku New Balance (Union 0.9.2)

- **Naprawione**: na początku nowej gry w New Balance u Xardasa pojawiały się rozmowy z końca historii (np. o Świątyni Śniącego), a bohater dostawał kilkanaście poziomów i PN. Przyczyna: wtyczka, wołana przy śmierci postaci (`RX_CallOnDead`), czytała, kim jest `SELF`, a mod podawał jej „nikogo”. Ten „nikt” wracał potem do skryptu, więc skrypt śmierci (`ZS_DEAD`) uznawał, że zginął każdy boss po kolei, i dawał za to doświadczenie, wpisy i zdarzenia. Błąd doszedł w 0.9.0.
- `SELF`, `OTHER`, `HERO`, `VICTIM` i `ITEM` są teraz widoczne dla wszystkich funkcji z DLL.
- **Zapis z tej gry jest już zmieniony** (poziomy, zadania), trzeba zacząć nową grę.
- **`UNION_ABI.DLL` przechodzi start**: zatrzymywał się na sprawdzaniu wersji modyfikacji. Wtyczki mogą teraz czytać pliki tekstowe modyfikacji (`_work/data/scripts/ab_version.txt`) i sprawdzić, czy plik jest w archiwach gry (`vdf_fexists`, `vdf_searchfile`).
- Doszły funkcje, które wyłączały się w logu: `RX_ApplyProperOverlaysForNpc`, `Ext_RemoveFromSlot`, `Mdl_HasOverlayMds`, `RX_SetDeathCounter`, a w silniku `Npc_GetGuildAttitude`. Wtyczki dostają też zegar świata i obiekty pasków na ekranie.
- Nowy test `tests/mods/scripts_run.cpp` uruchamia prawdziwe skrypty modyfikacji razem z prawdziwym DLL. Cały start świata New Balance (1379 postaci) przechodzi w nim bez obcych zdarzeń, bohater ma poziom 0.
- Czego jeszcze nie ma: pracy `UNION_ABI.DLL` co klatkę (jego paski, mechaniki liczone na bieżąco). Zatrzymuje się na niebie i na animacjach modeli.
- Wymaga nowego APK. Na telefonie jeszcze nie sprawdzone.

### Wyrzucanie z gry przy nowej grze (Union 0.9.1)

- Naprawione wyrzucanie z gry podczas wczytywania nowej gry w New Balance, które doszło w 0.9.0. Świat wczytuje się w osobnym wątku, a skrypty wołały stamtąd funkcje z DLL, na co JavaScript nie był przygotowany. Teraz pracuje w nim jeden wątek naraz i zna rozmiar stosu każdego z nich.
- Z tego samego powodu żadna funkcja z DLL nie działała podczas wczytywania (`Maximum call stack size exceeded` w logu). To, co skrypty zapisują wtedy przy postaciach (np. `RX_SetNpcVar`), działa i zostaje po wejściu do świata.
- Wtyczki dostają start gry (Game_Init) przed pierwszą funkcją skryptów, tak jak w oryginale.
- Funkcja, która trzy razy zawiedzie z błędem skryptu, nie jest już wołana i nie zapełnia logu.
- Zmienne postaci z New Balance nie trafiają jeszcze do zapisu gry.
- Wymaga nowego APK. Na telefonie jeszcze nie sprawdzone.

### Funkcje skryptów z DLL i szybki start (Union 0.9.0)

- **Start**: `UNION_ABI.DLL` (serce New Balance) wczytuje się w ok. 3 s zamiast 45 s, zwykła wtyczka w ok. 1 s zamiast 2 s (pomiar na komputerze; na telefonie było 39 s). Rdzeń Uniona przeszukiwał 2 GB pamięci przy każdym hooku, bo nie dostawał miejsca blisko kodu gry. Do tego interpreter jest szybszy.
- **Skrypty wołają funkcje z DLL**: gdy skrypt gry użyje funkcji, której OpenGothic nie ma (np. `RX_SetNpcVar`), a wtyczka ją daje, działa teraz funkcja z DLL. `UNION_ABI.DLL` daje ich ponad 430. W próbie na komputerze, z udawanymi skryptami, ok. 390 wykonało się bez błędu. Nie znaczy to, że każda ma już skutek w grze.
- **Zmienne skryptów** leżą też w pamięci wtyczek i zmieniają się w obie strony. Wtyczka może wywołać funkcję skryptu.
- **Własne postacie modyfikacji**: wtyczka może mieć własną klasę postaci z dodatkowymi polami (tak robi New Balance).
- Wtyczka widzi, czy pliki gry istnieją (np. `AB_Scripts.vdf`), a jej okienka z komunikatami trafiają do logu.
- Doszły brakujące funkcje Windowsa, m.in. `strftime` i `GlobalMemoryStatusEx`, na których wtyczki się zatrzymywały.
- `ZMOUSEFIX` i `UNION_DX11_WINDPLUGIN` są na liście niepotrzebnych.
- Funkcja, która zawiedzie, jest wyłączana, a gra idzie dalej tak jak bez niej. Log pisze, która i dlaczego.
- Zakładka Union podaje, ile funkcji daje wtyczka i ile z nich gra już użyła.
- Czego jeszcze nie ma: hooków w środku silnika. `UNION_ABI.DLL` nie przechodzi jeszcze w próbie całego startu świata, bo sprawdza wersję skryptów New Balance, których na komputerze nie mam.
- Wymaga nowego APK. Na telefonie jeszcze nie sprawdzone.

### Obiekty gry w pamięci wtyczek (Union 0.8.0)

Wtyczka DLL widzi teraz grę tak, jak widziałaby ją w `Gothic2.exe`: obiekty leżą w pamięci w układzie oryginału, a wtyczka czyta i zmienia je wprost.

- **Postacie**: bohater, cel, postać w fokusie i postacie w pobliżu, z pozycją, atrybutami, gildią, poziomem, wrogiem, ochroną i zmiennymi skryptów (AIVAR).
- **Przedmioty**: plecak bohatera, rzecz lub skrzynia, na którą patrzysz.
- **Świat i gra**: lista postaci, czas, ustawienia, klasy obiektów.
- **W drugą stronę**: gdy wtyczka zmieni zdrowie, manę, AIVAR, ekwipunek albo nakładkę animacji, zmienia się to w grze.
- **Kod oryginału**: ok. 850 prostych funkcji Gothica 2 i 565 Gothica 1 działa wprost z pliku gracza na tych obiektach.
- Doszły strumienie biblioteki C++ i kilkadziesiąt funkcji Windowsa.
- Wynik na 30 wtyczkach uruchomionych jako prawdziwe DLL (test na komputerze): bez błędu działa 27, wcześniej 15. `UNION_ABI.DLL` z New Balance pierwszy raz się wczytuje i zatrzymuje dopiero przy starcie świata.
- To, że wtyczka działa bez błędu, nie znaczy, że robi już wszystko. Hooki w środku silnika (np. rysowanie ekwipunku czy menu) nadal czekają.
- Wymaga nowego APK. Na telefonie jeszcze nie sprawdzone.

### Obsługa Shw32.dll z Uniona 1.0m

- Rdzeń Uniona 1.0m działa teraz tak samo szybko jak poprzedni. Wcześniej wtyczki DLL startowały z nim 4-7 razy wolniej: zestaw zNoFriendlyFire + zParserExtender w ok. 26 s zamiast 4,5 s (pomiar na komputerze), a zUtilities jako DLL w ogóle się nie wczytywał.
- Powolne pętle rdzenia są teraz rozpoznawane po kodzie, a nie po adresie, więc inne wersje z takim samym kodem też przyspieszą. Gdy wersja jest nieznana, log to pisze.
- Wymaga nowego APK.

### Przyspieszanie gry w Unionie (Union 0.7.5)

- Mod **Fast Forward** (autor: Quple) jest częścią Uniona: przycisk przyspieszenia pojawia się na ekranie bez osobnego moda. Prędkość 1.0x-3.0x ustawia się jak dotąd w ustawieniach interfejsu, na klawiaturze działa Z.
- Włącza się go i wyłącza na liście wtyczek („Fast Forward”), od razu, bez ponownego startu moda.
- Zmiana tylko w skrypcie.

### Szybszy start Gothic 2 z wtyczkami (Union 0.7.4)

- Wtyczka DLL, która w ostatniej grze niczego nie zmieniła, nie jest już wczytywana przy każdym starcie. Jedna taka wtyczka potrafiła zająć 1,5-3,5 s (pomiar na komputerze).
- Pierwszy start po aktualizacji jest jeszcze wolny: gra musi raz sprawdzić każdą wtyczkę. Potem w zakładce Union mają stan „not loaded”. Wyłączenie i włączenie wtyczki sprawdza ją od nowa.
- Gdy żadna wtyczka DLL nie jest potrzebna, gra nie czyta też `Gothic2.exe` ani `Shw32.dll`, tak jak dotąd w Gothic 1.
- `zGamepad`, `JoyShockLibrary` i `Union_Hotbar_K` są na liście niepotrzebnych.
- Log podaje czasy: ile trwał start każdej wtyczki DLL, a od nowego APK też otwarcie archiwów, menu, mody i wczytanie świata (linie `[time]`).

### Czytelne podpisy paska doświadczenia (Union 0.7.2 i 0.7.3)

- Napisy paska XP (doświadczenie, LVL, LP) są białe, mają czarny obrys i na telefonie są o 30% większe, więc widać je na śniegu i na samym pasku.
- Na telefonie LVL i LP stoją na pasku: poziom po lewej, punkty nauki po prawej, w środku jego wysokości (0.7.3). Ręcznie ustawione pozycje tych dwóch napisów są raz kasowane, potem można je znowu zmienić.
- Nowe ustawienia w zakładce Union → XP Bar: `textSizePercent` (wielkość napisów) i `bTextOutline` (obrys).
- Zmiana tylko w skrypcie.

### Zakładki wtyczek w oknie modów (Union 0.7.1)

- Zakładka **Union** ma u góry rząd zakładek, po jednej na wtyczkę. Pod nim widać tylko wybraną: włącznik, stan i jej ustawienia. Kolor nazwy to stan wtyczki.
- Wtyczki niepotrzebne w OpenGothic są razem w ostatniej zakładce „Not needed”.
- Okno pamięta ostatnio wybraną zakładkę.
- Wtyczka, która coś rysuje, ale zgłasza błąd, ma teraz stan „działa częściowo”, a nie „działa”.
- Zmiana tylko w skrypcie, APK z 0.7.0 wystarczy.

### Pozostałe wtyczki z paczki (Union 0.7.0)

Mod robi je sam, z ustawieniami i obrazkami wtyczek, więc nie potrzebują plików exe ani `Shw32.dll`. Każda ma swoją stronę w *Ustawienia → Pluginy*.

- **SplashDamage** (AoEWeaponDamage): cios bronią trafia też innych wrogów w zasięgu, domyślnie za 10% obrażeń. Sojuszników i neutralnych nie rusza.
- **FreeAim**: łuk, kusza i lecące czary strzelają tam, gdzie patrzy kamera, z celownikiem na środku ekranu. Przy namierzonym celu wszystko działa po staremu.
- **HackChest**: zamek otworzysz siłą, zręcznością albo magią. Trzy przyciski pojawiają się, gdy patrzysz na zamkniętą skrzynię lub drzwi.
- **QuickLoot**: przycisk „ZBIERZ” zabiera od razu wszystko z ciała albo skrzyni i pokazuje listę.
- **zMarkItems**: obrazki na nieprzeczytanych dokumentach, nowych rzeczach i tych, których masz więcej.
- **zMiscUtils**: liczba w nazwie („Złoto (x99)”), nazwa czaru na zwoju, usuwanie zużytych kluczy, najnowsze zadania na górze, długość godziny, kroki w bok bez obrotu, pomijanie całej rozmowy (przytrzymaj palec). Bez „FastFood”.
- **zTorchControl**: przycisk pochodni, pochodnia wraca po teleporcie, dalekie pochodnie znikają.
- **AcrobaticSwitch**: przycisk „SKOK” zmienia rodzaj skoku.
- **SoundDialogFocus**: dźwięki otoczenia są cichsze w rozmowie.
- **MSAPISynthDialogs**: kwestie bez nagrania czyta syntezator telefonu.
- Niepotrzebne w OpenGothic, z wyjaśnieniem na liście: DMusic8, FixSoundManager, zFastSaveLoadGame, TimedOverlays, Hotbar, EngineFixes, zBugFixes, Gothic1_Fix, UnfuckedFlyingCreatures, zParserExtender, GothicRichPresence.
- Nowe dla modów: `rules`, `focus`, `touch.buttons`, `inventory.icons` i kilka metod postaci, opis w [docs/MODS.md](docs/MODS.md).
- Wymaga nowego APK. Skrypty sprawdzone w testach na komputerze, w samej grze na telefonie jeszcze nic z tego nie było uruchamiane.
- Poprawka budowania: brakowało dwóch funkcji (`gameRules`, `touchButtons`), przez co APK się nie składało.

### Lista: czego wtyczki Uniona potrzebują od silnika

- [docs/UNION_LISTA.md](docs/UNION_LISTA.md): funkcje, hooki i pola obiektów, których używa 29 wtyczek z paczki i `UNION_ABI.DLL` z New Balance, z kolejnością prac.
- `tools/union/api_list.py` robi tę listę z plików DLL. W grze nic się nie zmienia, nowe APK nie jest potrzebne.

### Osobny katalog zapisów dla każdej modyfikacji

- Zapisy moda są teraz w `Saves/<nazwa pliku .ini>/`, np. `Saves/Odyssee_PL/`, tam gdzie dotąd leżały wszystkie zapisy (pliki aplikacji albo folder gry, zależnie od ustawienia „Lokalizacja”).
- Dotyczy też Archolos, Gothic II bez dodatku i modów ze Spine, bo gra uruchamia je tak samo. Zwykły Gothic i Gothic II z dodatkiem zostają bez zmian.
- Dotychczasowe zapisy moda gra przenosi do jego katalogu przy pierwszym starcie. Niczego nie nadpisuje: gdy numer jest zajęty, zapis dostaje wolny.
- Eksport, import i zmiana lokalizacji zapisów obejmują nowe katalogi. Stare archiwa ZIP z zapisami dalej działają.
- Starsza wersja aplikacji nie zobaczy zapisów w nowych katalogach.
- Wymaga nowego APK. Sprawdzone w testach na komputerze, na telefonie jeszcze nie.

### Wybór modyfikacji na kafelku gry

- Okno „Którą wersję uruchomić?” ma nowe pole **Modyfikacja**. Otwiera ono listę wszystkich modów, których pliki `.ini` są w folderze `System` gry, z tytułem i wersją z pliku.
- W Gothic i Kronikach Myrtany okno pojawia się dopiero wtedy, gdy jest jakiś mod. Bez modów gra startuje od razu, jak dotąd.
- Ostatni mod jest zapamiętany dla każdego kafelka, widać go na nim („Modyfikacja: ...”) i w polu okna. Wystarczy wtedy „Graj”.
- Listę otwiera też menu „⋮” → **Wybierz modyfikację**. Gdy modów nie ma, launcher pisze, gdzie skopiować pliki (`.ini` do `System`, `.mod` do `Data/ModVDF`).
- Gdy brakuje plików wymienionych w `.ini`, lista to pokazuje, a przed startem jest ostrzeżenie z ich nazwami.
- Każdy mod ma osobne zapisy gry. Działa dla Gothic, Gothic II i Kronik Myrtany (New Balance i Gothic 3 mają własne silniki).
- Pliki `.MOD` pisane wielkimi literami są już rozpoznawane jako mody; wcześniej wczytywały się także do gry bez modyfikacji.
- Wymaga nowego APK. Sprawdzone w testach na komputerze, na telefonie jeszcze nie.

### Mod Union 0.6.0: Adv Inventory

- **Union_Adv_Inventory** działa w Gothic 1 i 2, w dotykowym plecaku OpenGothic. Ikony, wygląd kratek i menu pochodzą z paczki gracza, reguły kategorii są takie jak we wtyczce.
- **Kategorie**: 20 zakładek pod listą (albo obok niej), puste są przygaszone. Działają też w skrzyniach, handlu i przy przeszukiwaniu ciał.
- **Przyciski przy przedmiocie**: gwiazdka (ulubione), lupa (szukanie po nazwie, bez polskich znaków też), kategoria (przenosi przedmiot do zakładki, której potem dotkniesz; „Wszystkie rzeczy” cofa) i historia (co przybyło i ubyło).
- **Nowe przedmioty** mają napis „Nowy”, dopóki ich nie wybierzesz. Zakładka z ostatnimi 15 zdobytymi.
- **Porównanie broni**: obok liczb widać różnicę względem noszonej.
- Ulubione i własne kategorie są wspólne dla wszystkich zapisów, historia i nowe przedmioty należą do zapisu gry.
- Ustawienia: **Ustawienia → Pluginy → Union Advanced Inventory**.
- Nie ma: kursora myszy, zmiany rozmiaru i miejsca list, obracania przedmiotu, listy rzeczy nie na sprzedaż.
- Wymaga nowego APK. Sprawdzone w testach na komputerze, w grze jeszcze nie.
- Dla modów JS: obiekt `inventory` i zdarzenia `inventory:*`.

### Zacięcia na dworze, przy drzewach

- Gra sprawdzała wokół bohatera, co osłania ziemię przed deszczem: co 1,2 m drogi ok. 64 promienie naraz (do 96 w jednej klatce), a do każdego listę koron wszystkich drzew świata. Robiła to też bez deszczu i przy deszczu wyłączonym w ustawieniach.
- Teraz robi to tylko wtedy, gdy pada albo ziemia jeszcze schnie, najwyżej 48 promieni w klatce i tylko z drzewami w pobliżu.
- Wymaga nowego APK. W grze jeszcze niesprawdzone.

### Archiwa gry w wolnej pamięci RAM

- Po starcie gra wczytuje w tle archiwa (dźwięki, animacje, tekstury, dialogi) do wolnego RAM-u, od najmniejszych. Pierwszy cios, dźwięk czy dialog nie czeka już wtedy na pamięć telefonu.
- Zajmuje najwyżej ćwierć wolnego RAM-u (do 1,5 GB). Gdy wolnego jest mniej niż 1 GB, nie robi nic. System sam odzyskuje tę pamięć, gdy potrzebuje jej inna aplikacja.
- W logu: `read ahead: ... MB of the archives are in the memory`.
- Wymaga nowego APK. Działa na telefonie: w RAM-ie jest 916 MB archiwów, przycięć jest wyraźnie mniej.

### Mod Union 0.5.1: szybszy start, mniej przycięć

- **Start gry**: zestaw XP Bar + zUtilities + Ognik + zUnionUtils uruchamia się w teście na komputerze w ok. 10 ms zamiast ok. 2 s.
- **Union_XP_Bar** rysuje teraz sam mod. Obraz jest taki sam jak z oryginalnej wtyczki (704 porównane obrazy). Działa też chowanie paska: Shift+H, gdy pozwala na to ustawienie.
- **zUnionUtils** naprawia okno oryginalnego programu, więc w OpenGothic jest niepotrzebna i nie jest już uruchamiana.
- Plik exe gry i `Shw32.dll` są wczytywane tylko dla wtyczek, które naprawdę w nich działają.
- Pozostałe wtyczki DLL startują szybciej: zwykle ok. 70 ms zamiast 400 ms (wymaga nowego APK). zNoFriendlyFire i zViewExtender nadal potrzebują 1-2 s.
- **W grze** (wymaga nowego APK): liczby obrażeń nie tworzą już nowej czcionki w każdej klatce, a ikony zUtilities wczytują się w tle zaraz po wejściu do świata.
- Dla modów JS: `screen.preload(names)`.

## 24.12.2026

### Mod Union 0.5.0: zUtilities

- **zUtilities** działa w Gothic 1 i 2. Obrazki i menu pochodzą z paczki gracza, zasady są napisane od nowa.
- **Kolory**: imiona (wróg czerwony, zły na bohatera pomarańczowy, przyjaciel zielony, towarzysz błękitny, przyjazna gildia jasnozielony), skrzynie i drzwi (klucz, wytrych, otwarte, puste), przedmioty, których zabranie ktoś zauważy, i nieprzeczytane księgi na pulpitach.
- **Obrażenia**: wyskakujące liczby z ikoną i kolorem rodzaju obrażeń, w dwóch stylach. Trafienia krytyczne są czerwone.
- **Paski**: pasek życia nad postacią, liczby na paskach, ochrona celu, podgląd leczenia w plecaku.
- **Plecak**: ikony rodzajów przedmiotów, oznaczona amunicja noszonego łuku, większy model przedmiotu.
- **Reszta**: kolory nowych i zmienionych wpisów w dzienniku, godzina telefonu i gry, liczba strzał, przypomnienie o zapisie, ikona kradzieży kieszonkowej (Gothic 2), zamek, który pamięta kombinację, szerokie okna dialogów, deptanie chrząszczy, przyspieszanie czasu, alternatywny szybki zapis.
- Menu wtyczki (**Ustawienia → Pluginy → zUtilities**) ma polskie nazwy i opisy.
- Nie ma: wczytania zapisu od razu po starcie gry, koloru zaznaczonej kwestii, przesuwania pasków i poleceń konsoli.
- Zapis gry przechowuje też dane modów i nieprzeczytane wpisy dziennika. Starsze zapisy działają.
- Sprawdzone w teście na komputerze, w grze jeszcze nie.
- Dla modów JS: `hud`, `savegame`, zdarzenia `hud:focus`, `hud:label`, `combat:damage`, `player:use`, `effects.sound`, teksty i obrazki w miejscu świata w `screen.draw`.

### Mod Union 0.4.0: Ognik (Płomyk) (`87ceca2e`)

- **Union_Ognik** działa w Gothic 1 i 2: ognik lata za bohaterem, zbiera przedmioty w promieniu 20 m i przynosi rzeczy z ciał.
- Przywołanie: **Shift+F5** (jak na PC), **Ustawienia → Pluginy → Płomyk → Przywołany** albo komenda `ognik`. Amulet nie jest potrzebny, tak jak w oryginalnej wtyczce.
- Prędkość, zasięg, kategorie i wygląd są takie jak we wtyczce. Przełączniki „Zbiera…” z jej menu działają. Z pomieszczeń domyślnie nie zbiera.
- Dodatkowy przełącznik „Świeci w ciemności” (tego oryginał nie ma).
- Ognik to efekt, a nie postać: nikt go nie atakuje i nie trafia do zapisu gry. Po wczytaniu i zmianie świata wraca sam.
- Wystarczy sama wtyczka `Union_Ognik.vdf`: do ognika nie trzeba pliku exe ani `Shw32.dll`.
- Sprawdzone w grze na telefonie.
- Dla modów JS: obiekt `effects` (cząsteczki i światła w świecie), `items.nearby` wokół dowolnego miejsca, `items.pickup` z `fetched`, `world.isPaused`.

### Mod Union 0.3.0: Pluginy w ustawieniach gry (`6fb34bb6`)

- Nowa kategoria **Pluginy** w ustawieniach: lista wtyczek ze stanem, włączanie i wyłączanie, ustawienia każdej z nich.
- Opcje i nazwy pochodzą ze skryptów wtyczek (`.D`), tak jak w „Union & Plugins” na PC. Czyta je mały interpreter Daedalusa w JavaScript.
- Zmiana ustawienia działa od razu po powrocie do gry. Włączenie lub wyłączenie wtyczki zatwierdza przycisk „Zastosuj teraz”.
- Dla wszystkich modów JS: `menu.page` (własna strona w ustawieniach gry) i `GothicJS.restart()`.
- Na razie tylko w interfejsie dotykowym.

### Mod Union 0.2.0: pasek doświadczenia i wtyczki Uniona 1.0 (`62085f6e`, `5a3d3264`)

- **Union_XP_Bar** rysuje pasek doświadczenia, poziom i punkty nauki, w Gothic 1 i 2. Na telefonie pasek stoi między życiem a maną.
- **zNoFriendlyFire**: bohater i jego drużyna nie ranią się nawzajem, w Gothic 1 i 2. Część od celowania jeszcze nie działa. Sprawdzone w teście, w grze jeszcze nie.
- Wtyczki Uniona 1.0 działają z prawdziwym `Shw32.dll` gracza z folderu `System`.
- Ustawienia wtyczek w zakładce Union w okienku modów.
- Szybsze ładowanie wtyczek: zNoFriendlyFire w teście na komputerze 6,7 s → 1,5 s.
- Dla modów JS: `screen.draw`, `screen.textSize`, `screen.size`, zdarzenie `combat:hit`, `npc.attitude`, `npc.target`, `player.experienceNext`, `player.learningPoints`, `world.symbol`.

### Mod Union 0.1.0: pierwsza wersja (`ab9bb215`, `4df4398b`)

- Własny interpreter x86 i program ładujący DLL. Wtyczki pracują w osobnej pamięci i nie mają dostępu do pamięci gry.
- Obiekt `union` w skryptach JavaScript i wbudowany mod Union, który uruchamia wtyczki.
- **ImproveWeaponDamageAssignment** działa w Gothic 1 i 2.
- Zakładka **Union** pokazuje stan każdej wtyczki. Gdy silnik nie ma Uniona, mod mówi o tym wprost.

### Mody (`92fe480e`)

- Naprawione: stary zip w folderze modów zasłaniał nowszy mod wbudowany w grę. Teraz wygrywa nowsza wersja.
- Naprawione: usunięcie moda w launcherze wyłączało też wbudowany mod o tej samej nazwie.

### Budowanie w Termux (`ce0e09ac` … `8339f71e`)

- Każdy APK jest podpisany jednym kluczem (`~/.opengothic/gothic.keystore`), więc nowy instaluje się na starym.
- `update.sh` pobiera i buduje tylko gałąź `Onion`, w folderze, w którym leży. Zmieniony submoduł już go nie zatrzymuje.
- `build-termux.sh` sam znajduje NDK i ustawienia Gradle z wcześniejszych buildów na telefonie.
- Gotowy plik to `Download/Gothic-Onion.apk`, poprzedni zostaje jako `Gothic-Onion-poprzedni.apk`.
- Skrypt sprawdza, czy w APK jest aktualny silnik, a po błędzie podaje krok, który się nie udał.
- Błąd w New Balance lub Gothic 3 nie blokuje budowania OpenGothic.

## Stan wtyczek

| Wtyczka | Stan |
|---|---|
| ImproveWeaponDamageAssignment | działa |
| Union_Ognik (UNION_WISP_H) | działa |
| zUtilities | działa |
| Union_XP_Bar | działa |
| Union_Adv_Inventory | działa |
| zNoFriendlyFire | ciosy tak, celowanie jeszcze nie |
| zBinkFix | niepotrzebna, OpenGothic sam odtwarza filmy |
| zUnionUtils | niepotrzebna, naprawia okno oryginalnego programu |
| Union_Hotbar, Union_TimedOverlays, FreeAim, SplashDamage i inne | ładują się, ale jeszcze nic nie zmieniają w grze |
| zBugFixes, zMarkItems, zMiscUtils, zTorchControl, Union_QuickLoot | nie ładują się, brakuje części biblioteki C++ |
| FixSoundManager | nie ładuje się |

## Czego potrzeba na telefonie

- `System/Gothic2.exe` (2.6 fix), dla Gothic 1 `System/GothicMod.exe` (1.08k)
- `System/Shw32.dll` dla wtyczek Uniona 1.0
- wtyczki w `Data/Plugins` (`.vdf`) albo w `System/Autorun` (`.dll`)

Te pliki pochodzą z gry i z Uniona gracza. Nie ma ich w repozytorium ani w APK.
