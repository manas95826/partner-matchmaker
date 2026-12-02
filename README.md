# Partner Matchmaker: real business tools for agents, backed by Qdrant

**Graftcode × Qdrant sample.** A Python service with typed domain methods for consultant and partner matching:

```python
TalentMatching.find_candidates(query, skills, city, radius_km, remote_ok,
                               max_day_rate, min_clearance, available_by, languages, limit)
```

Each method runs hybrid search with payload filters in **Qdrant 1.20**. **Graftcode Gateway 1.5** hosts the module and, with no glue code, turns every public method into:

- an **MCP tool** that Claude or any agent can call (`http://localhost:8090/mcp`), and
- a **typed client ("graft")** for Java, .NET, TypeScript, Python, Ruby, and PHP.

Nobody wrote an MCP server, a REST API, an OpenAPI spec, or client SDKs for this service.

```
 Claude / any agent ──MCP──┐
 Next.js UI (TS graft) ────┤                        ┌──────────────────────────┐     ┌───────────────────────────────┐
 Java service (Maven) ─────┼──► Graftcode Gateway ──►│ TalentMatching (Python)  │────►│ Qdrant 1.20                   │
 .NET service (NuGet) ─────┘    auto MCP + grafts    │ 7 typed static methods   │     │ dense + BM25 → weighted RRF   │
                                                     └──────────────────────────┘     │ → formula (geo, skills, rating)│
                                                                                      │ MMR · recommend · facets      │
                                                                                      └───────────────────────────────┘
```

## Why this exists

