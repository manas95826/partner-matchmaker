"""Qdrant persistence + retrieval for the consultant roster.

Everything Qdrant-specific lives here. Uses Qdrant 1.20 features:

* Dense vectors (FastEmbed, client-side inference via ``models.Document``)
* BM25 scoring straight on a full-text payload index (``models.TextQuery``) - new in 1.20
* Weighted RRF fusion of dense + BM25 prefetches (1.17)
* Formula re-scoring with Gaussian geo-decay + rating boost (1.14)
* MMR diversity re-ranking for team building (1.15)
* Facets for market analytics (1.12)
* Recommend-by-example for "find me someone like X"
"""

from __future__ import annotations

import os
import time
from dataclasses import dataclass, field
from functools import lru_cache
from typing import Any

from qdrant_client import QdrantClient, models

COLLECTION = os.getenv("TALENT_COLLECTION", "consultants")
DENSE_MODEL = os.getenv("TALENT_DENSE_MODEL", "BAAI/bge-small-en-v1.5")
DENSE_SIZE = 384

CLEARANCE_LEVELS = {"none": 0, "baseline": 1, "secret": 2, "top_secret": 3}

CITY_COORDS = {
    "copenhagen": (55.6761, 12.5683), "aarhus": (56.1629, 10.2039), "stockholm": (59.3293, 18.0686),
    "oslo": (59.9139, 10.7522), "helsinki": (60.1699, 24.9384), "berlin": (52.5200, 13.4050),
    "munich": (48.1351, 11.5820), "amsterdam": (52.3676, 4.9041), "london": (51.5072, -0.1276),
    "warsaw": (52.2297, 21.0122), "krakow": (50.0647, 19.9450), "kraków": (50.0647, 19.9450),
    "lisbon": (38.7223, -9.1393), "madrid": (40.4168, -3.7038), "paris": (48.8566, 2.3522),
    "zurich": (47.3769, 8.5417), "dublin": (53.3498, -6.2603), "brussels": (50.8503, 4.3517),
    "tallinn": (59.4370, 24.7536),
}

PUBLIC_FIELDS = [
    "id", "name", "title", "seniority", "domain", "skills", "sectors", "bio", "city", "country",
    "location", "remote_ok", "day_rate_eur", "clearance", "languages", "certifications",
    "available_from", "years_experience", "rating", "projects_completed",
]


@lru_cache(maxsize=1)
def client() -> QdrantClient:
    url = os.getenv("QDRANT_URL", "http://localhost:6333")
    api_key = os.getenv("QDRANT_API_KEY") or None
    # models.Document(...) inputs are embedded client-side with FastEmbed (qdrant-client[fastembed]).
    return QdrantClient(url=url, api_key=api_key, timeout=30)


def _doc(text: str) -> models.Document:
    return models.Document(text=text, model=DENSE_MODEL)


# --------------------------------------------------------------------------------------
# Schema + ingestion
# --------------------------------------------------------------------------------------

def ensure_collection(recreate: bool = False) -> None:
    c = client()
    if recreate and c.collection_exists(COLLECTION):
        c.delete_collection(COLLECTION)
    if c.collection_exists(COLLECTION):
        return

    c.create_collection(
        COLLECTION,
        vectors_config={
            "profile": models.VectorParams(size=DENSE_SIZE, distance=models.Distance.COSINE),
        },
    )

    # BM25 on a full-text payload index (Qdrant 1.20): no sparse vectors, no avg_len bookkeeping.
    c.create_payload_index(
        COLLECTION,
        field_name="search_text",
        field_schema=models.TextIndexParams(
            type=models.TextIndexType.TEXT,
            tokenizer=models.TokenizerType.WORD,
            lowercase=True,
            ascii_folding=True,
            stemmer=models.SnowballParams(
                type=models.Snowball.SNOWBALL, language=models.SnowballLanguage.ENGLISH
            ),
            stopwords=models.Language.ENGLISH,
            scoring=True,
        ),
    )

    # Plain full-text index on job titles - used as a 0/1 condition inside the rescoring formula.
    c.create_payload_index(
        COLLECTION,
        field_name="title",
        field_schema=models.TextIndexParams(
            type=models.TextIndexType.TEXT,
            tokenizer=models.TokenizerType.WORD,
            lowercase=True,
            stemmer=models.SnowballParams(
                type=models.Snowball.SNOWBALL, language=models.SnowballLanguage.ENGLISH
            ),
        ),
    )

    keyword = models.PayloadSchemaType.KEYWORD
    for f in ["skills", "domain", "seniority", "city", "country", "clearance", "languages",
              "certifications", "sectors"]:
        c.create_payload_index(COLLECTION, field_name=f, field_schema=keyword)
    c.create_payload_index(COLLECTION, field_name="day_rate_eur", field_schema=models.PayloadSchemaType.INTEGER)
    c.create_payload_index(COLLECTION, field_name="clearance_level", field_schema=models.PayloadSchemaType.INTEGER)
    c.create_payload_index(COLLECTION, field_name="years_experience", field_schema=models.PayloadSchemaType.INTEGER)
    c.create_payload_index(COLLECTION, field_name="rating", field_schema=models.PayloadSchemaType.FLOAT)
    c.create_payload_index(COLLECTION, field_name="available_from", field_schema=models.PayloadSchemaType.DATETIME)
    c.create_payload_index(COLLECTION, field_name="location", field_schema=models.PayloadSchemaType.GEO)
    c.create_payload_index(COLLECTION, field_name="remote_ok", field_schema=models.PayloadSchemaType.BOOL)


