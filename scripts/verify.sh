#!/bin/sh
# The gate: types, tests, production build. Exits non-zero on the first failure.
set -e
cd "$(dirname "$0")/.."
echo "== typecheck"; npx tsc --noEmit
echo "== tests"; npx vitest run
echo "== build"; npx next build
echo "verify: ok"
