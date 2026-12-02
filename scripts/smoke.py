"""End-to-end smoke test: web API -> TS graft / MCP -> Graftcode Gateway -> Python -> Qdrant.

    python3 scripts/smoke.py [http://localhost:3000]
"""
import json
import sys
import urllib.request

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3000"


def call(path, body=None):
    req = urllib.request.Request(
        BASE + path,
        data=json.dumps(body).encode() if body is not None else None,
        headers={"content-type": "application/json"},
        method="POST" if body is not None else "GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")


checks = []


def check(name, cond, detail=""):
    checks.append(bool(cond))
    print(f"{'PASS' if cond else 'FAIL'}  {name}  {detail}")


s, h = call("/api/health")
check("health: graft", h.get("graft", {}).get("ok"), f"{h.get('graft', {}).get('consultants')} consultants")
check("health: mcp", h.get("mcp", {}).get("ok"), f"{h.get('mcp', {}).get('tools')} tools")

s, r = call("/api/search", {"query": "RAG assistant for a bank", "skills": ["llm", "rag"], "city": "Copenhagen",
                            "radiusKm": 300, "remoteOk": True, "maxDayRate": 1300, "languages": ["Danish"], "limit": 5})
res = r.get("results", [])
check("find_candidates via graft", s == 200 and len(res) > 0, f"{r.get('total_matching')} matching · {r.get('_transport', {}).get('roundtrip_ms')} ms")
check("  filters respected", all(c["day_rate_eur"] <= 1300 and "Danish" in c["languages"] for c in res))
check("  explain block", len(r.get("explain", {}).get("pipeline", [])) == 4)

s, r = call("/api/search", {"query": "classified RAG", "skills": ["rag"], "minClearance": "secret", "limit": 10})
check("clearance filter", all(c["clearance"] in ("secret", "top_secret") for c in r.get("results", [])) and r.get("results"))

s, r = call("/api/team", {"brief": "RAG platform", "roles": ["ML engineer", "Security architect", "Programme manager"],
                          "city": "Berlin", "maxDayRate": 1600, "minClearance": "baseline"})
team = r.get("team", [])
check("assemble_team via graft", len(team) == 3, ", ".join(f"{t['role']}→{t['pick']['title']}" for t in team))
check("  unique people", len({t["pick"]["id"] for t in team}) == len(team))

s, r = call("/api/market", {"skills": ["kafka"], "city": ""})
check("market_snapshot via graft", r.get("matching", 0) > 0, f"{r.get('matching')} · median €{r.get('day_rate_eur', {}).get('median')}")

s, r = call("/api/diverse", {"query": "kubernetes", "skills": ["kubernetes"], "maxDayRate": 1200, "diversity": 0.6, "limit": 5})
check("shortlist_diverse (MMR) via graft", len(r.get("results", [])) == 5)

s, r = call("/api/similar", {"id": 333, "limit": 3})
check("find_similar (recommend) via graft", len(r.get("results", [])) == 3 and all(c["id"] != 333 for c in r["results"]))

s, r = call("/api/consultant/333")
check("get_consultant via graft", r.get("id") == 333, r.get("name", ""))

s, r = call("/api/mcp/tools")
names = [t["name"] for t in r.get("tools", [])]
check("MCP tools/list", {"find_candidates", "assemble_team", "market_snapshot"} <= set(names), ", ".join(names))

s, r = call("/api/mcp/call", {"name": "find_candidates", "arguments": {
    "query": "zero trust", "skills": "zero trust, iam", "city": "Amsterdam", "radius_km": 500, "remote_ok": True,
    "max_day_rate": 1600, "min_clearance": "baseline", "available_by": "", "languages": "", "limit": 3}})
check("MCP tools/call find_candidates", len((r.get("result") or {}).get("results", [])) == 3, f"{r.get('took_ms')} ms")

# Visual tutorial: page renders, and its precomputed numbers still match the live query
try:
    with urllib.request.urlopen(BASE + "/tutorial", timeout=120) as resp:
        page_ok = resp.status == 200 and b"Constraint-Aware Matching" in resp.read()
except Exception:
    page_ok = False
check("tutorial page renders", page_ok)
from pathlib import Path  # noqa: E402
tut = json.loads((Path(__file__).resolve().parents[1] / "web/src/data/tutorial.json").read_text())
d = tut["scenarios"][0]
stored = [x["id"] for x in d["combos"][",".join(d["keys"])]["c"]["slots"]]
s, r = call("/api/search", {"query": d["query"], "skills": d["skills"], "city": d["city"], "radiusKm": d["radius_km"],
                            "remoteOk": d["remote_ok"], "maxDayRate": d["constraints"]["rate"],
                            "minClearance": d["constraints"]["clearance"], "availableBy": d["constraints"]["availability"],
                            "languages": [], "limit": 10})
live = [c["id"] for c in r.get("results", [])]
check("  tutorial data matches live query", live == stored, "rerun scripts/build_tutorial_data.py if this fails")

print(f"\n{sum(checks)}/{len(checks)} checks passed")
sys.exit(0 if all(checks) else 1)
