# Gothic II: New Balance – nakładka

Ten folder zawiera **nasze pliki** (port New Balance, poprawki silnika, launcher z czwartym kafelkiem „Gothic II – New Balance”).
Ścieżki są takie same jak w repozytorium (`NewBalance/common/game/gamescript.cpp` → `common/game/gamescript.cpp`).
Reszta repozytorium to niezmieniony projekt borsuczyny.

Aplikacja ma **dwa silniki** (dwie biblioteki natywne w jednym APK):
- `libGothic2Notr.so` – czysty silnik borsuczyny (Gothic 1, Gothic II, Kroniki Myrtany), uruchamiany przez `GameActivity` (proces `:game`);
- `libGothic2NotrNB.so` – silnik z naszymi zmianami (drzewo borsuczyny + cały folder `NewBalance/`), uruchamiany przez `NbGameActivity` (proces `:nb`) po kliknięciu kafelka New Balance.

`bash NewBalance/apply.sh` – cały folder na drzewo (silnik NB); `bash NewBalance/apply.sh shell` – tylko powłoka Java (launcher, `NbGameActivity` generowana z `GameActivity`, manifest, okładka). Workflow `.github/workflows/debug.yml` buduje oba silniki sam.

- Kafelek **New Balance** w launcherze ma własny folder gry (`NewBalance`) i nie pobiera niczego ze Steama; gra jest uruchamiana silnikiem z naszymi zmianami.
- Lista zmian: `NewBalance/CHANGELOG.md`, opis plików: `NewBalance/docs/NEW_BALANCE.md`.
