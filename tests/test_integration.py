"""Integration tests against a live Qdrant with the seeded roster (scripts/seed.py).

Skipped automatically when Qdrant is not reachable.
"""
import json
import urllib.request

import pytest

from talent_matching import TalentMatching as T


def _qdrant_up() -> bool:
    try:
        urllib.request.urlopen("http://localhost:6333/readyz", timeout=2)
        return True
    except Exception:
        return False


pytestmark = pytest.mark.skipif(not _qdrant_up(), reason="Qdrant not running on :6333")


def test_find_candidates_respects_every_hard_filter():
    r = json.loads(T.find_candidates("classified RAG", "rag, llm", "Copenhagen", 400, True, 1500,
                                     "secret", "2027-02-01", "", 10))
    assert r["results"]
    for c in r["results"]:
        assert c["day_rate_eur"] <= 1500
        assert c["clearance"] in ("secret", "top_secret")
        assert c["available_from"] <= "2027-02-01"
        assert set(c["skills"]) & {"rag", "llm"}
        assert c["remote_ok"] or c["distance_km"] <= 400
    assert len(r["explain"]["pipeline"]) == 4


def test_skill_coverage_boost_ranks_full_matches_first():
    r = json.loads(T.find_candidates("", "llm, rag, qdrant", "", 0, False, 0, "", "", "", 10))
    cov = [len(c["matched_skills"]) for c in r["results"]]
    assert cov[0] == 3
    assert cov == sorted(cov, reverse=True) or cov[:3] == [3, 3, 3]


def test_assemble_team_matches_roles_and_is_unique():
    r = json.loads(T.assemble_team("RAG platform", "ML engineer; Programme manager; Security architect",
                                   "Berlin", 1600, "", ""))
    titles = [t["pick"]["title"].lower() for t in r["team"]]
    assert "ml engineer" in titles[0]
    assert "programme manager" in titles[1]
    assert "security architect" in titles[2]
    assert len({t["pick"]["id"] for t in r["team"]}) == 3
    assert r["daily_burn_eur"] == sum(t["pick"]["day_rate_eur"] for t in r["team"])


def test_find_similar_excludes_reference_and_caps_rate():
    r = json.loads(T.find_similar(333, 900, "", 5))
    assert r["results"] and all(c["id"] != 333 and c["day_rate_eur"] <= 900 for c in r["results"])


def test_diverse_shortlist_spreads_cities():
    plain = json.loads(T.shortlist_diverse("kubernetes platform", "kubernetes", 0, 0.0, 8))
    diverse = json.loads(T.shortlist_diverse("kubernetes platform", "kubernetes", 0, 0.9, 8))
    spread = lambda r: len({c["city"] for c in r["results"]}) + len({c["seniority"] for c in r["results"]})
    assert spread(diverse) >= spread(plain)


def test_market_snapshot_percentiles_are_ordered():
    r = json.loads(T.market_snapshot("kubernetes", ""))
    d = r["day_rate_eur"]
    assert r["matching"] > 0 and d["min"] <= d["p25"] <= d["median"] <= d["p75"] <= d["max"]
    assert sum(b["count"] for b in r["by_seniority"]) == r["matching"]


def test_get_consultant_missing():
    assert "error" in json.loads(T.get_consultant(10_000_000))
