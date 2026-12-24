#!/data/data/com.termux/files/usr/bin/bash
# Builds in Termux one APK with three engines: OpenGothic (libGothic2Notr.so), Gothic II New Balance (submodule nb/,
# libGothic2NotrNB.so) and Gothic 3 (submodule g3/, libgothic3.so). The launcher shows a card for each engine.
# The first run configures CMake with the NDK toolchain of an earlier build on this phone (build/android/CMakeCache.txt of
# ~/Gothic, ~/OpenGothic-Android or another clone in the home folder), or with ANDROID_NDK.
#
# Usage:  bash scripts/build-termux.sh          - everything
#         bash scripts/build-termux.sh nb       - only rebuild New Balance (then pack the APK)
#         bash scripts/build-termux.sh g3       - only rebuild Gothic 3 (then pack the APK)
#         bash scripts/build-termux.sh og       - only OpenGothic (then pack the APK)
#         bash scripts/build-termux.sh clean    - everything, OpenGothic from the beginning (long)
#
# The APK is Download/Gothic-Onion.apk. The one of the last build becomes Gothic-Onion-poprzedni.apk before anything is built, so
# what is there under the first name after an error is never an old one. At the end the APK is compared with the sources: when the
# engine in it is not the one of this commit, OpenGothic is built from the beginning, once.
#
# Every APK is signed with one key, so a new one installs over the old one: ~/.opengothic/gothic.keystore. The first run takes the
# key that has signed the APKs until now (~/.android/debug.keystore) or makes a new one. Keep a copy of this file: without it
# (Termux installed again) Android refuses the update. It is private, never put it in the repository.
# Another key: GOTHIC_KEYSTORE, GOTHIC_KEY_ALIAS, GOTHIC_STORE_PASSWORD, GOTHIC_KEY_PASSWORD (default: the same as the store).
set -e
OUT="${GOTHIC_OUT:-/storage/emulated/0/Download}"
NAME=Gothic-Onion
SRC="$(cd "$(dirname "$0")/.." && pwd)"
WHAT="${1:-all}"
case "$WHAT" in all|og|nb|g3|clean) ;; *) echo "Nie znam: $WHAT (all, og, nb, g3, clean)" >&2; exit 1 ;; esac

STEP="przygotowanie"
PROBLEMS=""
step() { STEP="$1"; echo "== $1"; }
finish() {
  local code=$?
  [ "$code" = 0 ] && return
  echo >&2
  echo "!!!! BUILD NIEUDANY (krok: $STEP). Nowego APK nie ma." >&2
  echo "!!!! W Download zostal najwyzej $NAME-poprzedni.apk, czyli STARA wersja. Przyczyna jest wyzej." >&2
}
trap finish EXIT
cache_get() { grep "^$2:" "$1" | head -1 | cut -d= -f2-; }
# the build folders of the clones on this phone
build_dirs() {
  local d
  for d in "$HOME"/Gothic/build/android "$HOME"/OpenGothic-Android/build/android "$HOME"/*/build/android "$HOME"/*/*/build/android; do
    if [ -d "$d" ] && [ "$d" != "$B" ]; then echo "$d"; fi
  done
}
# the cache of an earlier build whose NDK is still there
find_cache() {
  local d t
  build_dirs | while read -r d; do
    [ -f "$d/CMakeCache.txt" ] || continue
    t="$(cache_get "$d/CMakeCache.txt" CMAKE_TOOLCHAIN_FILE)"
    if [ -n "$t" ] && [ -f "$t" ]; then echo "$d/CMakeCache.txt"; break; fi
  done
}
B="$SRC/build/android"
export CMAKE_POLICY_VERSION_MINIMUM=3.5
cd "$SRC"

VERSION="$(git log -1 --format='%h %s' 2>/dev/null || echo '?')"
BRANCH="$(git symbolic-ref --quiet --short HEAD 2>/dev/null || echo '?')"
echo "== $SRC"
echo "== Galaz $BRANCH, $VERSION"
[ "$BRANCH" = Onion ] || echo "!! To nie jest galaz Onion"
mkdir -p "$OUT"
[ ! -f "$OUT/$NAME.apk" ] || mv -f "$OUT/$NAME.apk" "$OUT/$NAME-poprzedni.apk"