def _embedding_text(p: dict) -> str:
    return (
        f"{p['title']}. {p['domain']}. Skills: {', '.join(p['skills'])}. "
        f"Sectors: {', '.join(p['sectors'])}. {p['bio']}"
    )


def ingest(roster: list[dict], batch_size: int = 64) -> int:
    c = client()
    points = []
    for p in roster:
        payload = dict(p)
        # Field the BM25 index scores against: skills are repeated so exact tech terms weigh in.
        payload["search_text"] = " ".join([
            p["title"], p["domain"], " ".join(p["skills"]), " ".join(p["skills"]),
            " ".join(p["certifications"]), " ".join(p["sectors"]), p["bio"],
        ])
        points.append(models.PointStruct(
            id=p["id"],
            vector={"profile": _doc(_embedding_text(p))},
            payload=payload,
        ))
    c.upload_points(COLLECTION, points=points, batch_size=batch_size, wait=True)
    return len(points)


# --------------------------------------------------------------------------------------
# Query building blocks
# --------------------------------------------------------------------------------------

@dataclass
class Filters:
    skills: list[str] = field(default_factory=list)
    require_all_skills: bool = False
    city: str | None = None
    radius_km: float | None = None
    remote_ok: bool | None = None
    max_rate: int | None = None
    min_clearance: str | None = None
    available_by: str | None = None  # ISO date
    languages: list[str] = field(default_factory=list)
    domain: str | None = None
    seniority: list[str] = field(default_factory=list)
    min_years: int | None = None
    exclude_ids: list[int] = field(default_factory=list)


def resolve_city(city: str | None) -> tuple[float, float] | None:
    if not city:
        return None
    return CITY_COORDS.get(city.strip().lower())


def build_filter(f: Filters) -> models.Filter | None:
    must: list[Any] = []
    must_not: list[Any] = []
    should: list[Any] = []

    skills = [s.strip().lower() for s in f.skills if s and s.strip()]
    if skills:
        if f.require_all_skills:
            must += [models.FieldCondition(key="skills", match=models.MatchValue(value=s)) for s in skills]
        else:
            must.append(models.FieldCondition(key="skills", match=models.MatchAny(any=skills)))

    if f.max_rate:
        must.append(models.FieldCondition(key="day_rate_eur", range=models.Range(lte=f.max_rate)))

    if f.min_clearance:
        lvl = CLEARANCE_LEVELS.get(f.min_clearance.strip().lower().replace(" ", "_"), 0)
        if lvl > 0:
            must.append(models.FieldCondition(key="clearance_level", range=models.Range(gte=lvl)))

    if f.available_by:
        ts = f.available_by if "T" in f.available_by else f"{f.available_by}T23:59:59Z"
        must.append(models.FieldCondition(key="available_from", range=models.DatetimeRange(lte=ts)))

    if f.languages:
        langs = [l.strip().title() for l in f.languages if l.strip()]
        must += [models.FieldCondition(key="languages", match=models.MatchValue(value=l)) for l in langs]

    if f.domain:
        must.append(models.FieldCondition(key="domain", match=models.MatchValue(value=f.domain)))

    if f.seniority:
        must.append(models.FieldCondition(key="seniority", match=models.MatchAny(any=[s.lower() for s in f.seniority])))

    if f.min_years:
        must.append(models.FieldCondition(key="years_experience", range=models.Range(gte=f.min_years)))

    coords = resolve_city(f.city)
    if f.city and f.radius_km:
        # "In or near <city>": inside the radius OR open to remote work.
        geo = None
        if coords:
            geo = models.FieldCondition(
                key="location",
                geo_radius=models.GeoRadius(center=models.GeoPoint(lat=coords[0], lon=coords[1]),
                                            radius=f.radius_km * 1000),
            )
        else:
            geo = models.FieldCondition(key="city", match=models.MatchValue(value=f.city.title()))
        if f.remote_ok:
            should += [geo, models.FieldCondition(key="remote_ok", match=models.MatchValue(value=True))]
        else:
            must.append(geo)
    elif f.remote_ok:
        must.append(models.FieldCondition(key="remote_ok", match=models.MatchValue(value=True)))

    if f.exclude_ids:
        must_not.append(models.HasIdCondition(has_id=f.exclude_ids))

    if not (must or must_not or should):
        return None
    flt = models.Filter(must=must or None, must_not=must_not or None)
    if should:
        flt.min_should = models.MinShould(conditions=should, min_count=1)
    return flt


