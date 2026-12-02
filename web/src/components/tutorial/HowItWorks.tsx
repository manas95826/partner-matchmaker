"use client";

import { motion } from "motion/react";
import { Filter } from "lucide-react";
import { constraintLabel, type Scenario } from "./data";
import { DoesMeans, Eyebrow, Reveal } from "./kit";

export function HowItWorks({ s }: { s: Scenario }) {
  return (
    <section id="how" className="scroll-mt-28 space-y-20">
      <Block
        eyebrow="How Qdrant handles it"
        title="Rules Inside Every Retriever"
        lead="Dense vectors find people whose profile means the same thing. BM25 on a full-text index finds the exact tool names. Both run with the same filter, so neither can hand back someone who breaks a rule."
        visual={<Pipeline s={s} />}
        does="Applies the payload filter inside each prefetch while it searches, using payload indexes on rate, clearance, dates, languages and location. Then it fuses both ranked lists with weighted Reciprocal Rank Fusion."
        means="The candidate pool is correct before ranking starts. A strict rule never leaves the agent with three usable names out of ten."
      />
      <Block
        eyebrow="How Qdrant handles it"
        title="Business Rules in the Score"
        lead={`A formula query rescores the fused list in the same request: skills covered, distance to ${s.city}, and rating each add a term you can see and tune.`}
        visual={<Formula s={s} />}
        does="Evaluates a formula over each candidate’s score and payload. A filter condition counts as 1 or 0, and a Gaussian decay turns geo distance into a smooth bonus."
        means="Ranking follows how your team actually picks people, and the weights live in code you can review, not in a prompt."
      />
      <Block
        eyebrow="How Graftcode handles it"
        title="One Method, Every Consumer"
        lead="The query lives in one typed Python method. Graftcode Gateway reads its signature and docstring and publishes it as an MCP tool and as native packages for other languages."
        visual={<Fanout />}
        does="Qdrant runs the whole retrieval pipeline server-side in one query_points call, so the method stays a few lines of Python."
        means="Agents, the web app, and Java or .NET services all call the same code. Change the query once and every consumer gets it."
      />
    </section>
  );
}

function Block(p: { eyebrow: string; title: string; lead: string; visual: React.ReactNode; does: string; means: string }) {
  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_1.15fr] lg:items-center">
      <Reveal>
        <Eyebrow>{p.eyebrow}</Eyebrow>
        <h2 className="mt-3 text-[32px] font-semibold leading-[1.1] tracking-[-0.5px] sm:text-[44px]">{p.title}</h2>
        <p className="mt-4 text-[17px] leading-relaxed text-ink-2">{p.lead}</p>
        <div className="mt-6">
          <DoesMeans does={p.does} means={p.means} />
        </div>
      </Reveal>
      <Reveal delay={0.1} className="min-w-0">
        {p.visual}
      </Reveal>
    </div>
  );
}

/* ---------- Visual 1: two filtered lanes -> RRF -> formula -> top 10 ---------- */

