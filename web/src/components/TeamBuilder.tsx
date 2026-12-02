"use client";

import { AnimatePresence, motion } from "motion/react";
import { Loader2, Plus, Users, X } from "lucide-react";
import { useState } from "react";
import { CandidateDrawer } from "./CandidateDrawer";
import { CITIES, CLEARANCES, type Candidate, type TeamResponse } from "./types";
import { Avatar, Button, ErrorBanner, Label, Pill, Segmented, Select } from "./ui";

export function TeamBuilder() {
  const [brief, setBrief] = useState("Sovereign-cloud RAG platform for a public-sector agency: ingest 2M documents, hybrid search, agent workflows.");
  const [roles, setRoles] = useState(["ML engineer", "Search engineer", "Platform engineer", "Security architect", "Programme manager"]);
  const [draft, setDraft] = useState("");
  const [city, setCity] = useState("Berlin");
  const [rate, setRate] = useState(1600);
  const [clr, setClr] = useState("baseline");
  const [data, setData] = useState<TeamResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState<Candidate | null>(null);

  async function run() {
    setLoading(true);
    setData(null);
    try {
      const r = await fetch("/api/team", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ brief, roles, city, maxDayRate: rate, minClearance: clr, availableBy: "" }),
      });
      setData(await r.json());
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[360px_1fr]">
      <div className="card h-fit space-y-5 p-5">
        <div>
          <Label>Project brief</Label>
          <textarea
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            rows={4}
            className="w-full resize-none rounded-lg border border-line bg-surface-2 p-3 text-sm text-ink outline-none focus:border-line-strong"
          />
        </div>
        <div>
          <Label hint={`${roles.length} roles`}>Roles to staff</Label>
          <div className="space-y-1.5">
            <AnimatePresence initial={false}>
              {roles.map((r, i) => (
                <motion.div
                  key={r}
                  layout
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  className="flex items-center gap-2 rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm"
                >
                  <span className="font-mono text-[11px] text-ink-3">{String(i + 1).padStart(2, "0")}</span>
                  <span className="flex-1">{r}</span>
                  <button aria-label={`Remove ${r}`} onClick={() => setRoles(roles.filter((x) => x !== r))} className="text-ink-3 hover:text-ink">
                    <X size={14} />
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (draft.trim() && !roles.includes(draft.trim())) setRoles([...roles, draft.trim()]);
                setDraft("");
              }}
              className="flex gap-2"
            >
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Add a role, e.g. Data engineer"
                className="h-10 flex-1 rounded-lg border border-dashed border-line-strong bg-transparent px-3 text-sm outline-none placeholder:text-ink-3"
              />
              <button type="submit" aria-label="Add role" className="rounded-lg border border-line-strong px-3 text-ink-2 hover:text-ink">
                <Plus size={16} />
              </button>
            </form>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>City</Label>
            <Select value={city} onChange={setCity} options={[{ value: "", label: "Anywhere" }, ...CITIES.map((c) => ({ value: c, label: c }))]} />
          </div>
          <div>
            <Label hint={`€${rate}`}>Rate cap</Label>
            <input type="range" min={600} max={2000} step={50} value={rate} onChange={(e) => setRate(Number(e.target.value))} className="mt-3 w-full" />
          </div>
        </div>
        <div>
          <Label>Minimum clearance</Label>
          <Segmented layoutId="team-clr" value={clr} onChange={setClr} options={CLEARANCES} />
        </div>
        <Button onClick={run} disabled={loading || !roles.length} className="w-full">
          {loading ? <Loader2 size={16} className="animate-spin" /> : <Users size={16} />}
          Assemble team · <code className="font-mono text-[12px] font-normal opacity-80">assemble_team()</code>
        </Button>
      </div>

      <div className="min-w-0">
        {data?.error && <ErrorBanner error={data.error} hint={data.hint} />}
        {!data && !loading && (
          <div className="card dot-grid flex h-full min-h-[360px] flex-col items-center justify-center p-10 text-center">
            <Users size={36} className="text-ink-3" />
            <div className="mt-3 text-[17px] font-semibold">One call, a whole team</div>
            <p className="mt-1 max-w-md text-[14px] text-ink-2">
              For each role, one hybrid query runs with filters and a title-match boost. A <code className="font-mono">has_id</code> exclusion keeps people unique, and you get two alternates per seat.
            </p>
          </div>
        )}
        {loading && (
          <div className="space-y-3">
            {roles.map((r, i) => (
              <motion.div key={r} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.08 }} className="card flex items-center gap-4 p-4">
                <div className="skeleton h-12 w-12 rounded-full" />
                <div className="flex-1 space-y-2">
                  <div className="skeleton h-3 w-24 rounded" />
                  <div className="skeleton h-4 w-48 rounded" />
                </div>
              </motion.div>
            ))}
          </div>
        )}
        {data && !data.error && (
          <div>
            <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Kpi label="Seats filled" value={`${data.team.length}/${data.team.length + data.unfilled_roles.length}`} />
              <Kpi label="Daily burn" value={`€${data.daily_burn_eur.toLocaleString()}`} />
              <Kpi label="Monthly (20d)" value={`€${(data.daily_burn_eur * 20).toLocaleString()}`} />
              <Kpi label="Qdrant total" value={`${data.explain.latency_ms} ms`} />
            </div>
            <div className="space-y-3">
              {data.team.map((t, i) => (
                <motion.div
                  key={t.role}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1, type: "spring", stiffness: 240, damping: 24 }}
                  className="card overflow-hidden"
                >
                  <div className="flex flex-wrap items-center gap-4 p-4">
                    <div className="w-[150px] shrink-0">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">Role</div>
                      <div className="text-[15px] font-semibold">{t.role}</div>
                    </div>
                    <button onClick={() => setOpen(t.pick)} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-1 text-left hover:bg-surface-2">
                      <Avatar name={t.pick.name} id={t.pick.id} size={44} />
                      <div className="min-w-0">
                        <div className="truncate font-semibold">{t.pick.name}</div>
                        <div className="truncate text-[13px] text-ink-2">
                          {t.pick.title} · {t.pick.city} · {t.pick.available_in_days === 0 ? "available now" : `in ${t.pick.available_in_days}d`}
                        </div>
                      </div>
                    </button>
                    <div className="flex items-center gap-2">
                      {t.pick.clearance !== "none" && <Pill tone="teal">{t.pick.clearance.replace("_", " ")}</Pill>}
                      <div className="text-right font-mono text-[16px] font-semibold">€{t.pick.day_rate_eur}</div>
                    </div>
                  </div>
                  {t.alternates.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-line bg-surface-2/40 px-4 py-2.5">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">Alternates</span>
                      {t.alternates.map((a) => (
                        <button key={a.id} onClick={() => setOpen(a)} className="flex items-center gap-2 rounded-full border border-line py-0.5 pl-0.5 pr-3 text-[12.5px] hover:border-line-strong">
                          <Avatar name={a.name} id={a.id} size={22} />
                          {a.name} <span className="font-mono text-ink-3">€{a.day_rate_eur}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </motion.div>
              ))}
              {data.unfilled_roles.map((r) => (
                <div key={r} className="card border-dashed p-4 text-ink-2">
                  <span className="font-semibold text-ink">{r}</span>: nobody passes every filter. Try relaxing clearance or the rate cap.
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-lg border border-line bg-surface-1 p-3 font-mono text-[11.5px] leading-relaxed text-ink-2">
              {data.explain.pipeline.map((p) => (
                <div key={p}>› {p}</div>
              ))}
            </div>
          </div>
        )}
      </div>
      <CandidateDrawer c={open} onClose={() => setOpen(null)} onPick={setOpen} />
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="card p-4">
      <div className="font-mono text-[20px] font-semibold">{value}</div>
      <div className="text-[11px] uppercase tracking-[0.08em] text-ink-3">{label}</div>
    </motion.div>
  );
}