def _query_text(query: str, f: Filters) -> str:
    parts = [query.strip()] if query and query.strip() else []
    if f.skills:
        parts.append(" ".join(f.skills))
    return " ".join(parts) or "experienced consultant"


@dataclass
class SearchTrace:
    """What Qdrant actually did - surfaced to the UI and to agents for transparency."""
    stages: list[str] = field(default_factory=list)
    filter_summary: list[str] = field(default_factory=list)
    took_ms: float = 0.0
    candidates_considered: int = 0


def describe_filter(f: Filters) -> list[str]:
    out = []
    if f.skills:
        out.append(("all of " if f.require_all_skills else "any of ") + ", ".join(f.skills))
    if f.max_rate:
        out.append(f"day rate ≤ €{f.max_rate}")
    if f.min_clearance and CLEARANCE_LEVELS.get(f.min_clearance.lower().replace(" ", "_"), 0) > 0:
        out.append(f"clearance ≥ {f.min_clearance}")
    if f.available_by:
        out.append(f"available by {f.available_by[:10]}")
    if f.languages:
        out.append("speaks " + " + ".join(l.title() for l in f.languages))
    if f.city and f.radius_km:
        out.append(f"within {int(f.radius_km)} km of {f.city.title()}" + (" or remote" if f.remote_ok else ""))
    elif f.remote_ok:
        out.append("remote-friendly")
    if f.domain:
        out.append(f"practice = {f.domain}")
    if f.seniority:
        out.append("seniority in " + "/".join(f.seniority))
    if f.min_years:
        out.append(f"{f.min_years}+ years")
    return out


