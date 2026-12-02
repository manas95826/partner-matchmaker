"use client";

import { AnimatePresence, motion } from "motion/react";
import { Search, Shuffle, Sparkles } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { BenchMap } from "./BenchMap";
import { CandidateCard, CardSkeleton } from "./CandidateCard";
import { CandidateDrawer } from "./CandidateDrawer";
import { PipelineViz } from "./PipelineViz";
import { CITIES, CLEARANCES, LANGUAGES, SKILL_SUGGESTIONS, type Candidate, type SearchResponse } from "./types";
import { cx, ErrorBanner, Label, Segmented, Select, TagInput, Toggle } from "./ui";

interface Form {
  query: string;
  skills: string[];
  city: string;
  radiusKm: number;
  remoteOk: boolean;
  maxDayRate: number;
  minClearance: string;
  availableBy: string;
  languages: string[];
}

const PRESETS: { name: string; blurb: string; form: Form }[] = [
  {
    name: "Defence RAG",
    blurb: "Classified-document assistant, Copenhagen, SECRET",
    form: {
      query: "RAG assistant over classified documents for a defence agency",
      skills: ["llm", "rag", "qdrant"],
      city: "Copenhagen",
      radiusKm: 400,
      remoteOk: true,
      maxDayRate: 1500,
      minClearance: "secret",
      availableBy: "2027-02-01",
      languages: [],
    },
  },
  {
    name: "Bank platform",
    blurb: "Kubernetes landing zone for a bank, Berlin, German speaker",
    form: {
      query: "Kubernetes platform migration and landing zones for a regulated bank",
      skills: ["kubernetes", "terraform", "azure"],
      city: "Berlin",
      radiusKm: 300,
      remoteOk: false,
      maxDayRate: 1300,
      minClearance: "",
      availableBy: "",
      languages: ["German"],
    },
  },
  {
    name: "Nordic data",
    blurb: "Streaming lakehouse, Stockholm, Swedish speaker",
    form: {
      query: "real-time streaming lakehouse with Kafka and dbt for a telecom",
      skills: ["kafka", "dbt", "spark"],
      city: "Stockholm",
      radiusKm: 600,
      remoteOk: true,
      maxDayRate: 1400,
      minClearance: "",
      availableBy: "2027-01-31",
      languages: ["Swedish"],
    },
  },
  {
    name: "Zero trust",
    blurb: "NIS2 + zero-trust programme, Amsterdam, baseline vetting",
    form: {
      query: "zero trust architecture and NIS2 readiness for an energy company",
      skills: ["zero trust", "iam", "security architecture"],
      city: "Amsterdam",
      radiusKm: 500,
      remoteOk: true,
      maxDayRate: 1600,
      minClearance: "baseline",
      availableBy: "",
      languages: [],
    },
  },
];

type Mode = "hybrid" | "diverse";

