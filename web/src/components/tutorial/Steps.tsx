"use client";

import { CodeCard, Step } from "./kit";

const CREATE = `from qdrant_client import QdrantClient, models

client = QdrantClient(url="http://localhost:6333")

client.create_collection(
    "consultants",
    vectors_config={"profile": models.VectorParams(size=384, distance=models.Distance.COSINE)},
)

# BM25 straight from a full-text index (Qdrant 1.20): no sparse vectors to manage
client.create_payload_index(
    "consultants",
    field_name="search_text",
    field_schema=models.TextIndexParams(
        type=models.TextIndexType.TEXT,
        tokenizer=models.TokenizerType.WORD,
        lowercase=True,
        stemmer=models.SnowballParams(type=models.Snowball.SNOWBALL,
                                      language=models.SnowballLanguage.ENGLISH),
        stopwords=models.Language.ENGLISH,
        scoring=True,
    ),
)

# One payload index per hard rule
for field, schema in {
    "skills": models.PayloadSchemaType.KEYWORD,
    "languages": models.PayloadSchemaType.KEYWORD,
    "day_rate_eur": models.PayloadSchemaType.INTEGER,
    "clearance_level": models.PayloadSchemaType.INTEGER,
    "available_from": models.PayloadSchemaType.DATETIME,
    "location": models.PayloadSchemaType.GEO,
    "remote_ok": models.PayloadSchemaType.BOOL,
}.items():
    client.create_payload_index("consultants", field_name=field, field_schema=schema)`;

const UPLOAD = `client.upload_points(
    "consultants",
    points=[
        models.PointStruct(
            id=p["id"],
            # Embedded client-side by FastEmbed (pip install "qdrant-client[fastembed]")
            vector={"profile": models.Document(
                text=f"{p['title']}. Skills: {', '.join(p['skills'])}. {p['bio']}",
                model="BAAI/bge-small-en-v1.5",
            )},
            payload={
                **p,  # name, title, skills, day_rate_eur, clearance_level, location, ...
                "search_text": " ".join([p["title"], *p["skills"], *p["skills"], p["bio"]]),
            },
        )
        for p in roster
    ],
)`;

const FILTER = `rules = models.Filter(
    must=[
        models.FieldCondition(key="skills", match=models.MatchAny(any=["llm", "rag", "qdrant"])),
        models.FieldCondition(key="day_rate_eur", range=models.Range(lte=1500)),
        models.FieldCondition(key="clearance_level", range=models.Range(gte=2)),   # SECRET+
        models.FieldCondition(key="available_from",
                              range=models.DatetimeRange(lte="2027-02-01T23:59:59Z")),
    ],
    # Near Copenhagen OR remote-friendly
    min_should=models.MinShould(min_count=1, conditions=[
        models.FieldCondition(key="location", geo_radius=models.GeoRadius(
            center=models.GeoPoint(lat=55.6761, lon=12.5683), radius=400_000)),
        models.FieldCondition(key="remote_ok", match=models.MatchValue(value=True)),
    ]),
)`;

const QUERY = `need = "RAG assistant over classified documents for a defence agency llm rag qdrant"
copenhagen = models.GeoPoint(lat=55.6761, lon=12.5683)
has = lambda s: models.FieldCondition(key="skills", match=models.MatchValue(value=s))

hits = client.query_points(
    "consultants",
    prefetch=models.Prefetch(
        prefetch=[
            # meaning
            models.Prefetch(query=models.Document(text=need, model="BAAI/bge-small-en-v1.5"),
                            using="profile", filter=rules, limit=60),
            # exact words: BM25 on the full-text index
            models.Prefetch(query=models.TextQuery(text=models.TextQueryInput(
                                query=need,
                                scoring=models.Bm25Scoring(bm25=models.Bm25Params(k=1.2, b=0.6)))),
                            using="search_text", filter=rules, limit=60),
        ],
        query=models.RrfQuery(rrf=models.Rrf(k=60, weights=[1.0, 1.0])),
        limit=60,
    ),
    # business rules in the score
    query=models.FormulaQuery(formula=models.SumExpression(sum=[
        models.MultExpression(mult=[100.0, "$score"]),
        models.MultExpression(mult=[0.3, has("llm")]),
        models.MultExpression(mult=[0.3, has("rag")]),
        models.MultExpression(mult=[0.3, has("qdrant")]),
        models.MultExpression(mult=[0.6, models.GaussDecayExpression(
            gauss_decay=models.DecayParamsExpression(
                x=models.GeoDistance(geo_distance=models.GeoDistanceParams(origin=copenhagen, to="location")),
                scale=400_000, midpoint=0.5))]),
        models.MultExpression(mult=[0.15, models.DivExpression(div=models.DivParams(left="rating", right=5.0))]),
    ]), defaults={"rating": 4.0}),
    limit=10,
)`;

const METHOD = `# talent_service/talent_matching.py
class TalentMatching:
    """Find, compare and staff consultants from the partner bench using Qdrant hybrid search."""

    @staticmethod
    def find_candidates(query: str, skills: str, city: str, radius_km: int,
                        remote_ok: bool, max_day_rate: int, min_clearance: str,
                        available_by: str, languages: str, limit: int) -> str:
        """Find consultants for an engagement: hybrid search with hard filters inside Qdrant ... Returns JSON."""
        f = _filters(skills, city, radius_km, remote_ok, max_day_rate,
                     min_clearance, available_by, languages)
        points, trace = store.hybrid_search(query, f, limit=limit)   # the query from step 3
        return json.dumps({
            "results": [_card(p.payload, p.score, f) for p in points],
            "total_matching": store.count(f),
            "explain": _explain(trace),        # which filters and stages ran
        })`;

