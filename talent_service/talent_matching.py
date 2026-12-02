"""Consultant & partner matching - typed business tools backed by Qdrant.

Every public static method on ``TalentMatching`` is hosted by Graftcode Gateway and becomes,
with zero glue code:

* an MCP tool (``http://<gateway>/mcp``) that Claude or any agent can call, and
* a strongly-typed "graft" client for Java, .NET, TypeScript, Python, Ruby or PHP.

Conventions that keep the contract agent-friendly:

* Parameters are primitives. Lists are comma-separated strings ("kubernetes, terraform").
* Every parameter is required by the MCP schema, so "no constraint" is expressed as an empty
  string, ``0``, or ``false``.
* Results are JSON documents (returned as ``str``) with an ``explain`` block describing exactly
  what Qdrant did, so agents can reason about why a candidate matched.
"""

import json
import math
import time
from datetime import date, datetime

from talent_core import store
from talent_core.store import Filters

_TODAY = date(2026, 12, 1)  # the roster is generated relative to this date


def _as_list(value) -> list[str]:
    """Accept a comma/semicolon separated string, a JSON array string, or a real list."""
    if value is None:
        return []
    if isinstance(value, (list, tuple)):
        return [str(v).strip() for v in value if str(v).strip()]
    s = str(value).strip()
    if not s:
        return []
    if s.startswith("["):
        try:
            return [str(v).strip() for v in json.loads(s) if str(v).strip()]
        except json.JSONDecodeError:
            pass
    sep = ";" if ";" in s else ","
    return [p.strip() for p in s.split(sep) if p.strip()]


def _blank(v) -> str | None:
    s = (str(v).strip() if v is not None else "")
    return s or None


def _haversine_km(a: tuple[float, float], b: dict) -> float:
    lat1, lon1 = map(math.radians, a)
    lat2, lon2 = math.radians(b["lat"]), math.radians(b["lon"])
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 6371.0 * 2 * math.asin(math.sqrt(h))


def _card(payload: dict, score: float | None, f: Filters | None = None) -> dict:
    """Shape a Qdrant point into an agent-friendly candidate card with match reasons."""
    p = dict(payload)
    avail = datetime.fromisoformat(p["available_from"].replace("Z", "+00:00")).date()
    days = (avail - _TODAY).days
    card = {
        "id": p["id"],
        "name": p["name"],
        "title": p["title"],
        "seniority": p["seniority"],
        "practice": p["domain"],
        "city": p["city"],
        "country": p["country"],
        "remote_ok": p["remote_ok"],
        "day_rate_eur": p["day_rate_eur"],
        "clearance": p["clearance"],
        "languages": p["languages"],
        "skills": p["skills"],
        "certifications": p["certifications"],
        "sectors": p["sectors"],
        "years_experience": p["years_experience"],
        "rating": p["rating"],
        "available_from": avail.isoformat(),
        "available_in_days": max(0, days),
        "summary": p["bio"],
        "location": p["location"],
    }
    if score is not None:
        card["score"] = round(float(score), 4)
    if f is not None:
        wanted = [s.lower() for s in f.skills]
        have = set(p["skills"])
        reasons = []
        matched = [s for s in wanted if s in have]
        if wanted:
            card["matched_skills"] = matched
            card["missing_skills"] = [s for s in wanted if s not in have]
            reasons.append(f"{len(matched)}/{len(wanted)} required skills")
        coords = store.resolve_city(f.city)
        if coords:
            km = round(_haversine_km(coords, p["location"]))
            card["distance_km"] = km
            reasons.append(f"{km} km from {f.city.title()}" + (" · remote-friendly" if p["remote_ok"] else ""))
        if f.max_rate:
            reasons.append(f"€{p['day_rate_eur']}/day (≤ €{f.max_rate})")
        if f.min_clearance and store.CLEARANCE_LEVELS.get(f.min_clearance.lower().replace(" ", "_"), 0) > 0:
            reasons.append(f"clearance: {p['clearance']}")
        reasons.append("available now" if days <= 0 else f"available in {days} days")
        card["why"] = reasons
    return card


