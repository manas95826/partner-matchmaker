#!/usr/bin/env bash
# Re-download the TypeScript graft that the running Gateway generated and vendor it into web/.
# Run after changing public method signatures or docstrings in talent_service/.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LOG="${1:-$ROOT/gateway.log}"
LINE="$(sed 's/\x1b\[[0-9;]*m//g' "$LOG" | grep -m1 -E '^npm install --registry ')"
[[ -n "$LINE" ]] || { echo "No 'npm install' line in $LOG - is the Gateway running (./scripts/gateway.sh > gateway.log)?"; exit 1; }
REGISTRY="$(awk '{print $4}' <<<"$LINE")"
PKG="$(awk '{print $5}' <<<"$LINE")"
echo "Graft: $PKG"
echo "From:  $REGISTRY"
cd "$ROOT/web/vendor"
rm -f ./*.tgz
npm pack --silent --registry "$REGISTRY" "$PKG" >/dev/null
mv ./*.tgz talent-graft.tgz
cd "$ROOT/web"
npm install --silent "talent-graft@file:./vendor/talent-graft.tgz"
echo "Vendored web/vendor/talent-graft.tgz and reinstalled."
