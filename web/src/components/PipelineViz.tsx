"use client";

import { AnimatePresence, motion } from "motion/react";
import { Filter, GitMerge, Layers, Sigma, Sparkles, Type, Zap } from "lucide-react";
import type { Explain, Transport } from "./types";

function iconFor(stage: string) {
  const s = stage.toLowerCase();
  if (s.startsWith("dense")) return Sparkles;
  if (s.startsWith("bm25")) return Type;
  if (s.startsWith("formula")) return Sigma;
  if (s.includes("rrf")) return GitMerge;
  if (s.startsWith("mmr")) return Layers;
  return Zap;
}

const NAMES: [RegExp, string][] = [
  [/^dense/i, "Dense semantic retrieval"],
  [/^bm25/i, "BM25 keyword retrieval"],
  [/^weighted rrf/i, "Weighted RRF fusion"],
  [/^formula/i, "Formula rescoring"],
  [/^mmr/i, "MMR diversity re-rank"],
  [/^recommend/i, "Recommend by example"],
];

function splitStage(stage: string) {
  const [first, ...rest] = stage.split(" · ");
  const hit = NAMES.find(([re]) => re.test(first));
  if (!hit) return { head: first, rest };
  const extra = first.replace(/^(dense|bm25|weighted rrf|formula|mmr|recommend)\s*/i, "");
  return { head: hit[1], rest: extra ? [extra, ...rest] : rest };
}

export function PipelineViz({
  explain,
  transport,
  loading,
  total,
}: {
  explain?: Explain;
  transport?: Transport;
  loading: boolean;
  total?: number;
}) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <h3 className="text-[15px] font-semibold">What Qdrant did</h3>
        {explain && (
          <span className="font-mono text-[12px] text-ink-3">{explain.engine}</span>
        )}
      </div>

      <div className="mt-4">
        <div className="mb-2 flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-2">
          <Filter size={13} /> Hard filters (inside every prefetch)
        </div>
        <div className="flex flex-wrap gap-1.5">
          <AnimatePresence mode="popLayout">
            {(explain?.filters ?? ["none"]).map((f) => (
              <motion.span
                key={f}
                layout
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                className="rounded-md border border-line bg-surface-2 px-2 py-1 font-mono text-[11.5px] text-ink"
              >
                {f}
              </motion.span>
            ))}
          </AnimatePresence>
        </div>
      </div>

      <div className="relative mt-5">
        <div className="absolute bottom-3 left-[15px] top-3 w-px bg-line" />
        {loading && (
          <motion.div
            className="absolute left-[14px] top-3 w-[3px] rounded-full bg-red"
            initial={{ height: 0 }}
            animate={{ height: "88%" }}
            transition={{ duration: 0.9, ease: "easeInOut", repeat: Infinity, repeatType: "reverse" }}
          />
        )}
        <ol className="space-y-3">
          {(explain?.pipeline ?? ["dense ·", "bm25 ·", "weighted RRF ·", "formula ·"]).map((stage, i) => {
            const Icon = iconFor(stage);
            const { head, rest } = splitStage(stage);
            return (
              <motion.li
                key={`${i}-${stage}`}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: explain ? 1 : 0.35, x: 0 }}
                transition={{ delay: explain ? i * 0.12 : 0 }}
                className="relative flex gap-3"
              >
                <motion.span
                  className="relative z-10 flex h-[31px] w-[31px] shrink-0 items-center justify-center rounded-full border bg-surface-1"
                  animate={{
                    borderColor: explain && !loading ? "#DC244C" : "#2a3042",
                    color: explain && !loading ? "#FF8792" : "#656B7F",
                  }}
                  transition={{ delay: explain ? i * 0.12 + 0.1 : 0 }}
                >
                  <Icon size={14} />
                </motion.span>
                <div className="min-w-0 pt-0.5">
                  <div className="text-[13px] font-semibold text-ink">{head}</div>
                  <div className="break-words font-mono text-[11.5px] leading-relaxed text-ink-2">{rest.join(" · ")}</div>
                </div>
              </motion.li>
            );
          })}
        </ol>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2 border-t border-line pt-4 text-center">
        <Metric label="Search" value={explain ? `${explain.latency_ms} ms` : "–"} />
        <Metric label="Graft RTT" value={transport ? `${transport.roundtrip_ms} ms` : "–"} />
        <Metric label="Matching" value={total !== undefined ? total.toLocaleString() : "–"} />
      </div>
      {transport && (
        <div className="mt-3 truncate text-center font-mono text-[11px] text-ink-3">
          TS → {transport.method}() → Python, via Graftcode
        </div>
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <motion.div key={value} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="font-mono text-[15px] font-semibold text-ink">
        {value}
      </motion.div>
      <div className="text-[11px] uppercase tracking-[0.08em] text-ink-3">{label}</div>
    </div>
  );
}
