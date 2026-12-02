#!/usr/bin/env bash
# Restore the graft from the running Gateway's registry and run the .NET consumer.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
LOG="${GATEWAY_LOG:-$ROOT/gateway.log}"
SRC="$(sed 's/\x1b\[[0-9;]*m//g' "$LOG" | grep -m1 -oE 'dotnet add package .*' | awk '{print $NF}')"
DOTNET="${DOTNET:-$(command -v dotnet || echo "$ROOT/.tools/dotnet/dotnet")}"
cat > "$HERE/nuget.config" <<XML
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <packageSources>
    <add key="nuget.org" value="https://api.nuget.org/v3/index.json" />
    <add key="graftcode" value="$SRC" />
  </packageSources>
</configuration>
XML
echo "graft source: $SRC"
cd "$HERE"
DOTNET_NOLOGO=1 DOTNET_CLI_TELEMETRY_OPTOUT=1 "$DOTNET" run
