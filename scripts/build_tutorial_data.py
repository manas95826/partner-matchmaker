"""Precompute the numbers behind the visual tutorial page (web/src/app/tutorial).

Every figure on the tutorial comes from running real queries against the seeded sample roster
(640 synthetic consultants, SEED 1729). Nothing is hand-typed, so the page stays honest:

    uv run python scripts/build_tutorial_data.py      # Qdrant must be running and seeded

For each scenario and each on/off combination of its hard constraints, three approaches run:

  A. "Search, then filter"  - dense top-10 with no filter; the agent drops violators afterwards
  B. "Filtered dense"       - dense top-10 with the filter inside Qdrant (no keywords, no rescoring)
  C. "Composed query"       - what find_candidates() runs: dense + BM25 prefetches, both filtered,
                              weighted RRF, formula rescoring (skills, title, geo decay, rating)

Output: web/src/data/tutorial.json
"""

from __future__ import annotations

import itertools
import json
import math
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "talent_service"))

from qdrant_client import models  # noqa: E402

from talent_core import store  # noqa: E402
from talent_core.store import CLEARANCE_LEVELS, Filters  # noqa: E402

OUT = ROOT / "web" / "src" / "data" / "tutorial.json"
TOP = 10

SCENARIOS = [
    {
        "id": "defence",
        "name": "Defence RAG",
        "query": "RAG assistant over classified documents for a defence agency",
        "skills": ["llm", "rag", "qdrant"],
        "city": "Copenhagen", "radius_km": 400, "remote_ok": True,
        "constraints": {"rate": 1500, "clearance": "secret", "location": True, "availability": "2027-02-01"},
    },
    {
        "id": "bank",
        "name": "Bank platform",
        "query": "Kubernetes platform migration and landing zones for a regulated bank",
        "skills": ["kubernetes", "terraform", "azure"],
        "city": "Berlin", "radius_km": 300, "remote_ok": False,
        "constraints": {"rate": 1300, "location": True, "language": "German"},
    },
    {
        "id": "nordic",
        "name": "Nordic data",
        "query": "real-time streaming lakehouse with Kafka and dbt for a telecom",
        "skills": ["kafka", "dbt", "spark"],
        "city": "Stockholm", "radius_km": 600, "remote_ok": True,
        "constraints": {"rate": 1400, "location": True, "availability": "2027-01-31", "language": "Swedish"},
    },
    {
        "id": "zerotrust",
        "name": "Zero trust",
        "query": "zero trust architecture and NIS2 readiness for an energy company",
        "skills": ["zero trust", "iam", "security architecture"],
        "city": "Amsterdam", "radius_km": 500, "remote_ok": True,
        "constraints": {"rate": 1600, "clearance": "baseline", "location": True},
    },
]

ORDER = ["rate", "clearance", "location", "availability", "language"]


def haversine_km(a: dict, lat: float, lon: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(a["lat"]), math.radians(lat)
    dp, dl = p2 - p1, math.radians(lon - a["lon"])
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h))


def make_filters(sc: dict, active: set[str]) -> Filters:
    c = sc["constraints"]
    loc = "location" in active
    return Filters(
        skills=list(sc["skills"]),
        city=sc["city"],  # city always set: the geo *boost* is ranking, not filtering
        radius_km=sc["radius_km"] if loc else None,
        remote_ok=sc["remote_ok"] if loc else None,
        max_rate=c["rate"] if "rate" in active else None,
        min_clearance=c.get("clearance") if "clearance" in active else None,
        available_by=c.get("availability") if "availability" in active else None,
        languages=[c["language"]] if "language" in active and c.get("language") else [],
    )


def violations(p: dict, sc: dict, active: set[str]) -> list[str]:
    """The checks an agent would have to do itself after an unfiltered search."""
    c = sc["constraints"]
    out = []
    wanted = {s.lower() for s in sc["skills"]}
    if not wanted & {s.lower() for s in p["skills"]}:
        out.append("skills")
    if "rate" in active and p["day_rate_eur"] > c["rate"]:
        out.append("rate")
    if "clearance" in active and CLEARANCE_LEVELS[p["clearance"]] < CLEARANCE_LEVELS[c["clearance"]]:
        out.append("clearance")
    if "location" in active:
        lat, lon = store.resolve_city(sc["city"])
        inside = haversine_km(p["location"], lat, lon) <= sc["radius_km"]
        if not (inside or (sc["remote_ok"] and p["remote_ok"])):
            out.append("location")
    if "availability" in active and p["available_from"][:10] > c["availability"]:
        out.append("availability")
    if "language" in active and c["language"] not in p["languages"]:
        out.append("language")
    return out


def slot(p: dict, sc: dict, active: set[str]) -> dict:
    lat, lon = store.resolve_city(sc["city"])
    wanted = [s.lower() for s in sc["skills"]]
    have = {s.lower() for s in p["skills"]}
    return {
        "id": p["id"],
        "name": p["name"],
        "title": p["title"],
        "city": p["city"],
        "rate": p["day_rate_eur"],
        "clearance": p["clearance"],
        "remote": p["remote_ok"],
        "km": round(haversine_km(p["location"], lat, lon)),
        "skills": [s for s in wanted if s in have],
        "violations": violations(p, sc, active),
    }