function Pipeline({ s }: { s: Scenario }) {
  const rules = s.keys.map((k) => constraintLabel(s, k));
  const lane = (y: number, label: string, sub: string, color: string, delay: number) => (
    <g>
      <path d={`M150 150 C 190 150, 190 ${y}, 230 ${y}`} stroke={color} strokeWidth="2" fill="none" className="flow-dash" opacity="0.8" />
      <rect x="230" y={y - 30} width="170" height="60" rx="10" fill="#141A2A" stroke={color} strokeOpacity="0.7" />
      <text x="245" y={y - 6} fill="#F0F3FA" fontSize="18" fontWeight="600">{label}</text>
      <text x="245" y={y + 14} fill="#8f96ab" fontSize="14" fontFamily="var(--font-mono)">{sub}</text>
      {/* filter gate */}
      <motion.g initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ delay }}>
        <rect x="412" y={y - 18} width="36" height="36" rx="8" fill="#6047FF" fillOpacity="0.2" stroke="#6047FF" />
        <foreignObject x="420" y={y - 10} width="20" height="20">
          <Filter size={20} color="#C2C5FF" />
        </foreignObject>
      </motion.g>
      <path d={`M448 ${y} C 480 ${y}, 480 150, 510 150`} stroke={color} strokeWidth="2" fill="none" className="flow-dash" opacity="0.8" />
    </g>
  );
  return (
    <div className="card dot-grid overflow-hidden p-4 sm:p-6">
      <svg viewBox="0 0 760 300" className="w-full" role="img" aria-label="Dense and BM25 retrieval, both filtered, fused with RRF, rescored by a formula, top 10 returned">
        <rect x="10" y="120" width="140" height="60" rx="10" fill="#141A2A" stroke="#4E5366" />
        <text x="24" y="145" fill="#8f96ab" fontSize="14" fontFamily="var(--font-mono)">NEED</text>
        <text x="24" y="165" fill="#F0F3FA" fontSize="17" fontWeight="600">{s.name}</text>
        {lane(70, "Dense vectors", "meaning", "#6047FF", 0.2)}
        {lane(230, "BM25 full-text", "exact words", "#03A9F4", 0.35)}
        <motion.g initial={{ opacity: 0, scale: 0.9 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ delay: 0.5 }}>
          <circle cx="540" cy="150" r="34" fill="#141A2A" stroke="#C2C5FF" />
          <text x="540" y="147" textAnchor="middle" fill="#F0F3FA" fontSize="17" fontWeight="600">RRF</text>
          <text x="540" y="163" textAnchor="middle" fill="#8f96ab" fontSize="13" fontFamily="var(--font-mono)">fusion</text>
        </motion.g>
        <path d="M574 150 L600 150" stroke="#C2C5FF" strokeWidth="2" className="flow-dash" />
        <motion.g initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ delay: 0.65 }}>
          <rect x="600" y="120" width="70" height="60" rx="10" fill="#141A2A" stroke="#FF9800" />
          <text x="635" y="147" textAnchor="middle" fill="#F0F3FA" fontSize="17" fontWeight="600">ƒ(x)</text>
          <text x="635" y="163" textAnchor="middle" fill="#8f96ab" fontSize="13" fontFamily="var(--font-mono)">rescore</text>
        </motion.g>
        <path d="M670 150 L690 150" stroke="#DC244C" strokeWidth="2" className="flow-dash" />
        <motion.g initial={{ opacity: 0, x: -6 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: 0.8 }}>
          {Array.from({ length: 10 }).map((_, i) => (
            <rect key={i} x="694" y={96 + i * 11} width="56" height="8" rx="3" fill="#DC244C" opacity={1 - i * 0.06} />
          ))}
          <text x="722" y="232" textAnchor="middle" fill="#F0F3FA" fontSize="16" fontWeight="600">top 10</text>
        </motion.g>
      </svg>
      <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <span className="inline-flex items-center gap-1.5 font-mono text-[11.5px] text-violet-light">
          <Filter size={13} /> same filter in both lanes:
        </span>
        <span className="rounded-full border border-violet/50 bg-violet/10 px-2.5 py-0.5 text-[12px]">any of {s.skills.join(", ")}</span>
        {rules.map((r) => (
          <span key={r} className="rounded-full border border-violet/50 bg-violet/10 px-2.5 py-0.5 text-[12px]">
            {r}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------- Visual 2: formula breakdown (real terms from the precomputed top 5) ---------- */

const TERMS = [
  { k: "rrf", label: "100 × RRF (meaning + words)", color: "#6047FF" },
  { k: "skills", label: "skill coverage", color: "#DC244C" },
  { k: "geo", label: "geo decay", color: "#009688" },
  { k: "rating", label: "rating", color: "#FF9800" },
] as const;

function Formula({ s }: { s: Scenario }) {
  const max = Math.max(...s.formula.map((f) => f.score));
  return (
    <div className="card p-5 sm:p-6">
      <div className="font-mono text-[12px] leading-relaxed text-ink-2">
        score = <span style={{ color: "#C2C5FF" }}>100·rrf</span> + <span style={{ color: "#ff8792" }}>Σ 0.9/{s.skills.length}·[has skill]</span> + <span style={{ color: "#4dd0c4" }}>0.6·gauss(km to {s.city}, 400)</span> + <span style={{ color: "#ffb84d" }}>0.15·rating/5</span>
      </div>
      <div className="mt-5 space-y-3">
        {s.formula.map((f, i) => (
          <div key={`${s.id}${f.name}`}>
            <div className="mb-1 flex items-baseline justify-between gap-2 text-[13px]">
              <span className="truncate">
                <span className="font-mono text-ink-3">{i + 1}.</span> <span className="font-semibold">{f.name}</span>{" "}
                <span className="text-ink-3">
                  {f.title} · {f.city}
                </span>
              </span>
              <span className="font-mono text-ink">{f.score.toFixed(2)}</span>
            </div>
            <div className="flex h-5 gap-[2px] overflow-hidden rounded" style={{ width: `${(f.score / max) * 100}%` }}>
              {TERMS.map((t, j) => (
                <motion.div
                  key={t.k}
                  title={`${t.label}: ${f.terms[t.k].toFixed(2)}`}
                  initial={{ flexGrow: 0 }}
                  whileInView={{ flexGrow: Math.max(f.terms[t.k], 0) }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.08 + j * 0.06, duration: 0.5 }}
                  style={{ background: t.color, flexBasis: 0 }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-x-4 gap-y-1.5 text-[12px] text-ink-2">
        {TERMS.map((t) => (
          <span key={t.k} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: t.color }} />
            {t.label}
          </span>
        ))}
      </div>
      <p className="mt-3 text-[12px] text-ink-3">Top 5 for “{s.name}” with every rule on. Term values are recomputed from each result’s payload.</p>
    </div>
  );
}

/* ---------- Visual 3: one Python method fans out to every consumer ---------- */

function Fanout() {
  const outs = [
    { y: 40, t: "MCP tool", s: "any MCP agent", c: "#DC244C" },
    { y: 110, t: "TypeScript", s: "npm graft", c: "#03A9F4" },
    { y: 180, t: "Java", s: "Maven graft", c: "#FF9800" },
    { y: 250, t: ".NET", s: "NuGet graft", c: "#9C27B0" },
  ];
  return (
    <div className="card dot-grid overflow-hidden p-4 sm:p-6">
      <svg viewBox="0 0 720 290" className="w-full" role="img" aria-label="Qdrant behind one Python method, published by Graftcode Gateway as an MCP tool and as TypeScript, Java and .NET packages">
        <rect x="10" y="115" width="120" height="60" rx="10" fill="#141A2A" stroke="#DC244C" strokeOpacity="0.8" />
        <image href="/qdrant-mark.svg" x="22" y="130" width="26" height="30" />
        <text x="56" y="150" fill="#F0F3FA" fontSize="18" fontWeight="600">Qdrant</text>
        <text x="56" y="166" fill="#8f96ab" fontSize="13" fontFamily="var(--font-mono)">1.20</text>
        <path d="M130 145 L190 145" stroke="#DC244C" strokeWidth="2" className="flow-dash" />
        <rect x="190" y="95" width="230" height="100" rx="12" fill="#141A2A" stroke="#C2C5FF" />
        <text x="206" y="120" fill="#8f96ab" fontSize="13" fontFamily="var(--font-mono)">PYTHON</text>
        <text x="206" y="146" fill="#F0F3FA" fontSize="17" fontFamily="var(--font-mono)">find_candidates(</text>
        <text x="216" y="164" fill="#C2C5FF" fontSize="14" fontFamily="var(--font-mono)">skills, city, rate,</text>
        <text x="216" y="180" fill="#C2C5FF" fontSize="14" fontFamily="var(--font-mono)">clearance, …) → str</text>
        <motion.g initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ delay: 0.2 }}>
          <rect x="440" y="125" width="70" height="40" rx="8" fill="#6047FF" fillOpacity="0.2" stroke="#6047FF" />
          <text x="475" y="149" textAnchor="middle" fill="#F0F3FA" fontSize="16" fontWeight="600">gg</text>
        </motion.g>
        <path d="M420 145 L440 145" stroke="#C2C5FF" strokeWidth="2" />
        {outs.map((o, i) => (
          <motion.g key={o.t} initial={{ opacity: 0, x: -8 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: 0.3 + i * 0.1 }}>
            <path d={`M510 145 C 540 145, 540 ${o.y + 20}, 570 ${o.y + 20}`} stroke={o.c} strokeWidth="2" fill="none" className="flow-dash" />
            <rect x="570" y={o.y} width="140" height="40" rx="8" fill="#141A2A" stroke={o.c} strokeOpacity="0.8" />
            <text x="582" y={o.y + 17} fill="#F0F3FA" fontSize="16" fontWeight="600">{o.t}</text>
            <text x="582" y={o.y + 32} fill="#8f96ab" fontSize="13">{o.s}</text>
          </motion.g>
        ))}
      </svg>
      <div className="mt-2 grid grid-cols-3 gap-2 border-t border-line pt-4 text-center text-[12px] text-ink-2">
        <div>
          <div className="font-mono text-[18px] text-ink">0</div>MCP server code
        </div>
        <div>
          <div className="font-mono text-[18px] text-ink">0</div>REST endpoints
        </div>
        <div>
          <div className="font-mono text-[18px] text-ink">1</div>implementation
        </div>
      </div>
    </div>
  );
}