step "Klucz podpisu"
KEY="${GOTHIC_KEYSTORE:-$HOME/.opengothic/gothic.keystore}"
KEY_ALIAS="${GOTHIC_KEY_ALIAS:-androiddebugkey}"
STORE_PASS="${GOTHIC_STORE_PASSWORD:-android}"
KEY_PASS="${GOTHIC_KEY_PASSWORD:-$STORE_PASS}"
command -v keytool >/dev/null || { echo "Brak keytool (pkg install openjdk-17)" >&2; exit 1; }
if [ ! -f "$KEY" ]; then
  # a wrong path must not end with an APK that is signed with another key
  [ -z "$GOTHIC_KEYSTORE" ] || { echo "Brak pliku klucza GOTHIC_KEYSTORE: $KEY" >&2; exit 1; }
  mkdir -p "$(dirname "$KEY")"
  chmod 700 "$(dirname "$KEY")"
  # through a temporary file: a run that is stopped here does not leave half of a key
  rm -f "$KEY.tmp"
  if [ -f "$HOME/.android/debug.keystore" ]; then
    echo "Biore dotychczasowy klucz z ~/.android/debug.keystore"
    cp "$HOME/.android/debug.keystore" "$KEY.tmp"
  else
    echo "Tworze nowy klucz"
    keytool -genkeypair -keystore "$KEY.tmp" -storetype PKCS12 -storepass "$STORE_PASS" -keypass "$STORE_PASS" -alias "$KEY_ALIAS" \
      -keyalg RSA -keysize 2048 -validity 10950 -dname "CN=OpenGothic Android"
  fi
  chmod 600 "$KEY.tmp"
  mv "$KEY.tmp" "$KEY"
  echo "!! Zrob kopie pliku $KEY - bez niego nowy APK nie zainstaluje sie na starym"
fi
KEY="$(cd "$(dirname "$KEY")" && pwd)/$(basename "$KEY")"
KEY_INFO="$(LC_ALL=C keytool -J-Duser.language=en -list -v -keystore "$KEY" -storepass "$STORE_PASS" -alias "$KEY_ALIAS")" ||
  { echo "Nie moge otworzyc klucza $KEY (haslo albo alias): $KEY_INFO" >&2; exit 1; }
echo "$KEY"
echo "$KEY_INFO" | grep -m1 'SHA256:' || true

step "Submoduly OpenGothic"
# the patches that CMake applies change files of the submodules: when git cannot go to another commit, they are applied again
git submodule update --init --recursive -- lib || git submodule update --init --recursive --force -- lib

step "Konfiguracja CMake"
# CMake looks for new source files only when it runs again. Gradle has a CMake project of its own, which does it when this file is newer.
touch "$SRC/CMakeLists.txt"