const GATEWAY = `gg --runtime python \\
   --modules ./talent_service/ \\
   --types "talent_matching.TalentMatching" \\
   --port 8090

# MCP endpoint  http://localhost:8090/mcp
# Graft socket  ws://localhost:8090/ws
# The log prints npm / Maven / NuGet install lines for the generated packages`;

const CALLS = [
  {
    label: "Claude Code",
    code: `claude mcp add --transport http talent http://localhost:8090/mcp

# then ask in Claude Code:
#   "Staff a SECRET-cleared RAG engineer near Copenhagen, max 1,500 EUR a day,
#    free by February. Explain which rules you applied."
# Claude picks find_candidates, fills the typed arguments, and reads "explain".`,
  },
  {
    label: "MCP JSON-RPC",
    code: `POST http://localhost:8090/mcp
Mcp-Session-Id: <from initialize>

{"jsonrpc": "2.0", "id": 2, "method": "tools/call",
 "params": {"name": "find_candidates", "arguments": {
   "query": "RAG assistant over classified documents", "skills": "llm, rag, qdrant",
   "city": "Copenhagen", "radius_km": 400, "remote_ok": true, "max_day_rate": 1500,
   "min_clearance": "secret", "available_by": "2027-02-01", "languages": "", "limit": 5}}}`,
  },
  {
    label: "Java",
    code: `import graft.pypi.talent_matching.TalentMatching;  // generated from the Python class
import graft.pypi.talent_service.GraftConfig;

GraftConfig.host = "ws://localhost:8090/ws";

String json = TalentMatching.findCandidates(
    "Kubernetes landing zones for a regulated bank", "kubernetes, terraform, azure",
    "Berlin", 300, false, 1300, "", "", "German", 5);`,
  },
  {
    label: ".NET",
    code: `using graft.pypi.talent_matching;   // generated from the Python class
using graft.pypi.talent_service;

GraftConfig.Host = "ws://localhost:8090/ws";

string json = TalentMatching.FindCandidates(
    "Zero trust architecture and NIS2 readiness for an energy company",
    "zero trust, iam, security architecture",
    "Amsterdam", 500, true, 1600, "baseline", "", "", 5);`,
  },
  {
    label: "TypeScript",
    code: `import { GraftConfig, TalentMatching } from "talent-graft"; // generated by the Gateway

GraftConfig.host = "ws://localhost:8090/ws";

const json = await TalentMatching.findCandidates(
  "real-time streaming lakehouse", "kafka, dbt, spark", "Stockholm",
  600, true, 1400, "", "2027-01-31", "Swedish", 5);`,
  },
];

export function Steps() {
  return (
    <div id="build">
      <Step n={1} id="collection" title="Create the Collection and an Index per Rule" code={<CodeCard title="python" tabs={[{ label: "python", code: CREATE }]} />}>
        <p>One named dense vector holds the profile embedding. The 384 dimensions match BAAI/bge-small-en-v1.5.</p>
        <p>
          A full-text index with <code className="font-mono text-ink">scoring=True</code> gives BM25 ranking on <code className="font-mono text-ink">search_text</code>. Each hard rule gets a payload index of the matching type, so filters stay fast inside the search.
        </p>
      </Step>
      <Step n={2} id="upload" title="Upload Profiles With Their Facts" code={<CodeCard title="python" tabs={[{ label: "python", code: UPLOAD }]} />}>
        <p>
          Each consultant is one point. <code className="font-mono text-ink">models.Document</code> lets the client embed the text with FastEmbed, so you pass text instead of a vector.
        </p>
        <p>Facts like rate, clearance level, start date and location go in the payload as plain values. Skills appear twice in <code className="font-mono text-ink">search_text</code> so exact tool names carry more BM25 weight.</p>
      </Step>
      <Step n={3} id="filter" title="Write the Rules as One Filter" code={<CodeCard title="python" tabs={[{ label: "python", code: FILTER }]} />}>
        <p>Every rule is an ordinary filter condition: a keyword match, a numeric range, a date range, or a geo radius.</p>
        <p>
          <code className="font-mono text-ink">min_should</code> expresses “near the client <em>or</em> remote-friendly” in the same filter, with no post-processing in the agent.
        </p>
      </Step>
      <Step n={4} id="query" title="Compose Retrieval, Fusion and Scoring" code={<CodeCard title="python" tabs={[{ label: "python", code: QUERY }]} />}>
        <p>Two prefetches search the same filtered candidates: one by meaning, one by BM25 keywords. Weighted RRF merges them.</p>
        <p>The outer formula query adds skill coverage, a Gaussian geo decay around the client city, and rating. It is one request, and Qdrant runs all of it.</p>
      </Step>
      <Step n={5} id="method" title="Wrap It in a Typed Method" code={<CodeCard title="python" tabs={[{ label: "python", code: METHOD }]} />}>
        <p>Put the query behind a static method with type hints and a docstring. That is the whole tool definition: no decorators, no MCP SDK and no web framework.</p>
        <p>
          The method returns JSON with an <code className="font-mono text-ink">explain</code> block, so an agent can say which rules it applied.
        </p>
      </Step>
      <Step
        n={6}
        id="expose"
        title="Expose It With Graftcode Gateway"
        code={
          <div className="space-y-4">
            <CodeCard title="shell" tabs={[{ label: "shell", code: GATEWAY }]} />
            <CodeCard tabs={CALLS} />
          </div>
        }
      >
        <p>
          Graftcode Gateway loads the module, publishes each public static method as an MCP tool, and generates typed packages for other languages. <code className="font-mono text-ink">--types</code> limits what it exposes to one class.
        </p>
        <p>Claude Code, any MCP client, the web app, and Java or .NET services now call the same Python method and the same Qdrant query.</p>
      </Step>
    </div>
  );
}
