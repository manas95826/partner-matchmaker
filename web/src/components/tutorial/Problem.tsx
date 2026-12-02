"use client";

import { motion } from "motion/react";
import { Check, X } from "lucide-react";
import { cx } from "../ui";
import { CONSTRAINT_META, constraintLabel, type ConstraintKey, type Scenario } from "./data";
import { Reveal, SectionHead } from "./kit";

export function Problem({ s }: { s: Scenario }) {
  const full = s.combos[s.keys.join(",")];
  const loose = s.combos[""];
  return (
    <section id="problem" className="scroll-mt-28">
      <SectionHead
        eyebrow="The problem"
        title={
          <>
            Why an Agent Can’t
            <br className="hidden sm:block" /> Filter Its Own Results
          </>
        }
        lead="A vector index finds people who sound right. Staffing also has rules that are simply true or false, and an agent that checks them after the search sees only what the search returned."
        link={{ href: "https://qdrant.tech/documentation/search/filtering/", label: "Filtering in Qdrant (docs)" }}
      />

      <div className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line">
        <Card
          title="The Top 10 Mostly Breaks the Rules"
          text={
            full.depth_for_10
              ? `For “${s.name}”, ${10 - full.a.valid} of the 10 closest profiles break at least one rule. The agent would have to read ${full.depth_for_10} results to collect 10 people it can propose.`
              : `For “${s.name}”, ${10 - full.a.valid} of the 10 closest profiles break at least one rule, and only ${full.matching} people on the bench qualify at all. Reading further down the list rarely finds them.`
          }
          visual={<Strikes s={s} />}
        />
        <Card
          title="Every Rule Cuts the Pool by a Different Amount"
          text={`Starting from ${s.funnel[0].count} people, the rules leave ${full.matching}. Some barely matter, others remove most of the bench, so the size of the candidate pool changes with every request.`}
          visual={<Funnel s={s} />}
        />
        <Card
          title="Skills Are Exact Words, Not Just Meanings"
          text={`“${s.skills.join("”, “")}” are tool names. Ranked by meaning alone, the top 10 hold ${loose.b.coverage}% of the requested skills. Adding BM25 keyword scoring and skill-coverage rescoring raises that to ${loose.c.coverage}%.`}
          visual={<Coverage s={s} />}
        />
      </div>

      <Reveal>
        <div className="mt-8 rounded-xl border border-violet/40 bg-violet/10 p-5 text-[17px] leading-relaxed">
          <span className="font-semibold">One query, every rule.</span>{" "}
          <span className="text-ink-2">A tool an agent can rely on has to rank and filter in the same place, so every result it returns is one the agent can use.</span>
        </div>
      </Reveal>
    </section>
  );
}

function Card({ title, text, visual }: { title: string; text: string; visual: React.ReactNode }) {
  return (
    <Reveal className="grid grid-cols-1 items-center gap-6 bg-surface-1 p-6 md:grid-cols-[1fr_380px] md:p-8">
      <div>
        <h3 className="text-[24px] font-semibold leading-tight tracking-[-0.5px]">{title}</h3>
        <p className="mt-2 text-[15.5px] leading-relaxed text-ink-2">{text}</p>
      </div>
      <div className="min-w-0">{visual}</div>
    </Reveal>
  );
}

function Strikes({ s }: { s: Scenario }) {
  const r = s.combos[s.keys.join(",")].a;
  return (
    <div className="grid grid-cols-5 gap-2" role="img" aria-label={`${r.valid} of 10 results are usable`}>
      {r.slots.map((sl, i) => {
        const bad = sl.violations.length > 0;
        return (
          <motion.div
            key={`${s.id}${sl.id}`}
            initial={{ opacity: 0, scale: 0.8 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.05 }}
            className={cx("relative flex h-16 flex-col items-center justify-center gap-1 rounded-lg border", bad ? "border-red/40 bg-red/10" : "border-teal/50 bg-teal/15")}
            title={`${sl.name}${bad ? " · breaks " + sl.violations.join(", ") : ""}`}
          >
            <span className={cx("grid h-5 w-5 place-items-center rounded-full text-white", bad ? "bg-red" : "bg-teal")}>
              {bad ? <X size={12} strokeWidth={3} /> : <Check size={12} strokeWidth={3} />}
            </span>
            <span className="flex gap-0.5 text-red-light">
              {sl.violations.slice(0, 3).map((v) => {
                const Icon = CONSTRAINT_META[v].icon;
                return <Icon key={v} size={11} />;
              })}
            </span>
          </motion.div>
        );
      })}
    </div>
  );
}

function Funnel({ s }: { s: Scenario }) {
  const max = s.funnel[0].count;
  return (
    <div className="space-y-1.5">
      {s.funnel.map((f, i) => {
        const label = f.label ?? (f.key && f.key !== "skills" ? constraintLabel(s, f.key as ConstraintKey) : "");
        const Icon = f.key ? CONSTRAINT_META[f.key].icon : null;
        return (
          <div key={`${s.id}${i}`} className="grid grid-cols-[1fr_44px] items-center gap-2">
            <div className="relative h-7 overflow-hidden rounded-md bg-surface-2">
              <motion.div
                className="absolute inset-y-0 left-0 rounded-md"
                style={{ background: i === s.funnel.length - 1 ? "#C2C5FF" : "#6047FF", opacity: 0.35 + (0.65 * i) / s.funnel.length }}
                initial={{ width: 0 }}
                whileInView={{ width: `${Math.max(1.5, (f.count / max) * 100)}%` }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.12, duration: 0.6, ease: "easeOut" }}
              />
              <span className="relative flex h-full items-center gap-1.5 px-2 text-[12px] text-ink">
                {Icon && <Icon size={12} />} {i > 1 ? "+ " : ""}
                {label}
              </span>
            </div>
            <span className="text-right font-mono text-[13px] text-ink">{f.count}</span>
          </div>
        );
      })}
    </div>
  );
}

function Coverage({ s }: { s: Scenario }) {
  const loose = s.combos[""];
  const n = s.skills.length;
  const col = (title: string, slots: typeof loose.b.slots, color: string, pct: number) => (
    <div>
      <div className="mb-2 flex items-baseline justify-between text-[12px]">
        <span className="font-semibold text-ink-2">{title}</span>
        <span className="font-mono text-ink">{pct}%</span>
      </div>
      <div className="space-y-1">
        {slots.map((sl, i) => (
          <div key={`${s.id}${sl.id}`} className="flex gap-1" title={`${sl.name}: ${sl.skills.join(", ") || "none"}`}>
            {Array.from({ length: n }).map((_, j) => (
              <motion.span
                key={j}
                className="h-2.5 flex-1 rounded-sm"
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.03 + j * 0.02 }}
                style={{ background: j < sl.skills.length ? color : "#2a3042" }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
  return (
    <div className="grid grid-cols-2 gap-5" role="img" aria-label={`Skill coverage ${loose.b.coverage}% with meaning only, ${loose.c.coverage}% with keywords and rescoring`}>
      {col("Meaning only", loose.b.slots, "#FF9800", loose.b.coverage)}
      {col("Meaning + keywords", loose.c.slots, "#DC244C", loose.c.coverage)}
      <div className="col-span-2 font-mono text-[11px] text-ink-3">each row is one result · each bar is one requested skill</div>
    </div>
  );
}
