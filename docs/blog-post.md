---
title: "Give Your Agents Real Business Tools, Backed by Qdrant"
subtitle: "Typed, filtered retrieval tools for agents and any backend language, with Graftcode Gateway and Qdrant 1.20"
authors: "[Qdrant author], [Graftcode author]"
status: DRAFT for joint review
---

# Give Your Agents Real Business Tools, Backed by Qdrant

Ask an agent to *"find a SECRET-cleared RAG engineer within 400 km of Copenhagen, under €1,500 a day, who can start by February"* and watch what happens when its only retrieval tool is a generic vector search. It embeds the sentence, pulls back the nearest profiles, and then tries to apply the rate cap, the clearance, the radius, and the start date itself, inside the context window, over whatever happened to come back. Strict constraints make that worse: the more filters, the more of the retrieved set gets thrown away, and the agent ends up reasoning over a handful of near misses.

The fix isn't a smarter agent. It's a better tool: one typed business method that applies every constraint inside the search engine and returns ranked, explainable results. This post shows how to build that tool once in Python on Qdrant, and how Graftcode Gateway publishes it as an MCP tool for agents and as a native package for Java and .NET, without writing an MCP server or an API layer.

The full sample is on GitHub: [github.com/manas95826/partner-matchmaker](https://github.com/manas95826/partner-matchmaker).

## From store-and-find to business tools

Qdrant's [`mcp-server-qdrant`](https://github.com/qdrant/mcp-server-qdrant) gives agents two generic tools, store and find. That's the right shape for agent memory. But most enterprise agent work isn't memory, it's operations: matching, staffing, routing, recommending, pricing. Those need tools that speak the domain:

```python
class TalentMatching:
    @staticmethod
    def find_candidates(query: str, skills: str, city: str, radius_km: int, remote_ok: bool,
                        max_day_rate: int, min_clearance: str, available_by: str,
                        languages: str, limit: int) -> str:
        """Find consultants for an engagement: hybrid search (dense + BM25, weighted RRF) with hard
        filters inside Qdrant, re-ranked by proximity, skill coverage and rating. ..."""
```

The sample service has seven of these, including `assemble_team` (staff a whole project in one call), `shortlist_diverse`, `find_similar`, and `market_snapshot`. Each one is a single, deliberate Qdrant query.

## The retrieval: one query, every constraint

`find_candidates` is one `query_points` call that combines the retrieval primitives Qdrant exposes:

1. **Two prefetches, both filtered.** A dense prefetch over profile embeddings (FastEmbed, `BAAI/bge-small-en-v1.5`) catches meaning: "classified document assistant" finds people who built RAG for defence analysts. A **BM25 prefetch on a full-text payload index** catches exact terms like "terraform", "SAP FICO", or "CISSP". BM25 scoring on full-text indexes is new in Qdrant 1.20: Qdrant derives the corpus statistics from your payload text, so there are no sparse vectors to generate and no average document length to maintain.

   The business filter goes **inside each prefetch**: skills (`MatchAny`), day rate and clearance level (`Range`), availability (`DatetimeRange`), and "within 400 km or remote-friendly" (`GeoRadius` OR `remote_ok`, using `min_should`). Each retriever spends its candidate budget only on people who are actually eligible.
2. **Weighted Reciprocal Rank Fusion** merges the two ranked lists by rank rather than raw score, with a weight per retriever.
3. **A formula query** rescores the fused list with business logic: a Gaussian decay on geographic distance from the engagement city, the consultant's rating, and skill coverage. Filter conditions evaluate to 1 or 0 inside a formula, so "how many of the requested skills does this person have" becomes a ranking signal without any client-side code.

```python
client.query_points(
    "consultants",
    prefetch=models.Prefetch(
        prefetch=[
            models.Prefetch(query=models.Document(text=q, model=DENSE_MODEL), using="profile",
                            filter=flt, limit=60),
            models.Prefetch(query=models.TextQuery(text=models.TextQueryInput(query=q)),
                            using="search_text", filter=flt, limit=60),
        ],
        query=models.RrfQuery(rrf=models.Rrf(k=60, weights=[1.0, 1.0])),
        limit=60,
    ),
    query=models.FormulaQuery(formula=models.SumExpression(sum=[
        models.MultExpression(mult=[100.0, "$score"]),
        *skill_coverage_terms,          # 0.9/n · [skills contains skill_i]
        geo_decay_term,                 # 0.6 · gauss_decay(geo_distance(city), 400 km)
        rating_term,
    ])),
    limit=10,
)
```

The other tools use different primitives for different jobs:
- `shortlist_diverse` uses **MMR** so a shortlist isn't five copies of the same profile.
- `find_similar` uses a **recommend** query to find backups for someone who just got booked.
- `market_snapshot` uses **facets** and exact counts for supply and pricing intelligence.

That is what composable retrieval means in practice: the primitives are chosen per question, not fixed by a pipeline.

Every response includes an `explain` block that lists the pipeline stages and filters that ran. Agents can cite it when they justify a recommendation, and engineers can debug relevance without guessing.

## Why it matters: the numbers on the sample data

The sample includes a visual tutorial page (`/tutorial`) that runs the same request three ways against the 640-profile sample bench and compares the top 10 of each:

- **Search, then let the agent filter.** For a Kubernetes platform role in Berlin (≤ €1,300 a day, within 300 km, German speaker), 9 of the 10 closest profiles break at least one rule. To collect 10 people it can actually propose, the agent would have to read 289 results.
- **Vector search with the filter inside Qdrant.** Every result is valid, but ranking by meaning alone misses exact tool names: for a zero-trust architecture role, the top 10 hold 73% of the requested skills.
- **The composed query.** Same filter, plus BM25 keywords and formula rescoring: every result is valid and skill coverage rises to 87%.

![Three approaches side by side: green rows meet every rule, red rows break one](../web/public/blog/tutorial-demo.png)

These figures come from `scripts/build_tutorial_data.py`, which runs the real queries on the synthetic sample data. They show how each approach behaves, not benchmark results.

## The tool layer: Graftcode Gateway

Here's the part teams usually spend weeks on: wrapping the service in an MCP server, then an HTTP API, then client SDKs for the Java and .NET services that also need it. With Graftcode, it's a launch command:

```bash
gg --runtime python --modules ./talent_service/ --types "talent_matching.TalentMatching"
```

Gateway reads the module, and every public static method becomes:

- **An MCP tool** at `http://localhost:8090/mcp`, whose name, JSON schema, and description come from the Python signature and docstring. Point Claude Code, Claude Desktop, or any MCP client at it.
- **A graft**, a typed package published to a registry for Java (Maven), .NET (NuGet), TypeScript (npm), Python, Ruby, and PHP. In Java, `TalentMatching.findCandidates(String, String, String, int, boolean, int, …)` is a plain static method; calling it runs the Python method, and its Qdrant query, over a WebSocket.

```java
import graft.pypi.talent_matching.TalentMatching;

GraftConfig.host = "ws://localhost:8090/ws";
String json = TalentMatching.findCandidates("Kubernetes landing zones for a regulated bank",
    "kubernetes, terraform, azure", "Berlin", 300, false, 1300, "", "", "German", 5);
```

That matters for enterprises whose AI stack is Python but whose core systems are Java or .NET. The retrieval logic lives in one place, owned by the team that understands it, and every consumer, human-built or agent, calls the same typed contract.

## What it looks like

The sample includes a Next.js UI that calls the service through the TypeScript graft: live hybrid search with filters, an animated view of each Qdrant stage, a team builder, market analytics, and a chat panel where Claude discovers the Gateway's MCP tools at runtime and calls them.

![The matchmaker: live hybrid search with filters, and the "What Qdrant did" panel listing each stage](../web/public/blog/matchmaker.png)

![The MCP tool console: tools discovered live from the Gateway, and an assemble_team call over JSON-RPC](../web/public/blog/mcp-console.png)

On a laptop (Apple Silicon, local Qdrant 1.20.3, 640 synthetic profiles), a warm `find_candidates` call took roughly 30 to 60 ms through the TypeScript graft and under 200 ms end to end through MCP; most of that time is query embedding. These are illustrative numbers from a development machine, not a benchmark.

## Design notes for agent-facing tools

A few things we learned while building this, which apply to any agent tool:

- **Push every hard constraint into the engine.** If the agent has to filter retrieved results itself, strict constraints quietly shrink what it can choose from. Filters belong inside the prefetches.
- **Make "no constraint" explicit.** MCP schemas generated from signatures mark every parameter as required, so the convention `''` / `0` / `false` means "any" is stated in the first docstring line, which Gateway uses as the tool description.
- **Return explanations, not just hits.** `why` reasons per candidate and an `explain` block per query make agent answers auditable.
- **Expose business verbs, not database verbs.** `assemble_team(brief, roles, city, max_day_rate, min_clearance)` is easier for an agent to use correctly than five raw searches.

## Try it

```bash
git clone https://github.com/manas95826/partner-matchmaker.git && cd partner-matchmaker
./scripts/setup.sh && ./scripts/dev.sh
claude mcp add --transport http talent http://localhost:8090/mcp
```

Then ask Claude to staff a project. Join us at `[DATE]` Discord Office Hours, where we'll build a new tool live and watch an agent pick it up without a restart.

---

*About Qdrant:* Qdrant is a high-performance, composable vector search engine built in Rust for production-grade semantic, hybrid, and agentic workloads. Engineers combine retrieval primitives (dense and sparse vectors, metadata filters, multi-vector representations, and custom scoring) with explicit control over ranking, indexing, latency, and relevance trade-offs. Qdrant delivers predictable, low-tail latency at billion-scale across cloud, hybrid, on-premises, and edge deployments.

*About Graftcode:* `[GRAFTCODE BOILERPLATE: CONFIRM WITH GRAFTCODE]`
