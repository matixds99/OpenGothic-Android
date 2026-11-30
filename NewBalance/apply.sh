#!/usr/bin/env bash
# Gothic II: New Balance - the changes of the port lie in this folder with the same paths as in the repository.
# The app has TWO engines (two native libraries): the pristine one of borsuczyna (Gothic 1, Gothic II, Chronicles of Myrtana)
# and ours (the tile New Balance). So the script has two modes:
#   bash NewBalance/apply.sh          the whole overlay over the tree  -> the tree of the engine of New Balance (libGothic2NotrNB.so)
#   bash NewBalance/apply.sh shell    only the Java shell of the app (launcher with the 4th tile, NbGameActivity, manifest, cover)
#                                     -> the tree of the app, whose engine stays the pristine one of borsuczyna
set -euo pipefail
cd "$(dirname "$0")/.."
mode="${1:-engine}"
count=0
while IFS= read -r -d '' f; do
  if [ "$mode" = "shell" ]; then
    case "$f" in
      ./android/java/*|./android/launcher-assets/*) ;;
      *) continue ;;
    esac
  fi
  mkdir -p "$(dirname "$f")"
  cp -f "NewBalance/$f" "$f"
  count=$((count+1))
done < <(cd NewBalance && find . -type f ! -name apply.sh ! -name NB_README.md -print0)
echo "New Balance ($mode): $count files copied over the tree"

if [ "$mode" = "shell" ]; then
  # NbGameActivity = GameActivity of the tree, only with the other library (and its own process); no copy to keep in step
  sed -e 's/final class GameActivity/final class NbGameActivity/' \
      -e 's/System.loadLibrary("Gothic2Notr")/System.loadLibrary("Gothic2NotrNB")/' \
      android/java/org/opengothic/app/GameActivity.java > android/java/org/opengothic/app/NbGameActivity.java
  grep -q 'Gothic2NotrNB' android/java/org/opengothic/app/NbGameActivity.java
  # the same for the manifest: the element of GameActivity again, with the new name, process and library
  python3 - <<'PY'
import re
p = "android/AndroidManifest.xml"
s = open(p, encoding="utf-8").read()
m = re.search(r'[ \t]*<activity android:name="org\.opengothic\.app\.GameActivity".*?</activity>\n', s, re.S)
assert m, "GameActivity not found in the manifest"
b = m.group(0)
nb = (b.replace("org.opengothic.app.GameActivity", "org.opengothic.app.NbGameActivity")
       .replace('android:process=":game"', 'android:process=":nb"')
       .replace('android:value="Gothic2Notr"', 'android:value="Gothic2NotrNB"'))
assert "NbGameActivity" in nb and ":nb" in nb and "Gothic2NotrNB" in nb
s = s[:m.end()] + "        <!-- New Balance: the engine with our changes (libGothic2NotrNB.so), the other one is for the rest of the games -->\n" + nb + s[m.end():]
open(p, "w", encoding="utf-8").write(s)
print("manifest: NbGameActivity added")
PY
fi
