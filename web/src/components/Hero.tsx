"use client";

import { motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";

interface Health {
  graft?: { ok: boolean; consultants?: number; _transport?: { roundtrip_ms: number } };
  mcp?: { ok: boolean; tools?: number };
  agent?: { enabled: boolean; model: string };
}

const callers = [
  { y: 56, label: "Claude / any agent", sub: "MCP · streamable HTTP", color: "#DC244C" },
  { y: 128, label: "Next.js (this UI)", sub: "TypeScript graft · WebSocket", color: "#6047FF" },
  { y: 200, label: "Java service", sub: "Maven graft", color: "#03A9F4" },
  { y: 272, label: ".NET service", sub: "NuGet graft", color: "#009688" },
];

function Node({
  x,
  y,
  w,
  h,
  title,
  sub,
  accent,
  delay,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  sub: string;
  accent: string;
  delay: number;
}) {
  return (
    <motion.g initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, duration: 0.5 }}>
      <rect x={x} y={y} width={w} height={h} rx={10} fill="#111824" stroke="#2a3042" />
      <rect x={x} y={y + 10} width={3} height={h - 20} rx={1.5} fill={accent} />
      <text x={x + 16} y={y + h / 2 - 3} fill="#F0F3FA" fontSize={14} fontWeight={600}>
        {title}
      </text>
      <text x={x + 16} y={y + h / 2 + 14} fill="#8f96ab" fontSize={11.5} fontFamily="var(--font-geist-mono)">
        {sub}
      </text>
    </motion.g>
  );
}

function Flow({ d, color, delay, dur = 2.4 }: { d: string; color: string; delay: number; dur?: number }) {
  return (
    <g>
      <motion.path
        d={d}
        fill="none"
        stroke={color}
        strokeOpacity={0.35}
        strokeWidth={1.5}
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ delay, duration: 0.9, ease: "easeInOut" }}
      />
      <path d={d} fill="none" stroke={color} strokeWidth={1.5} className="flow-dash" strokeOpacity={0.55} />
      <circle r={3.5} fill={color}>
        <animateMotion dur={`${dur}s`} repeatCount="indefinite" path={d} begin={`${delay + 0.8}s`} />
      </circle>
    </g>
  );
}