def hybrid_search(
    query: str,
    f: Filters,
    limit: int = 10,
    dense_weight: float = 1.0,
    bm25_weight: float = 1.0,
    geo_boost: bool = True,
    bm25_text: str | None = None,
    title_hint: str | None = None,
) -> tuple[list[models.ScoredPoint], SearchTrace]:
    """Dense + BM25 hybrid retrieval with filters pushed into every prefetch, fused with weighted RRF,
    then re-scored with a formula (geo proximity + rating)."""
    c = client()
    trace = SearchTrace(filter_summary=describe_filter(f))
    flt = build_filter(f)
    text = _query_text(query, f)
    pre_limit = max(60, limit * 6)

    fused = models.Prefetch(
        prefetch=[
            models.Prefetch(query=_doc(text), using="profile", filter=flt, limit=pre_limit),
            models.Prefetch(
                query=models.TextQuery(text=models.TextQueryInput(
                    query=bm25_text or text,
                    scoring=models.Bm25Scoring(bm25=models.Bm25Params(k=1.2, b=0.6)),
                )),
                using="search_text",
                filter=flt,
                limit=pre_limit,
            ),
        ],
        query=models.RrfQuery(rrf=models.Rrf(k=60, weights=[dense_weight, bm25_weight])),
        limit=pre_limit,
    )
    trace.stages = [
        f"dense · {DENSE_MODEL} · top {pre_limit} (filtered)",
        f"bm25 · full-text index `search_text` · top {pre_limit} (filtered)",
        f"weighted RRF k=60 · weights dense={dense_weight} bm25={bm25_weight}",
    ]

    coords = resolve_city(f.city)
    sum_terms: list[Any] = [
        models.MultExpression(mult=[100.0, "$score"]),  # RRF scores are ~0.01-0.03; scale up
        models.MultExpression(mult=[0.15, models.DivExpression(div=models.DivParams(left="rating", right=5.0))]),
    ]
    formula_desc = ["100·rrf", "0.15·rating/5"]
    # Filter conditions evaluate to 1/0 inside a formula: reward covering *more* of the requested skills.
    wanted = [s.strip().lower() for s in f.skills if s.strip()]
    if wanted:
        per = round(0.9 / len(wanted), 3)
        for sk in wanted:
            sum_terms.append(models.MultExpression(mult=[
                per, models.FieldCondition(key="skills", match=models.MatchValue(value=sk))]))
        formula_desc.append(f"0.9·skill_coverage({len(wanted)})")
    if title_hint:
        sum_terms.append(models.MultExpression(mult=[
            1.2, models.FieldCondition(key="title", match=models.MatchText(text=title_hint))]))
        formula_desc.append(f"1.2·title~'{title_hint}'")
    if geo_boost and coords:
        sum_terms.append(models.MultExpression(mult=[0.6, models.GaussDecayExpression(
            gauss_decay=models.DecayParamsExpression(
                x=models.GeoDistance(geo_distance=models.GeoDistanceParams(
                    origin=models.GeoPoint(lat=coords[0], lon=coords[1]), to="location")),
                scale=400_000,  # 400 km -> 0.5
                midpoint=0.5,
            ))]))
        formula_desc.append(f"0.6·gauss_geo({f.city.title()}, 400km)")
    trace.stages.append("formula · " + " + ".join(formula_desc))

    t0 = time.perf_counter()
    res = c.query_points(
        COLLECTION,
        prefetch=fused,
        query=models.FormulaQuery(formula=models.SumExpression(sum=sum_terms), defaults={"rating": 4.0}),
        limit=limit,
        with_payload=models.PayloadSelectorInclude(include=PUBLIC_FIELDS),
    )
    trace.took_ms = round((time.perf_counter() - t0) * 1000, 1)
    trace.candidates_considered = pre_limit * 2
    return res.points, trace


def diverse_search(query: str, f: Filters, limit: int, diversity: float = 0.5) -> list[models.ScoredPoint]:
    """Dense search with MMR re-ranking, so a shortlist isn't five clones of the same profile."""
    res = client().query_points(
        COLLECTION,
        query=models.NearestQuery(
            nearest=_doc(_query_text(query, f)),
            mmr=models.Mmr(diversity=diversity, candidates_limit=max(50, limit * 8)),
        ),
        using="profile",
        query_filter=build_filter(f),
        limit=limit,
        with_payload=models.PayloadSelectorInclude(include=PUBLIC_FIELDS),
    )
    return res.points


def recommend_like(ids: list[int], f: Filters, limit: int) -> list[models.ScoredPoint]:
    f.exclude_ids = list(set(f.exclude_ids) | set(ids))
    res = client().query_points(
        COLLECTION,
        query=models.RecommendQuery(recommend=models.RecommendInput(
            positive=ids, strategy=models.RecommendStrategy.AVERAGE_VECTOR)),
        using="profile",
        query_filter=build_filter(f),
        limit=limit,
        with_payload=models.PayloadSelectorInclude(include=PUBLIC_FIELDS),
    )
    return res.points


def get_by_ids(ids: list[int]) -> list[models.Record]:
    return client().retrieve(COLLECTION, ids=ids, with_payload=models.PayloadSelectorInclude(include=PUBLIC_FIELDS))


def facet(key: str, f: Filters, limit: int = 20) -> list[tuple[Any, int]]:
    res = client().facet(COLLECTION, key=key, facet_filter=build_filter(f), limit=limit, exact=True)
    return [(h.value, h.count) for h in res.hits]


def scroll_rates(f: Filters, max_points: int = 2000) -> list[dict]:
    pts, _ = client().scroll(
        COLLECTION, scroll_filter=build_filter(f), limit=max_points,
        with_payload=models.PayloadSelectorInclude(include=["day_rate_eur", "seniority", "city"]),
    )
    return [p.payload for p in pts]


def count(f: Filters) -> int:
    return client().count(COLLECTION, count_filter=build_filter(f), exact=True).count
