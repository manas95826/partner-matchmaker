"use client";

import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { CITIES, SKILL_SUGGESTIONS, type Bucket, type MarketResponse } from "./types";
import { ErrorBanner, Label, Select, TagInput } from "./ui";

const SERIES = ["#DC244C", "#6047FF", "#009688", "#03A9F4", "#FF9800", "#9C27B0", "#4CAF50", "#00BCD4"];

export function MarketIntel() {
  const [skills, setSkills] = useState<string[]>(["kubernetes"]);
  const [city, setCity] = useState("");
  const [data, setData] = useState<MarketResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const r = await fetch("/api/market", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ skills, city }),
        });
        setData(await r.json());
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [skills, city]);

  const rate = data?.day_rate_eur;

  return (
    <div className="space-y-5">
      <div className="card grid grid-cols-1 gap-4 p-5 md:grid-cols-[1fr_220px]">
        <div>
          <Label hint="any of">Skills</Label>
          <TagInput values={skills} onChange={setSkills} suggestions={SKILL_SUGGESTIONS} placeholder="Whole bench" />
        </div>
        <div>
          <Label>City</Label>
          <Select value={city} onChange={setCity} options={[{ value: "", label: "All cities" }, ...CITIES.map((c) => ({ value: c, label: c }))]} />
        </div>
      </div>

      {data?.error && <ErrorBanner error={data.error} hint={data.hint} />}

      {data && !data.error && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: loading ? 0.6 : 1 }} className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="card p-5 lg:col-span-1">
            <div className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-2">Supply</div>
            <motion.div key={data.matching} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-2 text-[56px] font-semibold leading-none tracking-[-1.5px]">
              {data.matching}
            </motion.div>
            <div className="text-[13px] text-ink-2">consultants match</div>

            <div className="mt-8 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-2">Day rate (EUR)</div>
            {rate?.median != null ? (
              <RateBand min={rate.min!} p25={rate.p25!} median={rate.median} p75={rate.p75!} max={rate.max!} />
            ) : (
              <div className="mt-3 text-ink-3">–</div>
            )}
            <div className="mt-6 font-mono text-[11px] leading-relaxed text-ink-3">
              {data.explain.pipeline.map((p) => (
                <div key={p}>› {p}</div>
              ))}
              <div>
                › {data.explain.latency_ms} ms in Qdrant · {data._transport.roundtrip_ms} ms graft RTT
              </div>
            </div>
          </div>

          <div className="card p-5 lg:col-span-2">
            <div className="grid gap-8 sm:grid-cols-2">
              <Bars title="By city" buckets={data.by_city.slice(0, 8)} color={SERIES[0]} />
              <div className="space-y-8">
                <Bars title="By seniority" buckets={sortSeniority(data.by_seniority)} color={SERIES[1]} />
                <Bars title="By clearance" buckets={data.by_clearance} color={SERIES[2]} />
              </div>
            </div>
            <div className="mt-8">
              <Stack title="Practice mix" buckets={data.by_practice} />
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}

function sortSeniority(b: Bucket[]) {
  const order = ["junior", "mid", "senior", "principal"];
  return [...b].sort((x, y) => order.indexOf(x.value) - order.indexOf(y.value));
}

function Bars({ title, buckets, color }: { title: string; buckets: Bucket[]; color: string }) {
  const max = Math.max(...buckets.map((b) => b.count), 1);
  return (
    <div>
      <div className="mb-3 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-2">{title}</div>
      <div className="space-y-2">
        {buckets.map((b, i) => (
          <div key={b.value} className="grid grid-cols-[92px_1fr_32px] items-center gap-2 text-[13px]">
            <span className="truncate capitalize text-ink-2">{b.value.replace("_", " ")}</span>
            <div className="h-5 overflow-hidden rounded bg-surface-2">
              <motion.div
                className="h-full rounded"
                style={{ background: color }}
                initial={{ width: 0 }}
                animate={{ width: `${(b.count / max) * 100}%` }}
                transition={{ delay: i * 0.04, duration: 0.6, ease: "easeOut" }}
              />
            </div>
            <span className="text-right font-mono text-ink">{b.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Stack({ title, buckets }: { title: string; buckets: Bucket[] }) {
  const total = buckets.reduce((s, b) => s + b.count, 0) || 1;
  return (
    <div>
      <div className="mb-3 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-2">{title}</div>
      <div className="flex h-7 gap-[2px] overflow-hidden rounded-md">
        {buckets.map((b, i) => (
          <motion.div
            key={b.value}
            title={`${b.value}: ${b.count}`}
            initial={{ flexGrow: 0 }}
            animate={{ flexGrow: b.count / total }}
            transition={{ duration: 0.7, delay: i * 0.05 }}
            style={{ background: SERIES[i % SERIES.length], flexBasis: 0 }}
          />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-ink-2">
        {buckets.map((b, i) => (
          <span key={b.value} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: SERIES[i % SERIES.length] }} />
            {b.value} <span className="font-mono text-ink">{b.count}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function RateBand({ min, p25, median, p75, max }: { min: number; p25: number; median: number; p75: number; max: number }) {
  const lo = 300;
  const hi = 2100;
  const pos = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`;
  return (
    <div className="mt-4">
      <div className="relative h-10">
        <div className="absolute top-1/2 h-px w-full bg-line" />
        <motion.div className="absolute top-1/2 h-[2px] -translate-y-1/2 bg-ink-3" initial={{ left: pos(median), right: `calc(100% - ${pos(median)})` }} animate={{ left: pos(min), right: `calc(100% - ${pos(max)})` }} />
        <motion.div
          className="gradient-line absolute top-1/2 h-4 -translate-y-1/2 rounded"
          initial={{ left: pos(median), width: 0 }}
          animate={{ left: pos(p25), width: `calc(${pos(p75)} - ${pos(p25)})` }}
          transition={{ type: "spring", stiffness: 140, damping: 20 }}
        />
        <motion.div className="absolute top-1/2 h-7 w-[3px] -translate-y-1/2 rounded bg-white" animate={{ left: pos(median) }} />
      </div>
      <div className="mt-2 grid grid-cols-3 text-center">
        <div>
          <div className="font-mono text-[15px] font-semibold">€{p25}</div>
          <div className="text-[11px] text-ink-3">p25</div>
        </div>
        <div>
          <div className="font-mono text-[18px] font-semibold text-ink">€{median}</div>
          <div className="text-[11px] text-ink-3">median</div>
        </div>
        <div>
          <div className="font-mono text-[15px] font-semibold">€{p75}</div>
          <div className="text-[11px] text-ink-3">p75</div>
        </div>
      </div>
      <div className="mt-1 text-center font-mono text-[11px] text-ink-3">
        range €{min} – €{max}
      </div>
    </div>
  );
}