export function MatchPanel() {
  const [form, setForm] = useState<Form>(PRESETS[0].form);
  const [mode, setMode] = useState<Mode>("hybrid");
  const [diversity, setDiversity] = useState(0.6);
  const [data, setData] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState<Candidate | null>(null);
  const [activePreset, setActivePreset] = useState<string | null>(PRESETS[0].name);
  const reqId = useRef(0);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setActivePreset(null);
    setForm((f) => ({ ...f, [k]: v }));
  };

  const run = useCallback(async (f: Form, m: Mode, d: number) => {
    const id = ++reqId.current;
    setLoading(true);
    try {
      const r =
        m === "hybrid"
          ? await fetch("/api/search", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ ...f, limit: 9 }),
            })
          : await fetch("/api/diverse", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ query: f.query, skills: f.skills, maxDayRate: f.maxDayRate, diversity: d, limit: 9 }),
            });
      const j = await r.json();
      if (id !== reqId.current) return;
      setData(j.error ? { ...(data ?? { results: [] }), ...j } : j);
    } catch (e) {
      if (id === reqId.current) setData({ results: [], error: String(e) } as unknown as SearchResponse);
    } finally {
      if (id === reqId.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live search, debounced on every filter change.
  useEffect(() => {
    const t = setTimeout(() => run(form, mode, diversity), 280);
    return () => clearTimeout(t);
  }, [form, mode, diversity, run]);

  const results = data?.results ?? [];
  const maxScore = Math.max(...results.map((r) => r.score ?? 0), 0.0001);

  return (
    <div>
      {/* presets */}
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
        {PRESETS.map((p) => (
          <motion.button
            key={p.name}
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              setForm(p.form);
              setActivePreset(p.name);
            }}
            className={cx(
              "shrink-0 rounded-xl border px-4 py-2.5 text-left transition-colors",
              activePreset === p.name ? "border-red/70 bg-red/10" : "border-line bg-surface-1 hover:border-line-strong",
            )}
          >
            <div className="flex items-center gap-1.5 text-[13.5px] font-semibold">
              <Sparkles size={13} className={activePreset === p.name ? "text-red" : "text-ink-3"} /> {p.name}
            </div>
            <div className="text-[12px] text-ink-2">{p.blurb}</div>
          </motion.button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[300px_1fr_340px]">
        {/* Filters */}
        <div className="card h-fit space-y-5 p-5">
          <div>
            <Label>The need</Label>
            <div className="relative">
              <Search size={15} className="absolute left-3 top-3 text-ink-3" />
              <textarea
                value={form.query}
                onChange={(e) => set("query", e.target.value)}
                rows={3}
                className="w-full resize-none rounded-lg border border-line bg-surface-2 py-2.5 pl-9 pr-3 text-sm text-ink outline-none placeholder:text-ink-3 focus:border-line-strong"
                placeholder="Describe the engagement…"
              />
            </div>
          </div>
          <div>
            <Label hint="any of">Skills</Label>
            <TagInput values={form.skills} onChange={(v) => set("skills", v)} suggestions={SKILL_SUGGESTIONS} placeholder="kubernetes, rag…" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>City</Label>
              <Select value={form.city} onChange={(v) => set("city", v)} options={[{ value: "", label: "Anywhere" }, ...CITIES.map((c) => ({ value: c, label: c }))]} />
            </div>
            <div>
              <Label hint={form.radiusKm ? `${form.radiusKm} km` : "boost"}>Radius</Label>
              <input type="range" min={0} max={1500} step={50} value={form.radiusKm} onChange={(e) => set("radiusKm", Number(e.target.value))} className="mt-3 w-full" disabled={!form.city} />
            </div>
          </div>
          <Toggle checked={form.remoteOk} onChange={(v) => set("remoteOk", v)} label="Accept remote-friendly people" />
          <div>
            <Label hint={form.maxDayRate ? `≤ €${form.maxDayRate}` : "no cap"}>Max day rate</Label>
            <input type="range" min={0} max={2000} step={50} value={form.maxDayRate} onChange={(e) => set("maxDayRate", Number(e.target.value))} className="w-full" />
          </div>
          <div>
            <Label>Minimum clearance</Label>
            <Segmented layoutId="clr" value={form.minClearance} options={CLEARANCES} onChange={(v) => set("minClearance", v)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Available by</Label>
              <input
                type="date"
                value={form.availableBy}
                onChange={(e) => set("availableBy", e.target.value)}
                className="h-[42px] w-full rounded-lg border border-line bg-surface-2 px-2 text-sm text-ink outline-none"
              />
            </div>
            <div>
              <Label>Language</Label>
              <Select value={form.languages[0] ?? ""} onChange={(v) => set("languages", v ? [v] : [])} options={[{ value: "", label: "Any" }, ...LANGUAGES.map((l) => ({ value: l, label: l }))]} />
            </div>
          </div>
        </div>

        {/* Results */}
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-baseline gap-3">
              <h3 className="text-[20px] font-semibold tracking-[-0.5px]">
                {mode === "hybrid" ? "Best matches" : "Diverse shortlist"}
              </h3>
              {data?.total_matching !== undefined && mode === "hybrid" && (
                <motion.span key={data.total_matching} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-[13px] text-ink-2">
                  {data.total_matching} pass every filter
                </motion.span>
              )}
            </div>
            <div className="flex items-center gap-3">
              {mode === "diverse" && (
                <label className="flex items-center gap-2 font-mono text-[12px] text-ink-2">
                  diversity {diversity.toFixed(1)}
                  <input type="range" min={0} max={1} step={0.1} value={diversity} onChange={(e) => setDiversity(Number(e.target.value))} className="w-24" />
                </label>
              )}
              <div className="w-[230px]">
                <Segmented
                  layoutId="mode"
                  value={mode}
                  onChange={setMode}
                  options={[
                    { value: "hybrid", label: "Hybrid rank" },
                    { value: "diverse", label: "MMR diverse" },
                  ]}
                />
              </div>
            </div>
          </div>
          {mode === "diverse" && (
            <div className="mb-3 flex items-center gap-2 text-[12.5px] text-ink-2">
              <Shuffle size={13} /> <code className="font-mono">shortlist_diverse</code> uses skills + rate only, and MMR spreads seniority, sector and location.
            </div>
          )}
          {data?.error && <div className="mb-3"><ErrorBanner error={data.error} hint={data.hint} /></div>}

          <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
            <AnimatePresence mode="popLayout">
              {loading && !results.length
                ? Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={`s${i}`} />)
                : results.map((c, i) => (
                    <CandidateCard key={`${mode}-${c.id}`} c={c} rank={i} maxScore={maxScore} onOpen={setOpen} selected={open?.id === c.id} />
                  ))}
            </AnimatePresence>
          </div>
          {!loading && !results.length && !data?.error && (
            <div className="card mt-2 p-8 text-center text-ink-2">No one passes every filter. Try raising the rate cap or widening the radius.</div>
          )}
        </div>

        {/* Explain + map */}
        <div className="space-y-5">
          <PipelineViz explain={data?.explain} transport={data?._transport} loading={loading} total={mode === "hybrid" ? data?.total_matching : undefined} />
          <BenchMap results={results} city={form.city} radiusKm={form.radiusKm} selectedId={open?.id} onSelect={setOpen} />
        </div>
      </div>

      <CandidateDrawer c={open} onClose={() => setOpen(null)} onPick={setOpen} />
    </div>
  );
}