def dense(sc: dict, flt: models.Filter | None, limit: int) -> list[dict]:
    text = store._query_text(sc["query"], Filters(skills=sc["skills"]))
    res = store.client().query_points(
        store.COLLECTION, query=store._doc(text), using="profile", query_filter=flt, limit=limit,
        with_payload=True,
    )
    return [p.payload for p in res.points]


def summarize(slots: list[dict], n_skills: int) -> dict:
    ok = [s for s in slots if not s["violations"]]
    cov = [len(s["skills"]) / n_skills for s in ok] or [0]
    kms = sorted(s["km"] for s in ok) or [0]
    return {
        "valid": len(ok),
        "coverage": round(100 * sum(cov) / len(cov)),
        "median_km": kms[len(kms) // 2],
        "full_coverage": sum(1 for s in ok if len(s["skills"]) == n_skills),
    }


def formula_breakdown(points, sc: dict) -> list[dict]:
    """Reconstruct the formula terms for the composed query's top results (same constants as store.py)."""
    lat, lon = store.resolve_city(sc["city"])
    wanted = [s.lower() for s in sc["skills"]]
    per = round(0.9 / len(wanted), 3)
    out = []
    for pt in points[:5]:
        p = pt.payload
        have = {s.lower() for s in p["skills"]}
        skills = per * sum(1 for s in wanted if s in have)
        rating = 0.15 * p["rating"] / 5
        km = haversine_km(p["location"], lat, lon)
        geo = 0.6 * math.exp(math.log(0.5) * (km / 400) ** 2)  # Qdrant gauss decay, midpoint 0.5 at scale
        rrf = pt.score - skills - rating - geo
        out.append({
            "name": p["name"], "title": p["title"], "city": p["city"], "score": round(pt.score, 3),
            "terms": {"rrf": round(rrf, 3), "skills": round(skills, 3), "geo": round(geo, 3), "rating": round(rating, 3)},
        })
    return out


def funnel(sc: dict) -> list[dict]:
    steps = [{"label": "Whole bench", "count": store.count(Filters())}]
    steps.append({"label": "Has a requested skill", "key": "skills", "count": store.count(Filters(skills=sc["skills"]))})
    active: set[str] = set()
    for k in ORDER:
        if k in sc["constraints"]:
            active.add(k)
            steps.append({"key": k, "count": store.count(make_filters(sc, active))})
    return steps


def main() -> None:
    store.client().get_collection(store.COLLECTION)  # fail fast if Qdrant isn't up
    out = {
        "generated": date.today().isoformat(),
        "roster": store.count(Filters()),
        "model": store.DENSE_MODEL,
        "scenarios": [],
    }
    for sc in SCENARIOS:
        keys = [k for k in ORDER if k in sc["constraints"]]
        combos = {}
        for r in range(len(keys) + 1):
            for subset in itertools.combinations(keys, r):
                active = set(subset)
                f = make_filters(sc, active)
                n = len(sc["skills"])
                # A: unfiltered dense search, agent filters afterwards
                a = [slot(p, sc, active) for p in dense(sc, None, TOP)]
                # B: dense with the filter inside Qdrant
                b = [slot(p, sc, active) for p in dense(sc, store.build_filter(f), TOP)]
                # C: the composed query find_candidates() runs
                pts, trace = store.hybrid_search(sc["query"], f, limit=TOP)
                cc = [slot(p.payload, sc, active) for p in pts]
                # How deep would an unfiltered search have to go to collect 10 valid people?
                deep = dense(sc, None, 640)
                need, got = None, 0
                for i, p in enumerate(deep, 1):
                    if not violations(p, sc, active):
                        got += 1
                        if got == TOP:
                            need = i
                            break
                key = ",".join(k for k in keys if k in active)
                combos[key] = {
                    "matching": store.count(f),
                    "depth_for_10": need,
                    "a": {"slots": a, **summarize(a, n)},
                    "b": {"slots": b, **summarize(b, n)},
                    "c": {"slots": cc, **summarize(cc, n)},
                    "stages": trace.stages,
                    "filters": trace.filter_summary,
                }
        full = make_filters(sc, set(keys))
        pts, _ = store.hybrid_search(sc["query"], full, limit=TOP)
        out["scenarios"].append({
            "id": sc["id"], "name": sc["name"], "query": sc["query"], "skills": sc["skills"],
            "city": sc["city"], "radius_km": sc["radius_km"], "remote_ok": sc["remote_ok"],
            "constraints": sc["constraints"], "keys": keys,
            "combos": combos,
            "funnel": funnel(sc),
            "formula": formula_breakdown(pts, sc),
        })
        print(f"{sc['name']}: {len(combos)} combinations")

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
