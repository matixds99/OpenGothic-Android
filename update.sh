#!/usr/bin/env bash
# Pobiera najnowsza galaz touch-ui (Union, dawniej Onion) razem z submodulami i buduje APK w Termux:
#   bash update.sh
#
#   Gotowy plik: Download/OpenGothic.apk
#
#   g3 -> dev, reszta submodulow -> zapisane commity
#
# Skrypt pracuje na repo, w ktorym lezy, i buduje tylko galaz touch-ui. Lokalne zmiany w plikach repo sa odrzucane.
# Galaz Gothic ma swoj wlasny update.sh w swoim repo.
set -euo pipefail

BRANCH="touch-ui"
G3_BRANCH="dev"

log()  { printf '\033[1;32m==>\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m[!]\033[0m %s\n' "$*" >&2; }
die()  { printf '\033[1;31m[X]\033[0m %s\n' "$*" >&2; exit 1; }

# galaz submodulu, ktory nie stoi na zapisanym commicie
branch_for() {
  case "$1" in
    g3) echo "$G3_BRANCH" ;;
  esac
}

# zagniezdzone submoduly; laty CMake (Tempest, ZenKit) zmieniaja ich pliki, wiec gdy git nie moze przejsc na nowy commit,
# te zmiany sa odrzucane, a CMake naklada laty jeszcze raz
nested() {
  git -C "$1" submodule sync --quiet --recursive
  git -C "$1" submodule update --init --recursive ||
    git -C "$1" submodule update --init --recursive --force
}

# silnik z wlasna galezia (g3): bez niego OpenGothic tez sie zbuduje, wiec blad jest tylko ostrzezeniem
update_engine() {
  local path="$1" branch="$2"
  if [ ! -e "$path/.git" ]; then
    git submodule update --init -- "$path" || return 1
  fi
  git -C "$path" fetch origin "+refs/heads/$branch:refs/remotes/origin/$branch" || return 1
  git -C "$path" checkout --quiet -f -B "$branch" "refs/remotes/origin/$branch" || return 1
  nested "$path"
}

main() {
  case "${1:-$BRANCH}" in
    "$BRANCH"|Onion|OpenGothic-Onion) ;;
    *) die "Ten skrypt buduje tylko galaz $BRANCH. Galaz ${1} buduj w jej wlasnym repo." ;;
  esac

  local repo
  repo="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  [ -e "$repo/.git" ] || die "$repo nie jest repo git. Uruchom update.sh z folderu repo, np. cd ~/Union/OpenGothic-Android"
  cd "$repo"

  # 1. Glowne repo. Galaz jest podana wprost: klon z --single-branch nie zna innych.
  if [ "${ONION_UPDATED:-}" != "$repo" ]; then
    log "Repo $repo -> $BRANCH"
    git fetch origin "+refs/heads/$BRANCH:refs/remotes/origin/$BRANCH" || die "Nie moge pobrac galezi $BRANCH (internet?). Nic nie zbudowano."
    git checkout --quiet -f -B "$BRANCH" "refs/remotes/origin/$BRANCH"
    # dalej pracuje juz nowa wersja tego skryptu
    ONION_UPDATED="$repo" exec bash "$repo/update.sh"
  fi
  unset ONION_UPDATED
  log "Wersja: $(git log -1 --format='%h %cd %s' --date=format:'%d.%m %H:%M')"

  # 2. Submoduly z .gitmodules
  git submodule sync --quiet
  local key path branch
  while read -r key path; do
    branch="$(branch_for "$path")"
    log "Submodul $path -> ${branch:-zapisany commit}"
    if [ -n "$branch" ]; then
      update_engine "$path" "$branch" || warn "Nie zaktualizowano $path - buduje z tym, co jest"
    else
      git submodule update --init -- "$path" || git submodule update --init --force -- "$path"
      nested "$path"
    fi
  done < <(git config -f .gitmodules --get-regexp '^submodule\..*\.path$')

  # 3. Build
  exec bash scripts/build-termux.sh
}

main "$@"
