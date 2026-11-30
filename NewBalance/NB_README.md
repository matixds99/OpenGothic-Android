# Gothic II: New Balance – nakładka

Ten folder zawiera **nasze pliki** (port New Balance, poprawki silnika, launcher z czwartym kafelkiem „Gothic II – New Balance”).
Ścieżki są takie same jak w repozytorium (`NewBalance/common/game/gamescript.cpp` → `common/game/gamescript.cpp`).
Reszta repozytorium to niezmieniony projekt borsuczyny.

Przed budowaniem: `bash NewBalance/apply.sh` (kopiuje pliki z tego folderu na drzewo projektu). Workflow `.github/workflows/debug.yml` robi to sam.

- Kafelek **New Balance** w launcherze ma własny folder gry (`NewBalance`) i nie pobiera niczego ze Steama; gra jest uruchamiana silnikiem z naszymi zmianami.
- Lista zmian: `NewBalance/CHANGELOG.md`, opis plików: `NewBalance/docs/NEW_BALANCE.md`.
