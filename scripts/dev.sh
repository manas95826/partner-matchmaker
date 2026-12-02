#!/usr/bin/env bash
# Run the whole stack locally: Qdrant → seed → Graftcode Gateway → Next.js UI.
#   Qdrant      http://localhost:6333/dashboard
#   Gateway     http://localhost:8090 (Vision)  ·  MCP http://localhost:8090/mcp
#   UI          http://localhost:3000
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
pids=()
cleanup() { echo; echo "Stopping…"; for p in "${pids[@]}"; do kill "$p" 2>/dev/null || true; done; }
trap cleanup EXIT INT TERM

wait_for() { for _ in $(seq 1 120); do curl -fs "$1" >/dev/null 2>&1 && return 0; sleep 1; done; echo "Timed out waiting for $1"; exit 1; }

if ! curl -fs http://localhost:6333/readyz >/dev/null 2>&1; then
  echo "→ Starting Qdrant"
  mkdir -p .qdrant-data
  (cd .qdrant-data && QDRANT__STORAGE__STORAGE_PATH=./storage exec ../.qdrant-bin/qdrant) > qdrant.log 2>&1 &
  pids+=($!)
  wait_for http://localhost:6333/readyz
fi

count="$(curl -fs -X POST http://localhost:6333/collections/consultants/points/count -H 'content-type: application/json' -d '{"exact":true}' 2>/dev/null | python3 -c 'import json,sys;print(json.load(sys.stdin)["result"]["count"])' 2>/dev/null || echo 0)"
if [[ "$count" == "0" ]]; then
  echo "→ Seeding roster"
  uv run python scripts/seed.py --recreate
fi

echo "→ Starting Graftcode Gateway"
./scripts/gateway.sh > gateway.log 2>&1 &
pids+=($!)
for _ in $(seq 1 120); do grep -qE "Explore your module|Error initializing" gateway.log 2>/dev/null && break; sleep 1; done
if grep -q "Error initializing" gateway.log; then sed 's/\x1b\[[0-9;]*m//g' gateway.log | tail -20; exit 1; fi

echo "→ Starting web UI"
(cd web && exec npx next dev -p 3000) > web-dev.log 2>&1 &
pids+=($!)
wait_for http://localhost:3000/api/health

cat <<MSG

  ✓ Qdrant      http://localhost:6333/dashboard
  ✓ Gateway     http://localhost:8090        (Graftcode Vision)
  ✓ MCP         http://localhost:8090/mcp
  ✓ UI          http://localhost:3000

  Logs: qdrant.log · gateway.log · web-dev.log      Ctrl-C to stop
MSG
wait
