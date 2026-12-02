#!/usr/bin/env bash
# Host talent_service/ with Graftcode Gateway (local, no Docker).
#   MCP:        http://localhost:${GG_PORT:-8090}/mcp
#   Vision UI:  http://localhost:${GG_PORT:-8090}/
#   Grafts WS:  ws://localhost:${GG_PORT:-8090}/ws
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
GG_BIN="${GG_BIN:-$(command -v gg || echo "$ROOT/.gg-bin/usr/local/bin/gg")}"
PORT="${GG_PORT:-8090}"

# Gateway embeds CPython: point it at the same libpython the venv was built from.
if [[ -z "${HYPERTUBE_PYTHON_RUNTIME_PATH:-}" ]]; then
  PYBASE="$("$ROOT/.venv/bin/python" -c 'import sys,sysconfig;print(sysconfig.get_config_var("LIBDIR"))')"
  PYVER="$("$ROOT/.venv/bin/python" -c 'import sys;print(f"{sys.version_info[0]}.{sys.version_info[1]}")')"
  for cand in "$PYBASE/libpython$PYVER.dylib" "$PYBASE/libpython$PYVER.so" "$PYBASE/libpython$PYVER.so.1.0"; do
    [[ -f "$cand" ]] && export HYPERTUBE_PYTHON_RUNTIME_PATH="$cand" && break
  done
fi
export PYTHONPATH="$("$ROOT/.venv/bin/python" -c 'import site;print(site.getsitepackages()[0])'):$ROOT/talent_service"
echo "libpython: ${HYPERTUBE_PYTHON_RUNTIME_PATH:-<auto>}"

cd "$ROOT"
exec "$GG_BIN" \
  --runtime python \
  --modules ./talent_service/ \
  --types "${GG_TYPES:-talent_matching.TalentMatching}" \
  --initMethod "${GG_INIT:-talent_matching.TalentMatching.warmup}" \
  --port "$PORT" --httpPort "$((PORT + 1))" \
  --corsAllowedOrigins "http://localhost:3000" \
  ${GC_PROJECT_KEY:+--projectKey "$GC_PROJECT_KEY"} \
  "$@"
