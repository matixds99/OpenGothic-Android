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
#
# Every APK is signed with one key, so a new one installs over the old one: ~/.opengothic/gothic.keystore. The first run takes the
# key that has signed the APKs until now (~/.android/debug.keystore) or makes a new one. Keep a copy of this file: without it
# (Termux installed again) Android refuses the update. It is private, never put it in the repository.
# Another key: GOTHIC_KEYSTORE, GOTHIC_KEY_ALIAS, GOTHIC_STORE_PASSWORD, GOTHIC_KEY_PASSWORD (default: the same as the store).
set -e
OUT=/storage/emulated/0/Download
SRC="$(cd "$(dirname "$0")/.." && pwd)"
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

echo "== Klucz podpisu"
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

echo "== Submoduly (OpenGothic, New Balance, Gothic 3)"
git submodule update --init --recursive -- lib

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
  echo "== Odswiezam konfiguracje CMake"
  cmake -S . -B "$B"
fi

# what is set by hand for Gradle on this phone (the places of the SDK and CMake, aapt2 of Termux) is not made by CMake
for f in local.properties gradle.properties; do
  if [ ! -f "$B/OpenGothic-apk/$f" ]; then
    d="$(build_dirs | while read -r d; do if [ -f "$d/OpenGothic-apk/$f" ]; then echo "$d"; break; fi; done)"
    if [ -n "$d" ]; then echo "== $f z $d"; cp "$d/OpenGothic-apk/$f" "$B/OpenGothic-apk/$f"; fi
  fi
done

WHAT="${1:-all}"
has() { ninja -C "$B" -t targets all 2>/dev/null | grep -q "^$1:"; }
if [ "$WHAT" = all ] || [ "$WHAT" = nb ]; then
  if has nb-engine; then echo "== Silnik New Balance"; cmake --build "$B" --target nb-engine -j2
  else echo "!! Brak nb/ - APK bez New Balance"; fi
fi
if [ "$WHAT" = all ] || [ "$WHAT" = g3 ]; then
  if has g3-engine; then echo "== Silnik Gothic 3"; cmake --build "$B" --target g3-engine -j2
  else echo "!! Brak g3/ - APK bez Gothic 3"; fi
fi

# the hooks of libadrenotools (custom GPU drivers, Turnip): CMakeLists.txt copies them to gpu-jni only in its target gpu-hooks,
# which the target OpenGothic-apk depends on - Gradle below does not build it, and without the hooks the launcher keeps the
# driver of the phone (GpuDriver.prepareEngine: "none")
if has gpu-hooks; then echo "== Haki sterownikow GPU (Turnip)"; cmake --build "$B" --target gpu-hooks -j2
else echo "!! Brak celu gpu-hooks - APK bez wlasnych sterownikow GPU"; fi

echo "== OpenGothic + pakowanie APK"
GRADLE="${GRADLE:-$HOME/gradle-8.9/bin/gradle}"
[ -x "$GRADLE" ] || GRADLE="$(command -v gradle || true)"
[ -n "$GRADLE" ] || { echo "Brak Gradle (~/gradle-8.9 albo pkg install gradle)" >&2; exit 1; }
if [ -z "$ANDROID_SDK_ROOT" ] && [ -z "$ANDROID_HOME" ]; then ANDROID_SDK_ROOT="$(cache_get "$B/CMakeCache.txt" ANDROID_SDK_ROOT)"; fi
[ -n "$ANDROID_SDK_ROOT" ] && export ANDROID_HOME="$ANDROID_SDK_ROOT"
# build.gradle of Tempest signs with the key of these variables, without them with the key of ~/.android
export TEMPEST_KEYSTORE="$KEY" TEMPEST_KEY_ALIAS="$KEY_ALIAS" TEMPEST_STORE_PASSWORD="$STORE_PASS" TEMPEST_KEY_PASSWORD="$KEY_PASS"
"$GRADLE" -p "$B/OpenGothic-apk" --no-daemon --max-workers=2 "-Dorg.gradle.jvmargs=-Xmx3g -Dfile.encoding=UTF-8" assembleRelease
APK="$B/OpenGothic-apk/build/outputs/apk/release/OpenGothic-apk-release.apk"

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

mkdir -p "$OUT"
cp -f "$APK" "$OUT/Gothic.apk"
echo "== Gotowe: $OUT/Gothic.apk"
ls -l "$OUT/Gothic.apk"
