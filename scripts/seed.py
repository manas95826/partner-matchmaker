"""Create the `consultants` collection in Qdrant and load the synthetic roster.

    uv run python scripts/seed.py            # create if missing + upsert
    uv run python scripts/seed.py --recreate # drop and rebuild
"""
import argparse
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "talent_service"))

from talent_core import data_gen, store  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("--recreate", action="store_true")
ap.add_argument("-n", type=int, default=640)
args = ap.parse_args()

t0 = time.perf_counter()
store.ensure_collection(recreate=args.recreate)
roster = data_gen.generate(args.n)
n = store.ingest(roster)
print(f"Loaded {n} consultants into '{store.COLLECTION}' in {time.perf_counter() - t0:.1f}s")
