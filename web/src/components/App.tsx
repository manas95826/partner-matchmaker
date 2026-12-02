"use client";

import { AnimatePresence, motion } from "motion/react";
import { BarChart3, Bot, Code2, Search, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { AgentConsole } from "./AgentConsole";
import { Hero } from "./Hero";
import { MarketIntel } from "./MarketIntel";
import { MatchPanel } from "./MatchPanel";
import { TeamBuilder } from "./TeamBuilder";
import { UnderTheHood } from "./UnderTheHood";
import { cx } from "./ui";

const TABS = [
  { id: "match", label: "Matchmaker", icon: Search, tool: "find_candidates" },
  { id: "team", label: "Team builder", icon: Users, tool: "assemble_team" },
  { id: "market", label: "Market intel", icon: BarChart3, tool: "market_snapshot" },
  { id: "agent", label: "Agent + MCP", icon: Bot, tool: "/mcp" },
  { id: "code", label: "Under the hood", icon: Code2, tool: "source" },
] as const;

type TabId = (typeof TABS)[number]["id"];

interface Health {
  graft?: { ok: boolean; consultants?: number };
  mcp?: { ok: boolean; tools?: number };
  agent?: { enabled: boolean; model: string };
}

export function App() {
  const [tab, setTab] = useState<TabId>("match");
  const [health, setHealth] = useState<Health | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setHealth({ graft: { ok: false }, mcp: { ok: false } }));
    const go = (e: Event) => setTab((e as CustomEvent).detail as TabId);
    window.addEventListener("goto-tab", go);
    return () => window.removeEventListener("goto-tab", go);
  }, []);

  const offline = health && !health.graft?.ok;

  return (
    <main>
      <Hero health={health} />

      <section id="workspace" className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6">
        <div className="sticky top-0 z-30 -mx-4 mb-6 border-b border-line bg-bg/85 px-4 backdrop-blur-md sm:-mx-6 sm:px-6">
          <div className="flex gap-1 overflow-x-auto">
            {TABS.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={cx("relative flex shrink-0 items-center gap-2 px-4 py-4 text-[14px] font-semibold transition-colors", tab === t.id ? "text-ink" : "text-ink-3 hover:text-ink-2")}
                >
                  <Icon size={16} />
                  {t.label}
                  <span className="hidden font-mono text-[11px] font-normal text-ink-3 md:inline">{t.tool}</span>
                  {tab === t.id && <motion.span layoutId="main-tab" className="absolute inset-x-3 bottom-0 h-[2px] rounded-full bg-red" />}
                </button>
              );
            })}
          </div>
        </div>

        {offline && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="mb-6 rounded-xl border border-orange/40 bg-orange/10 p-4 text-[14px]">
            <div className="font-semibold text-[#ffc266]">Graftcode Gateway is not reachable</div>
            <div className="mt-1 text-ink-2">
              Start Qdrant and the Gateway: <code className="font-mono text-ink">./scripts/dev.sh</code> (or <code className="font-mono text-ink">./scripts/gateway.sh</code>), then reload.
            </div>
          </motion.div>
        )}

        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
            {tab === "match" && <MatchPanel />}
            {tab === "team" && <TeamBuilder />}
            {tab === "market" && <MarketIntel />}
            {tab === "agent" && <AgentConsole agentEnabled={Boolean(health?.agent?.enabled)} model={health?.agent?.model ?? "claude-opus-5-5"} />}
            {tab === "code" && <UnderTheHood />}
          </motion.div>
        </AnimatePresence>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-6 py-6 text-[12.5px] text-ink-3">
          <span>Synthetic roster of 640 consultants. Every name and profile is generated.</span>
          <span className="font-mono">Qdrant 1.20 · Graftcode Gateway 1.5 · Next.js 16</span>
        </div>
      </footer>
    </main>
  );
}
