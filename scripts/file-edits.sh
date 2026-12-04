#!/bin/sh
# Prints how many commits changed content/file.md since its header took its current version (# humanity.zip v0):
# the minor number the site shows (v0.N). Lovish, 2026-12-04: "everytime a new edit is made the version no should change".
cd "$(dirname "$0")/.." || exit 1
f=content/file.md
head=$(head -1 "$f" | sed 's/[.]/\\./g')
since=$(git log -1 --format=%H -G"^$head\$" -- "$f" 2>/dev/null)
if [ -n "$since" ]; then git rev-list --count "$since..HEAD" -- "$f"; else echo 0; fi