export function Hero({ health }: { health: Health | null }) {
  const gx = 330;
  const gw = 190;
  return (
    <section className="hero-glow relative overflow-hidden border-b border-line">
      <div className="dot-grid absolute inset-0 opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <div className="relative mx-auto max-w-[1240px] px-4 pb-10 pt-6 sm:px-6">
        <nav className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Image src="/qdrant-logo-white.svg" alt="Qdrant" width={104} height={28} priority />
            <span className="text-ink-3">×</span>
            <span className="font-mono text-[15px] font-semibold tracking-tight text-ink">graftcode</span>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2 text-[12px]">
            <StatusDot ok={health?.graft?.ok} label={health?.graft?.ok ? `graft · ${health.graft.consultants} consultants` : "graft"} />
            <StatusDot ok={health?.mcp?.ok} label={health?.mcp?.ok ? `MCP · ${health.mcp.tools} tools` : "MCP"} />
            <StatusDot ok={health?.agent?.enabled} label={health?.agent?.enabled ? "Claude agent" : "Claude agent off"} warn />
          </div>
        </nav>

        <div className="mt-10 grid items-center gap-10 lg:grid-cols-[1fr_1.15fr]">
          <div>
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-4 flex flex-wrap gap-2">
              <span className="rounded-full border border-line-strong bg-surface-2 px-3 py-1 font-mono text-[12px] text-ink-2">
                Qdrant 1.20 · BM25 on full-text index
              </span>
              <span className="rounded-full border border-line-strong bg-surface-2 px-3 py-1 font-mono text-[12px] text-ink-2">
                Graftcode Gateway 1.5
              </span>
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
              className="text-[40px] font-semibold leading-[1.05] tracking-[-1.5px] sm:text-[56px]"
            >
              Give your agents <span className="text-red">real business tools</span>, backed by Qdrant.
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12 }}
              className="mt-5 max-w-[540px] text-[17px] leading-relaxed text-ink-2"
            >
              A Python service with typed domain methods like{" "}
              <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[14px] text-ink">find_candidates(skills, city, max_day_rate, clearance)</code>{" "}
              runs hybrid search with payload filters in Qdrant. Graftcode Gateway turns every method into an MCP tool and a typed
              client for Java, .NET and TypeScript. Nobody wrote an MCP server or a REST layer.
            </motion.p>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 }} className="mt-6 flex flex-wrap gap-3">
              <a href="#workspace" className="rounded-lg bg-red px-5 py-3 text-sm font-semibold text-white hover:bg-red-hover">
                Try the matchmaker
              </a>
              <a href="#workspace" onClick={() => window.dispatchEvent(new CustomEvent("goto-tab", { detail: "agent" }))} className="rounded-lg border border-line-strong px-5 py-3 text-sm font-semibold text-ink hover:bg-surface-2">
                Ask Claude via MCP
              </a>
              <Link href="/tutorial" className="rounded-lg px-4 py-3 text-sm font-semibold text-ink-2 underline decoration-line-strong underline-offset-4 hover:text-ink">
                Visual tutorial: why Qdrant for this
              </Link>
            </motion.div>
          </div>

          <div className="card relative overflow-hidden p-2 sm:p-4">
            <svg viewBox="0 0 800 330" className="h-auto w-full" role="img" aria-label="Architecture: callers connect through Graftcode Gateway to the Python service and Qdrant">
              {callers.map((c, i) => (
                <Flow key={c.label} d={`M 212 ${c.y + 22} C 270 ${c.y + 22}, 270 165, ${gx} 165`} color={c.color} delay={0.3 + i * 0.12} dur={2 + i * 0.35} />
              ))}
              <Flow d={`M ${gx + gw} 165 L 580 165`} color="#F0F3FA" delay={0.9} dur={1.4} />
              <Flow d={`M 690 196 L 690 236`} color="#DC244C" delay={1.1} dur={1.1} />

              {callers.map((c, i) => (
                <Node key={c.label} x={8} y={c.y} w={204} h={46} title={c.label} sub={c.sub} accent={c.color} delay={0.1 + i * 0.08} />
              ))}

              <motion.g initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.5 }} style={{ transformOrigin: `${gx + gw / 2}px 165px` }}>
                <rect x={gx} y={92} width={gw} height={146} rx={14} fill="#141A2A" stroke="#6047FF" strokeOpacity={0.6} />
                <text x={gx + gw / 2} y={124} textAnchor="middle" fill="#F0F3FA" fontSize={15} fontWeight={600}>
                  Graftcode Gateway
                </text>
                {["auto MCP tools", "auto grafts (6 langs)", "Vision · versioning"].map((t, i) => (
                  <g key={t}>
                    <rect x={gx + 18} y={140 + i * 28} width={gw - 36} height={22} rx={11} fill="#0b0f19" stroke="#2a3042" />
                    <text x={gx + gw / 2} y={155 + i * 28} textAnchor="middle" fill="#c2c5ff" fontSize={11} fontFamily="var(--font-geist-mono)">
                      {t}
                    </text>
                  </g>
                ))}
              </motion.g>

              <Node x={580} y={136} w={212} h={58} title="TalentMatching (Python)" sub="7 typed static methods" accent="#F0F3FA" delay={0.8} />
              <motion.g initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 }}>
                <rect x={580} y={238} width={212} height={70} rx={10} fill="#111824" stroke="#DC244C" strokeOpacity={0.55} />
                <image href="/qdrant-mark.svg" x={594} y={252} width={26} height={30} />
                <text x={630} y={264} fill="#F0F3FA" fontSize={13} fontWeight={600}>
                  Qdrant 1.20
                </text>
                <text x={630} y={281} fill="#8f96ab" fontSize={10.5} fontFamily="var(--font-geist-mono)">
                  dense + BM25 · RRF
                </text>
                <text x={630} y={296} fill="#8f96ab" fontSize={10.5} fontFamily="var(--font-geist-mono)">
                  formula · MMR · facets
                </text>
              </motion.g>
            </svg>
          </div>
        </div>
      </div>
    </section>
  );
}

function StatusDot({ ok, label, warn }: { ok?: boolean; label: string; warn?: boolean }) {
  const color = ok === undefined ? "#656B7F" : ok ? "#009688" : warn ? "#FF9800" : "#DC244C";
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-1/80 px-3 py-1 font-mono text-ink-2 backdrop-blur">
      <span className="relative flex h-2 w-2">
        {ok && <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60" style={{ background: color }} />}
        <span className="relative inline-flex h-2 w-2 rounded-full" style={{ background: color }} />
      </span>
      {label}
    </span>
  );
}
