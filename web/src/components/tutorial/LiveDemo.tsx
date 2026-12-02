"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, X } from "lucide-react";
import { useMemo, useState } from "react";
import { cx } from "../ui";
import {
  APPROACHES,
  comboKey,
  CONSTRAINT_META,
  constraintLabel,
  DATA,
  SCENARIOS,
  type ApproachKey,
  type ApproachResult,
  type Combo,
  type ConstraintKey,
  type Scenario,
  type Slot,
} from "./data";
import { Eyebrow, SectionHead } from "./kit";

export function LiveDemo({ scenarioId, onScenario }: { scenarioId: string; onScenario: (id: string) => void }) {
  const s = SCENARIOS.find((x) => x.id === scenarioId) ?? SCENARIOS[0];
  // Constraint toggles reset to "all on" whenever the scenario changes (keyed by scenario id).
  const [state, setState] = useState<{ id: string; off: ConstraintKey[] }>({ id: s.id, off: [] });
  const off = useMemo(() => (state.id === s.id ? state.off : []), [state, s.id]);
  const active = useMemo(() => new Set(s.keys.filter((k) => !off.includes(k))), [s, off]);
  const combo = s.combos[comboKey(s, active)];
  const toggle = (k: ConstraintKey) => setState({ id: s.id, off: off.includes(k) ? off.filter((x) => x !== k) : [...off, k] });

  return (
    <section id="demo" className="scroll-mt-28">
      <SectionHead
        eyebrow="Live demo"
        title="Three Ways to Answer One Staffing Request"
        lead="Every consultant has hard facts (rate, clearance, location, dates) and a profile with meaning. Switch constraints off and on to see how many usable people each approach puts in its top 10."
      />

      <div className="card mt-10 overflow-hidden">
        {/* Scenario + constraints */}
        <div className="border-b border-line p-5 sm:p-6">
          <div className="flex flex-wrap gap-2">
            {SCENARIOS.map((x) => (
              <button
                key={x.id}
                onClick={() => onScenario(x.id)}
                className={cx(
                  "rounded-full border px-4 py-1.5 text-[13.5px] font-semibold transition-colors",
                  x.id === s.id ? "border-red bg-red/15 text-ink" : "border-line text-ink-2 hover:border-line-strong hover:text-ink",
                )}
              >
                {x.name}
              </button>
            ))}
          </div>
          <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <Eyebrow>Need</Eyebrow>
              <div className="mt-1 text-[17px] font-semibold">“{s.query}”</div>
              <div className="mt-1 font-mono text-[12px] text-ink-3">skills: any of {s.skills.join(" · ")}</div>
            </div>
          </div>
          <div className="mt-5">
            <Eyebrow>Hard constraints · tap to switch off</Eyebrow>
            <div className="mt-2 flex flex-wrap gap-2">
              {s.keys.map((k) => {
                const Icon = CONSTRAINT_META[k].icon;
                const on = active.has(k);
                return (
                  <motion.button
                    key={k}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => toggle(k)}
                    aria-pressed={on}
                    className={cx(
                      "inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-[13.5px] font-medium transition-colors",
                      on ? "border-violet/70 bg-violet/15 text-ink" : "border-dashed border-line-strong text-ink-3 line-through",
                    )}
                  >
                    <Icon size={15} className={on ? "text-violet-light" : ""} />
                    {constraintLabel(s, k)}
                  </motion.button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[300px_1fr]">
          <Bench total={DATA.roster} matching={combo.matching} />
          <div className="grid grid-cols-1 divide-y divide-line md:grid-cols-3 md:divide-x md:divide-y-0">
            {(["a", "b", "c"] as ApproachKey[]).map((k) => (
              <Column key={k} k={k} r={combo[k]} n={s.skills.length} />
            ))}
          </div>
        </div>

        {/* Scorecards */}
        <div className="grid grid-cols-1 divide-y divide-line border-t border-line md:grid-cols-3 md:divide-x md:divide-y-0">
          {(["a", "b", "c"] as ApproachKey[]).map((k) => (
            <Score key={k} k={k} combo={combo} s={s} />
          ))}
        </div>
      </div>
      <p className="mt-4 max-w-3xl text-[14px] text-ink-3">
        Real queries against the sample bench of {DATA.roster} synthetic consultants, run by <code className="font-mono text-ink-2">scripts/build_tutorial_data.py</code>. It shows how each approach behaves on this data, not benchmark numbers.
      </p>
    </section>
  );
}

function Bench({ total, matching }: { total: number; matching: number }) {
  const cols = 24;
  const dots = Array.from({ length: total });
  return (
    <div className="border-b border-line p-5 sm:p-6 xl:border-b-0 xl:border-r">
      <Eyebrow>The bench</Eyebrow>
      <div className="mt-2 flex items-baseline gap-2">
        <motion.span key={matching} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="text-[44px] font-semibold leading-none tracking-[-1px]">
          {matching}
        </motion.span>
        <span className="text-[14px] text-ink-2">of {total} pass every rule</span>
      </div>
      <svg viewBox={`0 0 ${cols * 10} ${Math.ceil(total / cols) * 10}`} className="mt-4 w-full max-w-[300px]" role="img" aria-label={`${matching} of ${total} consultants pass every constraint`}>
        {dots.map((_, i) => {
          const on = i < matching;
          return (
            <motion.circle
              key={i}
              cx={(i % cols) * 10 + 5}
              cy={Math.floor(i / cols) * 10 + 5}
              initial={false}
              animate={{ r: on ? 3.6 : 2, fill: on ? "#C2C5FF" : "#2a3042" }}
              transition={{ duration: 0.35, delay: on ? Math.min(i * 0.004, 0.5) : 0 }}
            />
          );
        })}
      </svg>
      <p className="mt-3 text-[12.5px] leading-relaxed text-ink-3">Each dot is one consultant. Lit dots meet every hard rule and are the only people a correct answer can contain.</p>
    </div>
  );
}

function Column({ k, r, n }: { k: ApproachKey; r: ApproachResult; n: number }) {
  const a = APPROACHES[k];
  return (
    <div className={cx("p-5 sm:p-6", k === "c" && "bg-red/[0.04]")}>
      <div className="flex items-center gap-2 text-[15px] font-semibold">
        <span className="h-3 w-3 rounded-sm" style={{ background: a.color }} />
        {a.name}
      </div>
      <p className="mt-1 min-h-[38px] text-[12.5px] leading-snug text-ink-3">{a.how}</p>
      <ol className="mt-3 space-y-1">
        <AnimatePresence mode="popLayout" initial={false}>
          {r.slots.map((sl, i) => (
            <Row key={`${sl.id}`} sl={sl} i={i} n={n} />
          ))}
        </AnimatePresence>
        {Array.from({ length: Math.max(0, 10 - r.slots.length) }).map((_, i) => (
          <li key={`empty${i}`} className="flex h-8 items-center rounded-md border border-dashed border-line px-2 text-[12px] text-ink-3">
            no one else qualifies
          </li>
        ))}
      </ol>
    </div>
  );
}

function Row({ sl, i, n }: { sl: Slot; i: number; n: number }) {
  const bad = sl.violations.length > 0;
  return (
    <motion.li
      layout
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 8 }}
      transition={{ duration: 0.25, delay: i * 0.02 }}
      title={`${sl.name} · ${sl.title} · ${sl.city} · €${sl.rate}${bad ? ` · breaks: ${sl.violations.join(", ")}` : ""}`}
      className={cx("flex h-8 items-center gap-2 rounded-md px-2 text-[12.5px]", bad ? "bg-red/[0.08]" : "bg-surface-2")}
    >
      <span className={cx("grid h-4 w-4 shrink-0 place-items-center rounded-full", bad ? "bg-red text-white" : "bg-teal text-white")}>
        {bad ? <X size={10} strokeWidth={3} /> : <Check size={10} strokeWidth={3} />}
      </span>
      <span className={cx("min-w-0 flex-1 truncate", bad ? "text-ink-3 line-through decoration-red/60" : "text-ink")}>{sl.name}</span>
      {bad ? (
        <span className="flex shrink-0 gap-1 text-red-light">
          {sl.violations.map((v) => {
            const Icon = CONSTRAINT_META[v].icon;
            return <Icon key={v} size={13} aria-label={`breaks ${v}`} />;
          })}
        </span>
      ) : (
        <span className="flex shrink-0 gap-[3px]" aria-label={`${sl.skills.length} of ${n} skills`}>
          {Array.from({ length: n }).map((_, j) => (
            <span key={j} className={cx("h-2.5 w-1.5 rounded-sm", j < sl.skills.length ? "bg-violet-light" : "bg-line")} />
          ))}
        </span>
      )}
    </motion.li>
  );
}

function Score({ k, combo, s }: { k: ApproachKey; combo: Combo; s: Scenario }) {
  const r = combo[k];
  const a = APPROACHES[k];
  const max = Math.min(10, combo.matching);
  const pct = Math.round((r.valid / Math.max(max, 1)) * 100);
  let note: string;
  if (k === "a") {
    const broken = r.slots.length - r.valid;
    note =
      broken === 0
        ? "With these rules, plain search happens to land inside them."
        : combo.depth_for_10
          ? `${broken} of 10 break a rule. To collect 10 valid people the agent must read ${combo.depth_for_10} results.`
          : `${broken} of 10 break a rule, and the ${combo.matching} people who qualify never make the top 10 together.`;
  } else if (k === "b") {
    note = `Only valid people. Ranked by meaning alone, they hold ${r.coverage}% of the requested skills.`;
  } else {
    const b = combo.b;
    note =
      combo.matching <= 10
        ? `Only ${combo.matching} people qualify, so both filtered approaches return all of them. The composed query orders them by skills, distance and rating.`
        : r.coverage > b.coverage
          ? `Only valid people. Keywords and business scoring raise skill coverage from ${b.coverage}% to ${r.coverage}%, median ${r.median_km} km from ${s.city}.`
          : `Only valid people, ranked with keywords, distance to ${s.city} (median ${r.median_km} km) and rating.`;
  }
  return (
    <div className={cx("relative p-5 sm:p-6", k === "c" && "bg-red/[0.05]")}>
      {k === "c" && <span className="absolute inset-x-0 top-0 h-[2px] bg-red" />}
      <div className="flex items-center gap-2 text-[14px] font-semibold">
        <span className="h-2.5 w-2.5 rounded-sm" style={{ background: a.color }} />
        {a.name}
      </div>
      <div className="mt-2 flex items-baseline gap-3">
        <motion.span key={`${k}${r.valid}${combo.matching}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="font-mono text-[34px] font-semibold leading-none">
          {r.valid}/{max}
        </motion.span>
        <span className="font-mono text-[12.5px] text-ink-2">usable · {pct}%</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
        <motion.div className="h-full rounded-full" style={{ background: a.color }} initial={false} animate={{ width: `${pct}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
      </div>
      <div className="mt-3 flex items-center gap-2 font-mono text-[12px] text-ink-2">
        skill coverage
        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
          <motion.span className="block h-full rounded-full bg-violet-light" initial={false} animate={{ width: `${r.coverage}%` }} />
        </span>
        {r.coverage}%
      </div>
      <p className="mt-3 text-[13.5px] leading-relaxed text-ink-2">{note}</p>
    </div>
  );
}
