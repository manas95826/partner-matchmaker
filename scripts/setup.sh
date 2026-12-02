#!/usr/bin/env bash
# One-time setup without Docker: Qdrant + Graftcode Gateway binaries, Python env, web deps.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
QDRANT_VERSION="${QDRANT_VERSION:-v1.20.3}"
GG_VERSION="${GG_VERSION:-v1.5.2}"

os="$(uname -s)"; arch="$(uname -m)"
case "$os-$arch" in
  Darwin-arm64)  Q="qdrant-aarch64-apple-darwin.tar.gz";        G="gg_macos_arm64.tar.gz" ;;
  Darwin-x86_64) Q="qdrant-x86_64-apple-darwin.tar.gz";         G="gg_macos_x86_64.tar.gz" ;;
  Linux-x86_64)  Q="qdrant-x86_64-unknown-linux-musl.tar.gz";   G="gg_linux_amd64.tar.gz" ;;
  Linux-aarch64) Q="qdrant-aarch64-unknown-linux-musl.tar.gz";  G="gg_linux_arm64.tar.gz" ;;
  *) echo "Unsupported platform $os-$arch - use docker compose instead"; exit 1 ;;
esac

if [[ ! -x .qdrant-bin/qdrant ]]; then
  echo "→ Qdrant $QDRANT_VERSION"
  mkdir -p .qdrant-bin
  curl -fsSL "https://github.com/qdrant/qdrant/releases/download/$QDRANT_VERSION/$Q" | tar xz -C .qdrant-bin
fi

if ! command -v gg >/dev/null && [[ ! -x .gg-bin/usr/local/bin/gg ]]; then
  echo "→ Graftcode Gateway $GG_VERSION"
  mkdir -p .gg-bin
  curl -fsSL "https://github.com/grft-dev/graftcode-gateway/releases/download/$GG_VERSION/$G" | tar xz -C .gg-bin
fi

echo "→ Python env (uv)"
# Gateway embeds CPython via libpython; build the venv on an interpreter that ships one.
uv venv -q --allow-existing ${PYTHON:+-p "$PYTHON"}
uv sync -q --group dev

echo "→ Web deps"
(cd web && npm install --silent)
[[ -f web/.env.local ]] || cp web/.env.example web/.env.local

echo "✓ Setup complete. Next: ./scripts/dev.sh"
