# Discord Office Hours demo runbook (≈20 min)

**Story:** *Your AI team writes retrieval in Python. Your agents and your Java backend both need it. Watch both get it with zero glue code.*

## Before the session (T-30 min)

```bash
./scripts/dev.sh                     # Qdrant, seed, Gateway, UI
python3 scripts/smoke.py             # expect 14/14
```

- `web/.env.local` has `ANTHROPIC_API_KEY` set, so the **Ask Claude** panel is live.
- Claude Code open in the repo, with the `talent` MCP server approved (`.mcp.json`).
- Tabs: UI (localhost:3000), Graftcode Vision (localhost:8090), Qdrant dashboard (localhost:6333/dashboard), and `talent_service/talent_matching.py` in the editor.
- Run `./consumers/java/run.sh` once beforehand so Maven has cached the dependencies.
- Optional: set `GC_PROJECT_KEY` so the MCP and registry URLs don't change if you restart the Gateway mid-demo.

## Script

| Time | Show | Say |
|---|---|---|
| 0:00 | UI hero diagram | "One Python class. Agents reach it over MCP, the UI through a TypeScript graft, Java and .NET through Maven and NuGet. Nobody wrote an MCP server or an API." |
| 2:00 | `talent_matching.py` | Plain static methods, type hints, and docstrings. No decorators and no MCP SDK. Point out that the first docstring line is the tool description. |
| 4:00 | UI → Matchmaker, **Defence RAG** preset | Walk the "What Qdrant did" panel: dense + BM25 (full-text index, new in 1.20), filters inside both prefetches, weighted RRF, formula with geo decay. Drag the rate slider and clearance toggle and watch results re-rank live. |
| 7:00 | Flip to **MMR diverse** | Same need, deliberately varied shortlist. One primitive swap. |
| 8:00 | Click a card → **Find similar** | Recommend query: "this person just got booked." |
| 9:00 | **Team builder** → Assemble | Five roles, one call, unique people, daily burn. Title-match is a 0/1 condition inside the formula. |
| 11:00 | **Agent + MCP** → Ask Claude, example 2 | Watch the tool cards stream: Claude picks `assemble_team`, passes typed arguments, reads `explain`, and answers with trade-offs. |
| 14:00 | Claude Code terminal | `"Who's the best-value kafka + dbt engineer available now? Check the market first."` The same tools in a different agent with no changes. |
| 16:00 | Terminal: `./consumers/java/run.sh` | "This is a Java service. `TalentMatching.findCandidates` is a typed static. It just ran the Python method and the Qdrant query." Optionally run `./consumers/dotnet/run.sh` too. |
| 18:00 | **Live change**: add a parameter or a new static method, restart `./scripts/gateway.sh` | The new tool appears in Claude's tool list and in Vision with no client code changed. |
| 19:00 | Wrap | Repo link, blog post, "bring your own domain: the pattern is the point." |

## Live-change snippet (step 18:00)

Add to `TalentMatching`:

```python
    @staticmethod
    def count_available(skills: str, city: str, within_days: int) -> str:
        """Count consultants with any of the comma-separated skills, near city ('' = anywhere), free within N days. Returns JSON {count}."""
        from datetime import date, timedelta
        f = _filters(skills=skills, city=city, radius_km=300 if city else 0,
                     available_by=(date(2026, 12, 1) + timedelta(days=int(within_days))).isoformat())
        return _dump({"count": store.count(f), "filters": store.describe_filter(f)})
```

Restart the Gateway (Ctrl-C the `dev.sh` session and rerun it, or restart only `./scripts/gateway.sh`), then ask Claude: *"How many terraform people near Munich are free in the next two weeks?"*

## If something breaks

| Symptom | Fix |
|---|---|
| `Cannot find Python installed on this machine` | `HYPERTUBE_PYTHON_RUNTIME_PATH` must point at `libpython3.x.dylib`/`.so`; `scripts/gateway.sh` derives it from `.venv`. Rebuild the venv on a python.org or Homebrew Python. |
| `Your service has not exposed any types` | The `--types` value must be `talent_matching.TalentMatching` (module.Class). |
| UI shows "Gateway not reachable" | Check `gateway.log`; the graft reconnects on the next request after a Gateway restart. |
| Java/.NET can't resolve the graft | The registry URL changed after a restart; rerun `run.sh`, which re-reads it from `gateway.log`. |
| Agent panel 400 | No `ANTHROPIC_API_KEY` in `web/.env.local`; use the MCP tool console instead. |