if [ ! -f "$B/CMakeCache.txt" ]; then
  OG_CACHE="$(find_cache)"
  # ANDROID_NDK, when it is given, is what the user wants
  if [ -z "$ANDROID_NDK" ] && [ -n "$OG_CACHE" ]; then
    echo "== NDK z wczesniejszego buildu: $OG_CACHE"
    ARGS=(-DCMAKE_TOOLCHAIN_FILE="$(cache_get "$OG_CACHE" CMAKE_TOOLCHAIN_FILE)" -DANDROID_ABI=arm64-v8a -DANDROID_PLATFORM=android-24 -DCMAKE_BUILD_TYPE=Release)
    for k in CMAKE_MAKE_PROGRAM GLSLANGVALIDATOR ANDROID_NDK ANDROID_SDK_ROOT; do
      v="$(cache_get "$OG_CACHE" $k)"; [ -n "$v" ] && ARGS+=("-D$k=$v")
    done
  elif [ -n "$ANDROID_NDK" ] && [ -f "$ANDROID_NDK/build/cmake/android.toolchain.cmake" ]; then
    # bez OpenGothic-Android: toolchain z ANDROID_NDK (i opcjonalnie ANDROID_SDK_ROOT)
    ARGS=(-DCMAKE_TOOLCHAIN_FILE="$ANDROID_NDK/build/cmake/android.toolchain.cmake" -DANDROID_ABI=arm64-v8a -DANDROID_PLATFORM=android-24 -DCMAKE_BUILD_TYPE=Release -DANDROID_NDK="$ANDROID_NDK")
    [ -n "$ANDROID_SDK_ROOT" ] && ARGS+=(-DANDROID_SDK_ROOT="$ANDROID_SDK_ROOT")
    command -v ninja >/dev/null && ARGS+=(-DCMAKE_MAKE_PROGRAM="$(command -v ninja)")
    command -v glslangValidator >/dev/null && ARGS+=(-DGLSLANGVALIDATOR="$(command -v glslangValidator)")
  else
    echo "Nie ma wczesniejszego buildu w folderze domowym i brak ANDROID_NDK." >&2
    echo "Uruchom np.: ANDROID_NDK=~/android-ndk ANDROID_SDK_ROOT=~/android-sdk bash scripts/build-termux.sh" >&2
    exit 1
  fi
  echo "== Konfiguracja CMake: ${ARGS[*]}"
  cmake -S . -B "$B" -G Ninja "${ARGS[@]}"
else
  # every run: build.gradle is written by CMake, so changes of CMakeLists.txt only reach the APK after CMake ran again
  cmake -S . -B "$B"
fi

# what is set by hand for Gradle on this phone (the places of the SDK and CMake, aapt2 of Termux) is not made by CMake
for f in local.properties gradle.properties; do
  if [ ! -f "$B/OpenGothic-apk/$f" ]; then
    d="$(build_dirs | while read -r d; do if [ -f "$d/OpenGothic-apk/$f" ]; then echo "$d"; break; fi; done)"
    if [ -n "$d" ]; then echo "== $f z $d"; cp "$d/OpenGothic-apk/$f" "$B/OpenGothic-apk/$f"; fi
  fi
done

# an engine of a submodule: OpenGothic is built also without it
engine() {
  if ! has "$1"; then echo "!! Brak $3/ - APK bez $2"; return; fi
  step "Silnik $2"
  cmake --build "$B" --target "$1" -j2 || { echo "!! $2 sie nie zbudowal" >&2; PROBLEMS="$PROBLEMS $2 (w APK zostaje jego poprzednia wersja, jesli byla);"; }
}
has() { ninja -C "$B" -t targets all 2>/dev/null | grep -q "^$1:"; }
case "$WHAT" in all|clean|nb) engine nb-engine "New Balance" nb ;; esac
case "$WHAT" in all|clean|g3) engine g3-engine "Gothic 3" g3 ;; esac

# the hooks of libadrenotools (custom GPU drivers, Turnip): CMakeLists.txt copies them to gpu-jni only in its target gpu-hooks,
# which the target OpenGothic-apk depends on - Gradle below does not build it, and without the hooks the launcher keeps the
# driver of the phone (GpuDriver.prepareEngine: "none")
if has gpu-hooks; then step "Haki sterownikow GPU (Turnip)"; cmake --build "$B" --target gpu-hooks -j2
else echo "!! Brak celu gpu-hooks - APK bez wlasnych sterownikow GPU"; fi

