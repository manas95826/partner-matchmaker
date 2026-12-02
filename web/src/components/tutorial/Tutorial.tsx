"use client";

import { motion } from "motion/react";
import { ArrowRight, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cx } from "../ui";
import { CONSTRAINT_META, constraintLabel, SCENARIOS } from "./data";
import { HowItWorks } from "./HowItWorks";
import { CodeCard, Eyebrow, Reveal } from "./kit";
import { LiveDemo } from "./LiveDemo";
import { Problem } from "./Problem";
import { Steps } from "./Steps";

const NAV = [
  ["demo", "Live demo"],
  ["problem", "The problem"],
  ["how", "How it works"],
  ["collection", "Create the collection"],
  ["query", "Compose the query"],
  ["expose", "Expose as tools"],
] as const;

const HERO_CALL = `find_candidates(
    query="RAG assistant over classified documents for a defence agency",
    skills="llm, rag, qdrant",
    city="Copenhagen", radius_km=400, remote_ok=True,
    max_day_rate=1500,
    min_clearance="secret",
    available_by="2027-02-01",
    languages="", limit=5,
)
# dense + BM25 (both filtered) -> RRF -> formula -> top 5`;

export function Tutorial() {
  const [sid, setSid] = useState(SCENARIOS[0].id);
  const s = SCENARIOS.find((x) => x.id === sid) ?? SCENARIOS[0];
  const hero = SCENARIOS[0];

  return (
    <main className="min-h-screen">
      {/* Top bar */}
      <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-6 px-4 sm:px-6">
          <Link href="/" className="flex shrink-0 items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/qdrant-logo-white.svg" alt="Qdrant" className="h-6 w-auto" />
            <span className="hidden font-mono text-[11px] text-ink-3 sm:inline">× Graftcode</span>
          </Link>
          <nav className="scroll-thin flex flex-1 gap-5 overflow-x-auto text-[13.5px] text-ink-2">
            {NAV.map(([id, label]) => (
              <a key={id} href={`#${id}`} className="shrink-0 underline decoration-line-strong underline-offset-4 hover:text-ink">
                {label}
              </a>
            ))}
          </nav>
          <Link href="/" className="hidden shrink-0 rounded-lg bg-red px-4 py-2 text-[13.5px] font-semibold text-white hover:bg-red-hover md:inline-block">
            Open the app
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="hero-glow relative overflow-hidden">
        <div className="mx-auto grid max-w-[1240px] grid-cols-1 gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:items-center lg:py-24">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <Eyebrow>Tutorial · Agent tools</Eyebrow>
            <h1 className="mt-4 text-[44px] font-semibold leading-[1.05] tracking-[-1.5px] sm:text-[64px]">Constraint-Aware Matching for AI Agents</h1>
            <p className="mt-6 max-w-xl text-[19px] leading-relaxed text-ink-2">
              Give an agent one typed tool that ranks people by meaning and exact skills, enforces every hard rule inside Qdrant, and runs from Python, Java, .NET or any MCP client.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#demo" className="inline-flex items-center gap-2 rounded-lg bg-red px-5 py-3 text-[15px] font-semibold text-white hover:bg-red-hover">
                Try the demo <ArrowRight size={16} />
              </a>
              <a href="https://qdrant.tech/documentation/search/hybrid-queries/" target="_blank" rel="noreferrer" className="rounded-lg border border-line-strong px-5 py-3 text-[15px] font-semibold text-ink hover:bg-surface-2">
                Read the Hybrid Queries docs
              </a>
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.12 }} className="card min-w-0 p-3 shadow-2xl shadow-black/40 sm:p-4">
            <div className="px-2 pb-3 pt-1 text-[16px] font-semibold">One tool call</div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="rounded-lg border border-line bg-surface-2 p-3">
                <Eyebrow className="text-[11px]">Meaning</Eyebrow>
                <div className="mt-1 text-[14.5px] font-semibold">“{hero.query}”</div>
              </div>
              <div className="rounded-lg border border-violet/60 bg-violet/15 p-3">
                <Eyebrow className="text-[11px]">Rules</Eyebrow>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {hero.keys.map((k) => {
                    const Icon = CONSTRAINT_META[k].icon;
                    return (
                      <motion.span
                        key={k}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.4 + hero.keys.indexOf(k) * 0.1 }}
                        className="inline-flex items-center gap-1 rounded-full bg-bg/50 px-2 py-0.5 text-[12px]"
                      >
                        <Icon size={12} className="text-violet-light" /> {constraintLabel(hero, k)}
                      </motion.span>
                    );
                  })}
                </div>
              </div>
            </div>
            <CodeCard className="mt-3" title="MCP tool · find_candidates" tabs={[{ label: "python", code: HERO_CALL }]} />
          </motion.div>
        </div>
      </section>

      <div className="mx-auto max-w-[1240px] space-y-28 px-4 py-20 sm:px-6">
        <LiveDemo scenarioId={sid} onScenario={setSid} />
        <Problem s={s} />
        <HowItWorks s={s} />

        <div>
          <Reveal>
            <Eyebrow>Build it</Eyebrow>
            <h2 className="mt-3 max-w-3xl text-[34px] font-semibold leading-[1.1] tracking-[-0.5px] sm:text-[48px]">From Collection to Agent Tool in Six Steps</h2>
            <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-ink-2">
              The code runs against a local Qdrant (<code className="font-mono text-ink">docker run -p 6333:6333 qdrant/qdrant</code>) with <code className="font-mono text-ink">pip install &quot;qdrant-client[fastembed]&quot;</code>. The full project is in this repository.
            </p>
          </Reveal>
          <div className="mt-6">
            <Steps />
          </div>
        </div>

        <KeepGoing />
      </div>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-4 py-10 sm:px-6">
          <div className="text-[18px] font-semibold">See the same tools in the full app.</div>
          <Link href="/" className="inline-flex items-center gap-2 rounded-lg bg-red px-5 py-3 text-[15px] font-semibold text-white hover:bg-red-hover">
            Open Partner Matchmaker <ArrowRight size={16} />
          </Link>
        </div>
      </footer>
    </main>
  );
}

