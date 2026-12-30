#!/usr/bin/env bash
# This repository is public. Stops when a file in it, or in the Android app in
# downloads, holds a Supabase key or the address of a real project.
set -euo pipefail
pattern='sb_(publishable|secret)_[A-Za-z0-9]{10}|https://[a-z]{20}\.supabase\.co|eyJ[A-Za-z0-9_-]{20,}\.eyJ|BEGIN [A-Z ]*PRIVATE KEY'
found=0
git grep -lE "$pattern" -- . ':!.github/no-keys.sh' && found=1
for app in downloads/*.apk; do
  folder=$(mktemp -d)
  unzip -q "$app" -d "$folder"
  if grep -rlE "$pattern" "$folder"; then found=1; fi
done
if [ "$found" = 1 ]; then
  echo "A key or a real online address is in the files above."
  exit 1
fi
echo "No keys found."