step "OpenGothic i pakowanie APK"
GRADLE="${GRADLE:-$HOME/gradle-8.9/bin/gradle}"
[ -x "$GRADLE" ] || GRADLE="$(command -v gradle || true)"
[ -n "$GRADLE" ] || { echo "Brak Gradle (~/gradle-8.9 albo pkg install gradle)" >&2; exit 1; }
if [ -z "$ANDROID_SDK_ROOT" ] && [ -z "$ANDROID_HOME" ]; then ANDROID_SDK_ROOT="$(cache_get "$B/CMakeCache.txt" ANDROID_SDK_ROOT)"; fi
[ -n "$ANDROID_SDK_ROOT" ] && export ANDROID_HOME="$ANDROID_SDK_ROOT"
# build.gradle of Tempest signs with the key of these variables, without them with the key of ~/.android
export TEMPEST_KEYSTORE="$KEY" TEMPEST_KEY_ALIAS="$KEY_ALIAS" TEMPEST_STORE_PASSWORD="$STORE_PASS" TEMPEST_KEY_PASSWORD="$KEY_PASS"
APK="$B/OpenGothic-apk/build/outputs/apk/release/OpenGothic-apk-release.apk"
LIB=lib/arm64-v8a/libGothic2Notr.so
pack() {
  rm -f "$APK"                       # what is packed is always new
  "$GRADLE" -p "$B/OpenGothic-apk" --no-daemon --max-workers=2 "-Dorg.gradle.jvmargs=-Xmx3g -Dfile.encoding=UTF-8" assembleRelease
  [ -f "$APK" ] || { echo "Gradle nie zrobil $APK" >&2; return 1; }
}
clean() { rm -rf "$B/OpenGothic-apk/.cxx" "$B/OpenGothic-apk/build"; }

# The mods that are a part of the program are in the engine byte by byte (cmake/embedmods.cmake): the longest line of each of their
# files has to be in the library of the APK. 0: it is the engine of these sources, 1: it is an old one, 2: it cannot be checked
check() {
  local tmp id f line missing=0
  tmp="$(mktemp -d)"
  if command -v unzip >/dev/null; then unzip -p "$APK" "$LIB" > "$tmp/lib.so" 2>/dev/null || true
  elif command -v jar >/dev/null; then (cd "$tmp" && jar xf "$APK" "$LIB" && mv "$LIB" lib.so) || true; fi
  if [ ! -s "$tmp/lib.so" ]; then rm -rf "$tmp"; return 2; fi
  for id in $(sed -n 's/^embed_builtin_mods([^ ]* \(.*\))$/\1/p' CMakeLists.txt); do
    while read -r f; do
      line="$(LC_ALL=C awk 'length($0)>length(l) { l=$0 } END { print l }' "$f" | tr -d '\r')"
      [ -n "$line" ] || continue
      LC_ALL=C grep -aqF -e "$line" "$tmp/lib.so" || { echo "!! W APK nie ma aktualnego $f"; missing=1; }
    done < <(find "mods/$id" -type f \( -name '*.js' -o -name '*.json' \))
  done
  rm -rf "$tmp"
  return $missing
}

[ "$WHAT" != clean ] || clean
pack
step "Sprawdzam, czy APK ma aktualny silnik"
result=0; check || result=$?
if [ "$result" = 1 ]; then
  step "APK ma stary silnik: buduje OpenGothic od poczatku (to potrwa)"
  clean
  pack
  step "Sprawdzam jeszcze raz"
  result=0; check || result=$?
  [ "$result" != 1 ] || { echo "APK nadal ma stary silnik" >&2; exit 1; }
fi
if [ "$result" = 0 ]; then echo "OK, wersja z $VERSION"
else PROBLEMS="$PROBLEMS nie sprawdzono wersji silnika w APK (pkg install unzip);"; fi

step "Podpis"
APKSIGNER="$(command -v apksigner || ls -d "$ANDROID_HOME"/build-tools/*/apksigner 2>/dev/null | tail -1 || true)"
if [ -n "$APKSIGNER" ]; then
  want="$(echo "$KEY_INFO" | grep -m1 'SHA256:' | sed 's/.*SHA256://' | tr -d ' :' | tr 'A-F' 'a-f')"
  if got="$("$APKSIGNER" verify --print-certs "$APK")"; then
    case "$got" in
      *"$want"*) echo "== Podpis sprawdzony" ;;
      *) echo "APK jest podpisany innym kluczem niz $KEY" >&2; exit 1 ;;
    esac
  else
    echo "!! apksigner nie sprawdzil podpisu" >&2
  fi
fi

step "Kopiowanie APK"
cp -f "$APK" "$OUT/$NAME.apk"
echo
echo "== Gotowe: $OUT/$NAME.apk"
echo "== Wersja: $VERSION"
ls -l "$OUT/$NAME.apk"
if [ -n "$PROBLEMS" ]; then echo "!! Uwagi:$PROBLEMS" >&2; fi
