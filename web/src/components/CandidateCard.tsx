"use client";

import { motion } from "motion/react";
import { Award, Clock, MapPin, ShieldCheck, Star } from "lucide-react";
import type { Candidate } from "./types";
import { Avatar, cx, Pill } from "./ui";

export function clearanceTone(c: string) {
  return c === "top_secret" ? "red" : c === "secret" ? "violet" : c === "baseline" ? "teal" : "muted";
}

export function CandidateCard({
  c,
  rank,
  maxScore,
  onOpen,
  selected,
}: {
  c: Candidate;
  rank: number;
  maxScore: number;
  onOpen: (c: Candidate) => void;
  selected?: boolean;
}) {
  const pct = c.score && maxScore ? Math.max(8, Math.round((c.score / maxScore) * 100)) : 0;
  const matched = new Set(c.matched_skills ?? []);
  return (
    <motion.button
      layout
      type="button"
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ delay: rank * 0.045, type: "spring", stiffness: 260, damping: 26 }}
      whileHover={{ y: -3 }}
      onClick={() => onOpen(c)}
      className={cx(
        "group relative flex w-full flex-col overflow-hidden rounded-xl border bg-surface-1 p-4 text-left transition-colors",
        selected ? "border-red/70" : "border-line hover:border-line-strong",
      )}
    >
      <span className="absolute right-3 top-3 font-mono text-[11px] text-ink-3">#{rank + 1}</span>
      <div className="flex items-start gap-3">
        <Avatar name={c.name} id={c.id} />
        <div className="min-w-0 flex-1 pr-6">
          <div className="truncate text-[15px] font-semibold text-ink">{c.name}</div>
          <div className="truncate text-[13px] text-ink-2">{c.title}</div>
        </div>
      </div>

      {c.score !== undefined && (
        <div className="mt-3 flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-8">
            <motion.div
              className="gradient-line h-full rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ delay: 0.2 + rank * 0.05, duration: 0.7, ease: "easeOut" }}
            />
          </div>
          <span className="font-mono text-[11px] text-ink-3">{c.score.toFixed(2)}</span>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] text-ink-2">
        <span className="inline-flex items-center gap-1">
          <MapPin size={13} /> {c.city}
          {c.distance_km !== undefined && <span className="text-ink-3">· {c.distance_km} km</span>}
        </span>
        <span className="inline-flex items-center gap-1">
          <Clock size={13} /> {c.available_in_days === 0 ? "now" : `${c.available_in_days}d`}
        </span>
        <span className="inline-flex items-center gap-1">
          <Star size={13} /> {c.rating.toFixed(1)}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {c.skills.slice(0, 6).map((s) => (
          <span
            key={s}
            className={cx(
              "rounded-full px-2 py-0.5 text-[11.5px]",
              matched.has(s) ? "bg-red/15 text-red-light ring-1 ring-red/40" : "bg-surface-2 text-ink-2",
            )}
          >
            {s}
          </span>
        ))}
      </div>

      <div className="mt-auto flex items-end justify-between gap-2 pt-4">
        <div className="flex flex-wrap gap-1.5">
          {c.clearance !== "none" && (
            <Pill tone={clearanceTone(c.clearance)}>
              <ShieldCheck size={12} /> {c.clearance.replace("_", " ")}
            </Pill>
          )}
          {c.certifications.length > 0 && (
            <Pill tone="muted">
              <Award size={12} /> {c.certifications.length}
            </Pill>
          )}
          {c.remote_ok && <Pill tone="muted">remote</Pill>}
        </div>
        <div className="text-right">
          <div className="font-mono text-[17px] font-semibold text-ink">€{c.day_rate_eur.toLocaleString()}</div>
          <div className="text-[11px] text-ink-3">per day</div>
        </div>
      </div>
    </motion.button>
  );
}

export function CardSkeleton() {
  return (
    <div className="rounded-xl border border-line p-4">
      <div className="flex gap-3">
        <div className="skeleton h-10 w-10 rounded-full" />
        <div className="flex-1 space-y-2">
          <div className="skeleton h-4 w-2/3 rounded" />
          <div className="skeleton h-3 w-1/2 rounded" />
        </div>
      </div>
      <div className="skeleton mt-4 h-1.5 w-full rounded" />
      <div className="mt-4 flex gap-2">
        <div className="skeleton h-5 w-14 rounded-full" />
        <div className="skeleton h-5 w-16 rounded-full" />
        <div className="skeleton h-5 w-12 rounded-full" />
      </div>
      <div className="skeleton mt-6 h-6 w-20 rounded" />
    </div>
  );
}