def _explain(trace: store.SearchTrace, extra: dict | None = None) -> dict:
    out = {
        "engine": "Qdrant 1.20 Query API",
        "pipeline": trace.stages,
        "filters": trace.filter_summary or ["none"],
        "latency_ms": trace.took_ms,
    }
    if extra:
        out.update(extra)
    return out


def _dump(obj: dict) -> str:
    return json.dumps(obj, ensure_ascii=False)


def _filters(skills="", city="", radius_km=0, remote_ok=False, max_day_rate=0, min_clearance="",
             available_by="", languages="", require_all_skills=False) -> Filters:
    return Filters(
        skills=_as_list(skills),
        require_all_skills=bool(require_all_skills),
        city=_blank(city),
        radius_km=float(radius_km) if radius_km and _blank(city) else None,
        remote_ok=bool(remote_ok) or None,
        max_rate=int(max_day_rate) if max_day_rate else None,
        min_clearance=_blank(min_clearance),
        available_by=_blank(available_by),
        languages=_as_list(languages),
    )


class TalentMatching:
    """Find, compare and staff consultants from the partner bench using Qdrant hybrid search."""

    @staticmethod
    def find_candidates(
        query: str,
        skills: str,
        city: str,
        radius_km: int,
        remote_ok: bool,
        max_day_rate: int,
        min_clearance: str,
        available_by: str,
        languages: str,
        limit: int,
    ) -> str:
        """Find consultants for an engagement: hybrid search (dense + BM25, weighted RRF) with hard filters inside Qdrant, re-ranked by proximity, skill coverage and rating. Every argument is required; use '' / 0 / false for "no constraint". skills and languages are comma-separated (skills: has at least one; languages: speaks all). min_clearance: none|baseline|secret|top_secret. available_by: ISO date. radius_km is a hard limit around city (0 = only boost nearby); remote_ok=true also admits remote-friendly people outside it. limit 1-25. Returns JSON {results, total_matching, explain}.
        query: free-text need, e.g. 'RAG assistant for a bank, must handle Danish documents' ('' allowed).
        skills: comma-separated skills the person must have at least one of, e.g. 'kubernetes, terraform' ('' = any).
        city: engagement city, e.g. 'Copenhagen' ('' = anywhere). radius_km: km around city (0 = only boost nearby, no hard limit).
        remote_ok: true = also accept remote-friendly people outside the radius.
        max_day_rate: EUR ceiling (0 = no limit). min_clearance: none|baseline|secret|top_secret ('' = none).
        available_by: ISO date the person must be free by, e.g. '2027-01-15' ('' = any).
        languages: comma-separated languages they must all speak ('' = any). limit: 1-25 results.
        Returns JSON {results:[candidate...], total_matching, explain}."""
        f = _filters(skills, city, radius_km, remote_ok, max_day_rate, min_clearance, available_by, languages)
        limit = max(1, min(int(limit or 8), 25))
        points, trace = store.hybrid_search(query, f, limit=limit)
        total = store.count(f)
        return _dump({
            "results": [_card(p.payload, p.score, f) for p in points],
            "total_matching": total,
            "explain": _explain(trace),
        })

    @staticmethod
    def get_consultant(consultant_id: int) -> str:
        """Fetch the full profile of one consultant by id (ids come from other tools' results). Returns JSON candidate or {error}."""
        recs = store.get_by_ids([int(consultant_id)])
        if not recs:
            return _dump({"error": f"No consultant with id {consultant_id}"})
        return _dump(_card(recs[0].payload, None))

    @staticmethod
    def find_similar(consultant_id: int, max_day_rate: int, available_by: str, limit: int) -> str:
        """Find backups similar to a given consultant (Qdrant recommend query on profile embeddings), e.g. when someone is booked or too expensive. max_day_rate: EUR cap (0 = none); available_by: ISO date ('' = any); limit 1-20. Returns JSON {reference, results, explain}.
        consultant_id: the reference person. max_day_rate: EUR ceiling (0 = none). available_by: ISO date ('' = any). limit: 1-20.
        Returns JSON {reference, results:[candidate...], explain}."""
        ref = store.get_by_ids([int(consultant_id)])
        if not ref:
            return _dump({"error": f"No consultant with id {consultant_id}"})
        f = _filters(max_day_rate=max_day_rate, available_by=available_by)
        t0 = time.perf_counter()
        pts = store.recommend_like([int(consultant_id)], f, max(1, min(int(limit or 5), 20)))
        took = round((time.perf_counter() - t0) * 1000, 1)
        return _dump({
            "reference": _card(ref[0].payload, None),
            "results": [_card(p.payload, p.score, f) for p in pts],
            "explain": {
                "engine": "Qdrant 1.20 Query API",
                "pipeline": [f"recommend · positive=[{consultant_id}] · strategy=average_vector · using=profile"],
                "filters": store.describe_filter(f) or ["none"],
                "latency_ms": took,
            },
        })

    @staticmethod
    def shortlist_diverse(query: str, skills: str, max_day_rate: int, diversity: float, limit: int) -> str:
        """Build a deliberately varied shortlist (mixed seniority, sectors, locations) instead of near-duplicates, using MMR re-ranking inside Qdrant. skills: comma-separated, has at least one ('' = any); max_day_rate: EUR cap (0 = none); diversity 0.0-1.0 (0.5 default); limit 1-20. Returns JSON {results, explain}.
        query: free-text need. skills: comma-separated, at least one required ('' = any). max_day_rate: EUR ceiling (0 = none).
        diversity: 0.0 (pure relevance) .. 1.0 (max variety), 0.5 is a good default. limit: 1-20.
        Returns JSON {results:[candidate...], explain}."""
        f = _filters(skills=skills, max_day_rate=max_day_rate)
        d = min(max(float(diversity if diversity is not None else 0.5), 0.0), 1.0)
        n = max(1, min(int(limit or 6), 20))
        t0 = time.perf_counter()
        pts = store.diverse_search(query, f, n, d)
        took = round((time.perf_counter() - t0) * 1000, 1)
        return _dump({
            "results": [_card(p.payload, p.score, f) for p in pts],
            "explain": {
                "engine": "Qdrant 1.20 Query API",
                "pipeline": [f"dense nearest · {store.DENSE_MODEL}", f"MMR · diversity={d} · candidates={max(50, n * 8)}"],
                "filters": store.describe_filter(f) or ["none"],
                "latency_ms": took,
            },
        })

    @staticmethod
    def assemble_team(
        project_brief: str,
        roles: str,
        city: str,
        max_day_rate: int,
        min_clearance: str,
        available_by: str,
    ) -> str:
        """Staff a whole project team in one call: best-fit consultant per role (no one used twice) plus two alternates each, and the daily burn. roles: semicolon- or comma-separated, e.g. 'ML engineer; platform engineer'. city: engagement city ('' = anywhere; remote-friendly people always qualify). max_day_rate: EUR cap per person (0 = none). min_clearance: none|baseline|secret|top_secret ('' = none). available_by: ISO date ('' = any). Returns JSON {team, daily_burn_eur, unfilled_roles, explain}.
        project_brief: what the engagement is, e.g. 'Sovereign-cloud RAG platform for a defence agency'.
        roles: semicolon- or comma-separated roles, e.g. 'ML engineer; platform engineer; security architect'.
        city: engagement city ('' = anywhere; remote-friendly people always qualify). max_day_rate: EUR ceiling per person (0 = none).
        min_clearance: none|baseline|secret|top_secret ('' = none). available_by: ISO date ('' = any).
        Returns JSON {team:[{role, pick, alternates}], daily_burn_eur, unfilled_roles, explain}."""
        role_list = _as_list(roles)[:8]
        if not role_list:
            return _dump({"error": "Provide at least one role"})
        used: set[int] = set()
        team, unfilled, total_ms = [], [], 0.0
        pipeline = None
        for role in role_list:
            f = _filters(city=city, radius_km=350 if _blank(city) else 0, remote_ok=True,
                         max_day_rate=max_day_rate, min_clearance=min_clearance, available_by=available_by)
            f.exclude_ids = sorted(used)
            q = f"{role}. {role}. Project: {project_brief}"
            pts, trace = store.hybrid_search(q, f, limit=3, bm25_text=role, title_hint=role)
            total_ms += trace.took_ms
            pipeline = trace.stages
            if not pts:
                unfilled.append(role)
                continue
            used.update(p.payload["id"] for p in pts[:1])
            team.append({
                "role": role,
                "pick": _card(pts[0].payload, pts[0].score, f),
                "alternates": [_card(p.payload, p.score, f) for p in pts[1:3]],
            })
        burn = sum(t["pick"]["day_rate_eur"] for t in team)
        base = _filters(city=city, radius_km=350 if _blank(city) else 0, remote_ok=True,
                        max_day_rate=max_day_rate, min_clearance=min_clearance, available_by=available_by)
        return _dump({
            "team": team,
            "daily_burn_eur": burn,
            "unfilled_roles": unfilled,
            "explain": {
                "engine": "Qdrant 1.20 Query API",
                "pipeline": (pipeline or []) + [f"{len(role_list)} role queries · has_id exclusion keeps people unique"],
                "filters": store.describe_filter(base) or ["none"],
                "latency_ms": round(total_ms, 1),
            },
        })

    @staticmethod
    def market_snapshot(skills: str, city: str) -> str:
        """Supply and pricing intelligence for a skill set via Qdrant facets and counts: how many match, split by city, seniority, clearance and practice, plus day-rate p25/median/p75. skills: comma-separated, has at least one ('' = whole bench); city: one city ('' = all). Returns JSON.
        skills: comma-separated, at least one required ('' = whole bench). city: restrict to one city ('' = all).
        Returns JSON {matching, by_city, by_seniority, by_clearance, by_practice, day_rate_eur:{p25,median,p75,min,max}, explain}."""
        f = _filters(skills=skills)
        if _blank(city):
            f.city, f.radius_km = city, 60
        t0 = time.perf_counter()
        total = store.count(f)
        by_city = store.facet("city", f, 20)
        by_sen = store.facet("seniority", f, 10)
        by_clr = store.facet("clearance", f, 10)
        by_dom = store.facet("domain", f, 10)
        rates = sorted(r["day_rate_eur"] for r in store.scroll_rates(f))
        took = round((time.perf_counter() - t0) * 1000, 1)

        def pct(q: float) -> int | None:
            if not rates:
                return None
            k = (len(rates) - 1) * q
            lo, hi = math.floor(k), math.ceil(k)
            return int(round(rates[lo] + (rates[hi] - rates[lo]) * (k - lo)))

        return _dump({
            "matching": total,
            "by_city": [{"value": v, "count": c} for v, c in by_city],
            "by_seniority": [{"value": v, "count": c} for v, c in by_sen],
            "by_clearance": [{"value": v, "count": c} for v, c in by_clr],
            "by_practice": [{"value": v, "count": c} for v, c in by_dom],
            "day_rate_eur": {"p25": pct(0.25), "median": pct(0.5), "p75": pct(0.75),
                             "min": rates[0] if rates else None, "max": rates[-1] if rates else None},
            "explain": {
                "engine": "Qdrant 1.20 Facet + Count API",
                "pipeline": ["count (exact)", "facet city / seniority / clearance / domain (exact)",
                             "scroll day_rate_eur for percentiles"],
                "filters": store.describe_filter(f) or ["none"],
                "latency_ms": took,
            },
        })

    @staticmethod
    def warmup() -> str:
        """Health check: loads the embedding model and reports collection size. Safe to call any time."""
        n = store.count(Filters())
        return _dump({"status": "ok", "collection": store.COLLECTION, "consultants": n,
                      "embedding_model": store.DENSE_MODEL})