[`mcp-server-qdrant`](https://github.com/qdrant/mcp-server-qdrant) gives agents generic *store* and *find*. That works well for memory, but production agents need **business tools**: precise, typed, filtered queries whose results they can explain. "Find me a SECRET-cleared RAG engineer within 400 km of Copenhagen, under €1,500/day, free by February" is one tool call here. It is not a raw vector search followed by the agent filtering the hits itself.

Graftcode removes the cost of building that tool layer. Write the domain service once, in the language your AI team already uses, and Graftcode publishes it as MCP for agents and as native packages for the Java and .NET backends that enterprises run.

## The tools

| MCP tool / graft method | What it does | Qdrant features |
|---|---|---|
| `find_candidates` | Ranked matches under hard business filters (skills, rate, clearance, availability, languages, geo radius or remote) | Dense prefetch + **BM25 on a full-text index (1.20)**, **weighted RRF (1.17)**, **formula rescoring (1.14)** with Gaussian geo decay, skill coverage, and rating; filters pushed into every prefetch |
| `assemble_team` | One best-fit person per role plus two alternates and the daily burn | Same pipeline per role, a title-match condition inside the formula, and `has_id` exclusion so no one is staffed twice |
| `shortlist_diverse` | A deliberately varied shortlist instead of near-duplicates | **MMR** re-ranking (1.15) |
| `find_similar` | Backups for a booked or expensive consultant | Recommend query (`average_vector`) |
| `market_snapshot` | Supply by city, seniority, clearance, and practice, plus day-rate percentiles | **Facets** + exact count |
| `get_consultant` | Full profile by id | Retrieve |
| `warmup` | Health check that also loads the embedding model | Count |

Every result carries `why` reasons per candidate and an `explain` block (pipeline stages, filters, latency), so agents and humans can see why someone matched.

## Quick start (macOS / Linux, no Docker)

Prerequisites: [`uv`](https://docs.astral.sh/uv/), Node.js 20.9+, and a Python 3.12 or 3.13 that ships `libpython`. The python.org installer, Homebrew, and `apt install libpython3-dev` all do; Gateway embeds CPython.

```bash
./scripts/setup.sh          # downloads Qdrant 1.20.3 + Gateway 1.5.2, builds .venv, npm install
./scripts/dev.sh            # Qdrant → seed 640 consultants → Gateway → UI
```

| | |
|---|---|
| UI | http://localhost:3000 |
| MCP endpoint | http://localhost:8090/mcp |
| Graftcode Vision | http://localhost:8090 |
| Qdrant dashboard | http://localhost:6333/dashboard |

Optional: put `ANTHROPIC_API_KEY=…` in `web/.env.local` to enable the **Ask Claude** panel. Without a key, the **MCP tool console** still drives every tool by hand.

### With Docker

```bash
docker compose up --build   # Qdrant + seed + Gateway on :8090
cd web && npm install && npm run dev
```

> The compose path follows Graftcode's documented Dockerfile pattern but was not exercised when this sample was written (no Docker on the build machine). The local path above is what was tested end to end.

## Connect Claude

**Claude Code:** this repo ships a project-scoped `.mcp.json`, so open the folder and approve the `talent` server. Or add it manually:

```bash
claude mcp add --transport http talent http://localhost:8090/mcp
```

**Claude Desktop** (`claude_desktop_config.json`):

```json
{ "mcpServers": { "talent": { "command": "npx", "args": ["-y", "mcp-remote", "http://localhost:8090/mcp"] } } }
```

Then ask: *"Staff a sovereign-cloud RAG team in Berlin: ML engineer, platform engineer, security architect, all with SECRET clearance. What's the daily burn?"*

## Cross-language: call the Python AI service from Java and .NET

Both consumers below were run against the live Gateway while building this sample.

```bash
./consumers/java/run.sh     # Maven pulls the generated graft from the Gateway's registry
./consumers/dotnet/run.sh   # NuGet, same
```

```java
import graft.pypi.talent_matching.TalentMatching;   // generated from the Python class
import graft.pypi.talent_service.GraftConfig;

GraftConfig.host = "ws://localhost:8090/ws";
String json = TalentMatching.findCandidates("Kubernetes landing zones for a regulated bank",
    "kubernetes, terraform, azure", "Berlin", 300, false, 1300, "", "", "German", 5);
```

```csharp
using graft.pypi.talent_matching;
using graft.pypi.talent_service;

GraftConfig.Host = "ws://localhost:8090/ws";
string json = TalentMatching.FindCandidates("Zero trust and NIS2 readiness", "zero trust, iam",
    "Amsterdam", 500, true, 1600, "baseline", "", "", 5);
```

The web UI does the same in TypeScript ([`web/src/lib/graft.ts`](web/src/lib/graft.ts)). Its route handlers call `TalentMatching.findCandidates(...)` from the vendored graft (`web/vendor/talent-graft.tgz`), and there is no HTTP layer between Next.js and Python.

## Repository layout

```
talent_service/                 ← the Graftcode module (gg --modules ./talent_service/)
  talent_matching.py            ← public API: class TalentMatching, 7 typed static methods
  talent_core/store.py          ← all Qdrant code: schema, ingestion, hybrid/MMR/recommend/facet queries
  talent_core/data_gen.py       ← deterministic synthetic roster (640 consultants, 18 European cities)
scripts/
  setup.sh · dev.sh             ← no-Docker setup and run-everything
  gateway.sh                    ← how Gateway is launched (types filter, init method, CORS)
  seed.py                       ← create collection + indexes, embed + upload roster
  refresh-graft.sh              ← re-vendor the TS graft after changing the Python API
  build_tutorial_data.py        ← precomputes the /tutorial page's numbers from live queries
  smoke.py                      ← end-to-end check: UI API → graft/MCP → Gateway → Python → Qdrant
web/                            ← Next.js 16 UI (matchmaker, team builder, market intel, agent + MCP console)
consumers/java · consumers/dotnet
docs/                           ← blog post draft, Office Hours demo runbook, sales brief
tests/                          ← pytest: unit (filters, parsing) + integration (live Qdrant)
```

## Visual tutorial (`/tutorial`)

`http://localhost:3000/tutorial` is a tutorial page in the style of the qdrant.tech tutorials: it should explain why Qdrant fits the task from the graphics alone, with the text and code as backup. Sections: a live comparison of three approaches (search then filter, filtered vector search, the composed query), three problem cards, three "how it works" diagrams, and six build steps.

Every number on the page is real. `scripts/build_tutorial_data.py` runs each scenario and every on/off combination of its constraints against the seeded sample roster and writes `web/src/data/tutorial.json`, so the page needs no backend and can be ported to the docs site as-is. Rerun it after changing the data or the query:

```bash
uv run python scripts/build_tutorial_data.py
```

## How the Qdrant query works

`find_candidates` is a single `query_points` call ([`store.py`](talent_service/talent_core/store.py)):

1. **Two filtered prefetches** of 60 candidates each:
   - dense: `BAAI/bge-small-en-v1.5` via FastEmbed (`models.Document`, client-side inference)
   - BM25: a `TextQuery` on the `search_text` full-text payload index, with English stemming, stopwords, and `k=1.2, b=0.6` set per query. This is new in 1.20: no sparse vectors and no `avg_len` bookkeeping.

   The business filter (`MatchAny` on skills, `Range` on rate and clearance level, `DatetimeRange` on availability, `GeoRadius` OR `remote_ok` via `min_should`) is applied **inside both prefetches**, so each retriever spends its candidate budget on eligible people only.
2. **Weighted RRF** (`k=60`, weights per retriever) fuses the two lists.
3. **Formula rescoring**:

   ```
   100·rrf + 0.15·rating/5 + Σ (0.9/n)·[has skill_i] + 0.6·gauss_decay(geo_distance(city), 400 km) [+ 1.2·title_match]
   ```

   Filter conditions evaluate to 1 or 0 inside a formula, which is how skill coverage and role-title matching become ranking signals.

## Gateway 1.5.2 notes (learned while building this)

- **Python discovery:** Gateway embeds CPython. On macOS, set `HYPERTUBE_PYTHON_RUNTIME_PATH` to your `libpython3.x.dylib`; `scripts/gateway.sh` derives it from `.venv`. Dependencies are found through `PYTHONPATH`.
- **Type mapping for MCP:**
  - `str`, `int`, `float`, and `bool` map cleanly.
  - `list[str]` parameters arrive as JSON strings, which is why this API takes comma-separated strings.
  - Returning a custom class or a list shows up over MCP as `<unsupported value>`, so methods return a JSON `str`.
  - Default values are not carried over, so every MCP parameter is required. Use `''`, `0`, or `false` for "no constraint".
- **Descriptions:** only the **first line** of a docstring becomes the MCP tool description, so each first line carries the full calling contract. The rest still shows up in the grafts' JSDoc and XML docs.
- **Exposure:** `--types talent_matching.TalentMatching` keeps module-level helpers in `talent_core` from being published as tools.
- **Stable URLs:** without a project key, the registry URL changes on every restart. Set `GC_PROJECT_KEY` (free at portal.graftcode.com) for stable MCP and registry URLs. The scripts read the current URL from `gateway.log`.
- **Model upload:** on startup, Gateway uploads the module's type model (signatures and docstrings, not data) to `grft.dev`, which generates the grafts. The CLI has a `--GSMU` flag for this; check Graftcode's docs before turning it off, since the grafts depend on it.

## Tests

```bash
uv run pytest -q              # 15 tests: unit + integration (needs Qdrant with the seeded roster)
python3 scripts/smoke.py      # 14 end-to-end checks through the running UI, graft, MCP, and Gateway
```

## Data

All 640 consultants are synthetic, generated deterministically by `talent_core/data_gen.py`. Any resemblance to real people is coincidental.

## License

Apache-2.0
