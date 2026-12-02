"use client";

import { AnimatePresence, motion } from "motion/react";
import { CalendarDays, Languages, Loader2, MapPin, Repeat2, ShieldCheck, Star, X } from "lucide-react";
import { useEffect, useState } from "react";
import { clearanceTone } from "./CandidateCard";
import type { Candidate, SimilarResponse } from "./types";
import { Avatar, Button, Pill } from "./ui";

export function CandidateDrawer({ c, onClose, onPick }: { c: Candidate | null; onClose: () => void; onPick: (c: Candidate) => void }) {
  const [similarFor, setSimilarFor] = useState<{ id: number; data: SimilarResponse } | null>(null);
  const [loading, setLoading] = useState(false);
  const similar = similarFor && c && similarFor.id === c.id ? similarFor.data : null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function findBackup() {
    if (!c) return;
    setLoading(true);
    try {
      const r = await fetch("/api/similar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: c.id, maxDayRate: 0, availableBy: "", limit: 4 }),
      });
      setSimilarFor({ id: c.id, data: await r.json() });
    } finally {
      setLoading(false);
    }
  }

  return (
    <AnimatePresence>
      {c && (
        <>
          <motion.div
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            className="scroll-thin fixed right-0 top-0 z-50 h-full w-full max-w-[520px] overflow-y-auto border-l border-line bg-bg p-6"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 34 }}
            role="dialog"
            aria-label={`${c.name} profile`}
          >
            <button onClick={onClose} className="absolute right-4 top-4 rounded-lg p-2 text-ink-2 hover:bg-surface-2 hover:text-ink" aria-label="Close">
              <X size={18} />
            </button>
            <div className="flex items-center gap-4">
              <Avatar name={c.name} id={c.id} size={56} />
              <div>
                <div className="text-[22px] font-semibold tracking-[-0.5px]">{c.name}</div>
                <div className="text-ink-2">{c.title}</div>
                <div className="mt-1 font-mono text-[11px] text-ink-3">id {c.id} · {c.practice}</div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2">
              <Stat label="Day rate" value={`€${c.day_rate_eur.toLocaleString()}`} />
              <Stat label="Experience" value={`${c.years_experience} yrs`} />
              <Stat label="Rating" value={c.rating.toFixed(2)} icon={<Star size={12} />} />
            </div>

            <div className="mt-5 space-y-2 text-[14px] text-ink-2">
              <Row icon={<MapPin size={15} />}>
                {c.city}, {c.country} {c.remote_ok && <Pill tone="muted">remote-friendly</Pill>}
              </Row>
              <Row icon={<CalendarDays size={15} />}>
                {c.available_in_days === 0 ? "Available now" : `Available from ${c.available_from} (${c.available_in_days} days)`}
              </Row>
              <Row icon={<Languages size={15} />}>{c.languages.join(", ")}</Row>
              <Row icon={<ShieldCheck size={15} />}>
                <Pill tone={clearanceTone(c.clearance)}>{c.clearance.replace("_", " ")}</Pill>
              </Row>
            </div>

            {c.why && (
              <div className="mt-5 rounded-lg border border-line bg-surface-1 p-4">
                <div className="mb-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-2">Why this match</div>
                <ul className="space-y-1 text-[13.5px]">
                  {c.why.map((w) => (
                    <li key={w} className="flex gap-2">
                      <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-red" />
                      {w}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p className="mt-5 text-[14.5px] leading-relaxed text-ink">{c.summary}</p>

            <Section title="Skills">
              {c.skills.map((s) => (
                <Pill key={s} tone={c.matched_skills?.includes(s) ? "red" : "default"}>
                  {s}
                </Pill>
              ))}
            </Section>
            {c.certifications.length > 0 && (
              <Section title="Certifications">
                {c.certifications.map((s) => (
                  <Pill key={s} tone="violet">
                    {s}
                  </Pill>
                ))}
              </Section>
            )}
            <Section title="Sectors">
              {c.sectors.map((s) => (
                <Pill key={s} tone="muted">
                  {s}
                </Pill>
              ))}
            </Section>

            <div className="mt-6 border-t border-line pt-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="font-semibold">Need a backup?</div>
                  <div className="text-[13px] text-ink-2">
                    <code className="font-mono text-[12px]">find_similar</code> runs a Qdrant recommend query on this profile.
                  </div>
                </div>
                <Button variant="outline" onClick={findBackup} disabled={loading}>
                  {loading ? <Loader2 size={15} className="animate-spin" /> : <Repeat2 size={15} />} Find similar
                </Button>
              </div>
              <AnimatePresence>
                {similar && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="mt-4 space-y-2">
                    {similar.results.map((s, i) => (
                      <motion.button
                        key={s.id}
                        initial={{ opacity: 0, x: 12 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.06 }}
                        onClick={() => onPick(s)}
                        className="flex w-full items-center gap-3 rounded-lg border border-line bg-surface-1 p-3 text-left hover:border-line-strong"
                      >
                        <Avatar name={s.name} id={s.id} size={32} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[14px] font-semibold">{s.name}</div>
                          <div className="truncate text-[12px] text-ink-2">
                            {s.title} · {s.city}
                          </div>
                        </div>
                        <div className="text-right font-mono text-[13px]">
                          €{s.day_rate_eur}
                          <div className="text-[10.5px] text-ink-3">sim {s.score?.toFixed(3)}</div>
                        </div>
                      </motion.button>
                    ))}
                    <div className="pt-1 font-mono text-[11px] text-ink-3">
                      {similar.explain.pipeline[0]} · {similar.explain.latency_ms} ms
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

function Stat({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-line bg-surface-1 p-3">
      <div className="flex items-center gap-1 font-mono text-[16px] font-semibold">
        {icon}
        {value}
      </div>
      <div className="text-[11px] uppercase tracking-[0.08em] text-ink-3">{label}</div>
    </div>
  );
}

function Row({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="text-ink-3">{icon}</span>
      <span className="flex flex-wrap items-center gap-2">{children}</span>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-5">
      <div className="mb-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-2">{title}</div>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}
