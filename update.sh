#!/usr/bin/env bash
# Aktualizuje repo Gothic oraz submoduly:
#   g3 -> dev
#   Nb -> touch-ui
# a potem uruchamia build w Termux.
#
# bash update.sh                    - galaz, na ktorej jest repo (Gothic albo Onion)
# bash update.sh Onion              - przelacza na Onion (Union)
# bash update.sh Gothic             - przelacza na Gothic
set -euo pipefail

# repo, w ktorym lezy ten skrypt (moze byc kilka kopii, np. ~/Gothic i ~/Union/OpenGothic-Android)
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
[ -e "$REPO_DIR/.git" ] || REPO_DIR="$HOME/Gothic"
G3_BRANCH="dev"
NB_BRANCH="touch-ui"

log()  { printf '\033[1;32m==>\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m[!]\033[0m %s\n' "$*" >&2; }

# Ustala galaz dla submodulu po nazwie, sciezce lub URL.
branch_for() {
  local name="${1,,}" path="${2,,}" url="${3,,}"
  case "$name|$path|$url" in
    *gothic-3*|g3\|*|*\|g3\|*|*/g3\|*) echo "$G3_BRANCH" ;;
    *opengothic*|nb\|*|*\|nb\|*|*/nb\|*) echo "$NB_BRANCH" ;;
    *) git config -f .gitmodules --get "submodule.$1.branch" 2>/dev/null || true ;;
  esac
}

cd "$REPO_DIR"

MAIN_BRANCH="${1:-$(git symbolic-ref --quiet --short HEAD || true)}"
case "$MAIN_BRANCH" in
  Gothic|Onion) ;;
  OpenGothic-Onion) MAIN_BRANCH="Onion" ;;   # dawna nazwa galezi
  *)
    # nie zgadujemy: APK z innej galezi wyglada tak samo, a nie ma np. Uniona
    warn "Nieznana galaz: ${MAIN_BRANCH:-brak}. Uzyj: bash update.sh Onion   albo   bash update.sh Gothic"
    exit 1 ;;
esac

# 1. Glowne repo na wybranej galezi
log "Repo glowne ($REPO_DIR) -> $MAIN_BRANCH"
git fetch origin
git checkout "$MAIN_BRANCH"
git reset --hard "origin/$MAIN_BRANCH"

git submodule sync --recursive

# 2. Tylko submoduly najwyzszego poziomu (z .gitmodules) - bez zagniezdzonych sciezek
while read -r key path; do
  name="${key#submodule.}"
  name="${name%.path}"
  url="$(git config -f .gitmodules --get "submodule.$name.url" || true)"
  branch="$(branch_for "$name" "$path" "$url")"

  log "Submodul $name ($path) -> ${branch:-zapisany commit}"
  git submodule update --init -- "$path"

  if [ -n "$branch" ]; then
    if git -C "$path" fetch origin "$branch"; then
      git -C "$path" checkout -B "$branch" "origin/$branch"
      git -C "$path" reset --hard "origin/$branch"
    else
      warn "Brak galezi origin/$branch w $path - zostaje zapisany commit"
    fi
  fi

  # Zagniezdzone submoduly (np. ZenKit) aktualizowane wewnatrz danego submodulu
  git -C "$path" submodule sync --recursive
  git -C "$path" submodule update --init --recursive
done < <(git config -f .gitmodules --get-regexp '^submodule\..*\.path$')

# 3. Build
log "Build: $MAIN_BRANCH $(git log -1 --format='%h %s')"
if [ -f scripts/build-termux.sh ]; then
  bash scripts/build-termux.sh
else
  warn "Nie znaleziono scripts/build-termux.sh"
  exit 1
fi
