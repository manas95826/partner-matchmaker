"""Pure unit tests: argument parsing and Qdrant filter construction (no server needed)."""
from qdrant_client import models

from talent_core import data_gen, store
from talent_core.store import Filters
from talent_matching import _as_list, _filters


def test_as_list_accepts_every_shape_agents_send():
    assert _as_list("kubernetes, terraform") == ["kubernetes", "terraform"]
    assert _as_list("ML engineer; platform engineer") == ["ML engineer", "platform engineer"]
    assert _as_list('["rag", "llm"]') == ["rag", "llm"]  # Gateway passes JSON arrays as strings
    assert _as_list(["a", " b "]) == ["a", "b"]           # real lists from a graft
    assert _as_list("") == [] and _as_list(None) == []


def test_blank_means_no_constraint():
    f = _filters(skills="", city="", radius_km=300, max_day_rate=0, min_clearance="", available_by="")
    assert store.build_filter(f) is None
    assert f.radius_km is None  # radius without a city is ignored


def test_filter_has_rate_clearance_and_dates():
    f = _filters(skills="rag", max_day_rate=1200, min_clearance="secret", available_by="2027-01-15")
    flt = store.build_filter(f)
    keys = {c.key for c in flt.must}
    assert keys == {"skills", "day_rate_eur", "clearance_level", "available_from"}
    lvl = next(c for c in flt.must if c.key == "clearance_level")
    assert lvl.range.gte == 2


def test_geo_radius_or_remote_uses_min_should():
    f = _filters(city="Copenhagen", radius_km=300, remote_ok=True)
    flt = store.build_filter(f)
    assert flt.min_should is not None and flt.min_should.min_count == 1
    geo, remote = flt.min_should.conditions
    assert isinstance(geo.geo_radius, models.GeoRadius) and geo.geo_radius.radius == 300_000
    assert remote.key == "remote_ok"


def test_geo_radius_without_remote_is_hard():
    flt = store.build_filter(_filters(city="Berlin", radius_km=100, remote_ok=False))
    assert flt.min_should is None
    assert flt.must[0].geo_radius is not None


def test_languages_require_all():
    flt = store.build_filter(_filters(languages="danish, english"))
    assert [c.match.value for c in flt.must] == ["Danish", "English"]


def test_exclude_ids():
    f = Filters(exclude_ids=[1, 2])
    flt = store.build_filter(f)
    assert flt.must_not[0].has_id == [1, 2]


def test_roster_is_deterministic_and_sane():
    a, b = data_gen.generate(50), data_gen.generate(50)
    assert a == b
    for p in a:
        assert 0 <= p["clearance_level"] <= 3
        assert p["day_rate_eur"] > 300
        assert p["skills"] and p["languages"][0]
