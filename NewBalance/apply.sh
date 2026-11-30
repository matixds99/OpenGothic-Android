#!/usr/bin/env bash
# Gothic II: New Balance - the changes of the port lie in this folder with the same paths as in the repository.
# The script copies them over the tree of the project (the files of borsuczyna stay in git as they are) - run it before the build:
#   bash NewBalance/apply.sh
set -euo pipefail
cd "$(dirname "$0")/.."
count=0
while IFS= read -r -d '' f; do
  mkdir -p "$(dirname "$f")"
  cp -f "NewBalance/$f" "$f"
  count=$((count+1))
done < <(cd NewBalance && find . -type f ! -name apply.sh ! -name NB_README.md -print0)
echo "New Balance: $count files copied over the tree"
