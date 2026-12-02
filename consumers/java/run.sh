#!/usr/bin/env bash
# Build and run the Java consumer against the running Gateway.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
LOG="${GATEWAY_LOG:-$ROOT/gateway.log}"
REPO="$(sed 's/\x1b\[[0-9;]*m//g' "$LOG" | grep -m1 -oE 'https://grft.dev/maven2/[^<]+')"
ARTIFACT="$(sed 's/\x1b\[[0-9;]*m//g' "$LOG" | grep -m1 -oE '<artifactId>talent-service[^<]*' | sed 's/<artifactId>//')"
MVN="${MVN:-$(command -v mvn || ls "$ROOT"/.tools/apache-maven-*/bin/mvn | head -1)}"
echo "graft repo: $REPO  artifact: $ARTIFACT"
cd "$HERE"
"$MVN" -q -U -Dgraft.repo="$REPO" -Dgraft.artifact="$ARTIFACT" compile exec:java