function KeepGoing() {
  const links = [
    { t: "Hybrid Queries", d: "Prefetch, RRF and DBSF fusion, and multi-stage queries.", href: "https://qdrant.tech/documentation/search/hybrid-queries/" },
    { t: "Full-Text Search", d: "Full-text indexes with BM25 scoring, tokenizers, stemmers and stopwords.", href: "https://qdrant.tech/documentation/search/text-search/full-text-search/" },
    { t: "Search Relevance", d: "Formula queries, score boosting and decay functions.", href: "https://qdrant.tech/documentation/search/search-relevance/" },
    { t: "Filtering", d: "must, should, min_should, ranges, geo and datetime conditions.", href: "https://qdrant.tech/documentation/search/filtering/" },
    { t: "Graftcode: Expose MCP from Python", d: "Run Graftcode Gateway on a Python module and connect an agent.", href: "https://docs.graftcode.com/quick-start/expose-mcp/python" },
    { t: "Graftcode: Call From Java", d: "Use a generated graft from a Java service.", href: "https://docs.graftcode.com/quick-start/connect-microservices/java" },
  ];
  return (
    <section>
      <Reveal>
        <Eyebrow>Go further</Eyebrow>
        <h2 className="mt-3 text-[34px] font-semibold tracking-[-0.5px] sm:text-[44px]">Keep Going</h2>
      </Reveal>
      <div className="mt-8 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
        {links.map((l, i) => (
          <Reveal key={l.t} delay={i * 0.04} className="bg-surface-1">
            <a href={l.href} target="_blank" rel="noreferrer" className={cx("group block h-full p-6 transition-colors hover:bg-surface-2")}>
              <div className="flex items-center justify-between text-[17px] font-semibold">
                {l.t} <ChevronRight size={18} className="text-ink-3 transition-transform group-hover:translate-x-1 group-hover:text-red-light" />
              </div>
              <p className="mt-2 text-[14px] leading-relaxed text-ink-2">{l.d}</p>
            </a>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
