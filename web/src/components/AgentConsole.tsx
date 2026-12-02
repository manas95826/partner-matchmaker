"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowUp, Bot, Check, ChevronDown, KeyRound, Loader2, Play, Plug, Wrench } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, cx, Pill } from "./ui";

/* ---------------------------------------------------------------- helpers */

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Tiny, safe markdown: escapes HTML first, then bold / code / headings / lists / paragraphs. */
function md(src: string) {
  const lines = escapeHtml(src).split("\n");
  const out: string[] = [];
  let list: "ul" | "ol" | null = null;
  const inline = (t: string) =>
    t.replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/(^|\s)\*([^*]+)\*/g, "$1<em>$2</em>");
  const close = () => {
    if (list) out.push(`</${list}>`);
    list = null;
  };
  for (const raw of lines) {
    const l = raw.trimEnd();
    const ul = /^\s*[-*•]\s+(.*)/.exec(l);
    const ol = /^\s*\d+[.)]\s+(.*)/.exec(l);
    const h = /^#{1,4}\s+(.*)/.exec(l);
    if (ul || ol) {
      const kind = ul ? "ul" : "ol";
      if (list !== kind) {
        close();
        out.push(`<${kind}>`);
        list = kind;
      }
      out.push(`<li>${inline((ul ?? ol)![1])}</li>`);
    } else if (h) {
      close();
      out.push(`<h4>${inline(h[1])}</h4>`);
    } else if (!l.trim()) {
      close();
    } else {
      close();
      out.push(`<p>${inline(l)}</p>`);
    }
  }
  close();
  return out.join("");
}

function summarize(result: unknown): string {
  const r = result as Record<string, unknown> | null;
  if (!r || typeof r !== "object") return String(result).slice(0, 120);
  if ("error" in r) return `error: ${String(r.error)}`;
  if (Array.isArray(r.results)) {
    const names = (r.results as { name: string }[]).slice(0, 3).map((x) => x.name);
    return `${(r.results as unknown[]).length} results${"total_matching" in r ? ` of ${r.total_matching} matching` : ""}: ${names.join(", ")}${(r.results as unknown[]).length > 3 ? "…" : ""}`;
  }
  if (Array.isArray(r.team)) return `${(r.team as unknown[]).length} seats filled · €${r.daily_burn_eur}/day`;
  if ("matching" in r) return `${r.matching} matching · median €${(r.day_rate_eur as { median?: number })?.median}`;
  if ("name" in r) return `${r.name} · ${r.title}`;
  return JSON.stringify(r).slice(0, 120);
}

/* ---------------------------------------------------------------- types */

interface ToolStep {
  id: string;
  name: string;
  input: unknown;
  result?: unknown;
  took_ms?: number;
  is_error?: boolean;
}

type Part = { kind: "text"; text: string } | { kind: "tool"; step: ToolStep };

interface Turn {
  role: "user" | "assistant";
  parts: Part[];
  status?: string;
  meta?: { turns: number; usage: { input: number; output: number } };
  error?: string;
}

const EXAMPLES = [
  "I need a senior ML engineer with RAG experience in or near Copenhagen, under €1,300/day, who can start in January. Who are the top 3 and why?",
  "Staff a team for a sovereign-cloud RAG platform for a defence agency in Berlin: ML engineer, platform engineer and security architect, all with at least SECRET clearance. What's the daily burn?",
  "What does the market for kafka + dbt engineers look like, and who is the best-value person available right now?",
  "Consultant 333 just got booked elsewhere. Find me two backups who cost less.",
];

/* ---------------------------------------------------------------- component */

export function AgentConsole({ agentEnabled, model }: { agentEnabled: boolean; model: string }) {
  const [chosen, setView] = useState<"chat" | "tools" | null>(null);
  const view = chosen ?? (agentEnabled ? "chat" : "tools");

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <TabBtn active={view === "chat"} onClick={() => setView("chat")} icon={<Bot size={15} />}>
          Ask Claude
        </TabBtn>
        <TabBtn active={view === "tools"} onClick={() => setView("tools")} icon={<Wrench size={15} />}>
          MCP tool console
        </TabBtn>
        <span className="ml-auto font-mono text-[12px] text-ink-3">tools discovered live from the Gateway at /mcp</span>
      </div>
      <AnimatePresence mode="wait">
        {view === "chat" ? (
          <motion.div key="chat" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
            {agentEnabled ? <Chat model={model} /> : <NoKey onTools={() => setView("tools")} />}
          </motion.div>
        ) : (
          <motion.div key="tools" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
            <ToolConsole />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function TabBtn({ active, onClick, icon, children }: { active: boolean; onClick: () => void; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={cx(
        "inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-semibold transition-colors",
        active ? "border-red/60 bg-red/10 text-ink" : "border-line text-ink-2 hover:border-line-strong hover:text-ink",
      )}
    >
      {icon}
      {children}
    </button>
  );
}

function NoKey({ onTools }: { onTools: () => void }) {
  return (
    <div className="card dot-grid flex flex-col items-center p-10 text-center">
      <KeyRound size={32} className="text-orange" />
      <div className="mt-3 text-[18px] font-semibold">Add an Anthropic API key to talk to Claude</div>
      <p className="mt-2 max-w-lg text-[14px] text-ink-2">
        Put <code className="font-mono text-ink">ANTHROPIC_API_KEY=…</code> in <code className="font-mono text-ink">web/.env.local</code> and restart the dev
        server. Claude will discover the Gateway&apos;s MCP tools and call them. You can also point Claude Desktop or Claude Code at{" "}
        <code className="font-mono text-ink">http://localhost:8090/mcp</code> directly.
      </p>
      <Button variant="outline" className="mt-5" onClick={onTools}>
        <Wrench size={15} /> Drive the MCP tools by hand instead
      </Button>
    </div>
  );
}

/* ---------------------------------------------------------------- chat */

function Chat({ model }: { model: string }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [tools, setTools] = useState<{ name: string }[]>([]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }), [turns]);

  async function send(text: string) {
    if (!text.trim() || busy) return;
    const history = [
      ...turns.map((t) => ({
        role: t.role,
        content: t.parts
          .filter((p): p is { kind: "text"; text: string } => p.kind === "text")
          .map((p) => p.text)
          .join("")
          .trim() || "(used tools)",
      })),
      { role: "user" as const, content: text },
    ];
    setTurns((t) => [...t, { role: "user", parts: [{ kind: "text", text }] }, { role: "assistant", parts: [], status: "Connecting…" }]);
    setInput("");
    setBusy(true);

    const patch = (fn: (t: Turn) => Turn) =>
      setTurns((all) => {
        const copy = [...all];
        copy[copy.length - 1] = fn({ ...copy[copy.length - 1], parts: [...copy[copy.length - 1].parts] });
        return copy;
      });

    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({ error: res.statusText }));
        patch((t) => ({ ...t, status: undefined, error: j.error }));
        return;
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const chunks = buf.split("\n\n");
        buf = chunks.pop() ?? "";
        for (const c of chunks) {
          const line = c.replace(/^data: /, "");
          if (!line) continue;
          const e = JSON.parse(line);
          if (e.type === "status") patch((t) => ({ ...t, status: e.message }));
          else if (e.type === "tools") {
            setTools(e.tools);
            patch((t) => ({ ...t, status: `Claude is thinking with ${e.tools.length} MCP tools…` }));
          } else if (e.type === "text")
            patch((t) => {
              const last = t.parts[t.parts.length - 1];
              if (last?.kind === "text") t.parts[t.parts.length - 1] = { kind: "text", text: last.text + e.delta };
              else t.parts.push({ kind: "text", text: e.delta });
              return { ...t, status: undefined };
            });
          else if (e.type === "tool_call")
            patch((t) => {
              t.parts.push({ kind: "tool", step: { id: e.id, name: e.name, input: e.input } });
              return { ...t, status: `Calling ${e.name} through Graftcode Gateway…` };
            });
          else if (e.type === "tool_result")
            patch((t) => {
              t.parts = t.parts.map((p) =>
                p.kind === "tool" && p.step.id === e.id ? { kind: "tool", step: { ...p.step, result: e.result, took_ms: e.took_ms, is_error: e.is_error } } : p,
              );
              return { ...t, status: "Reading results…" };
            });
          else if (e.type === "done") patch((t) => ({ ...t, status: undefined, meta: { turns: e.turns, usage: e.usage } }));
          else if (e.type === "error") patch((t) => ({ ...t, status: undefined, error: e.message }));
        }
      }
    } catch (err) {
      patch((t) => ({ ...t, status: undefined, error: String(err) }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card flex h-[680px] flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-5 py-3">
        <div className="flex items-center gap-2 text-sm">
          <Bot size={16} className="text-red" /> <span className="font-semibold">Staffing agent</span>
          <span className="font-mono text-[12px] text-ink-3">{model}</span>
        </div>
        <div className="hidden gap-1.5 md:flex">
          {tools.map((t) => (
            <Pill key={t.name} tone="muted" className="font-mono">
              {t.name}
            </Pill>
          ))}
        </div>
      </div>

      <div className="scroll-thin flex-1 space-y-5 overflow-y-auto p-5">
        {!turns.length && (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <Plug size={30} className="text-ink-3" />
            <div className="mt-3 text-[17px] font-semibold">Claude + Graftcode MCP + Qdrant</div>
            <p className="mt-1 max-w-md text-[14px] text-ink-2">Ask a staffing question. Each tool call is a typed Python method running a filtered hybrid query in Qdrant.</p>
            <div className="mt-6 grid w-full max-w-3xl gap-2 md:grid-cols-2">
              {EXAMPLES.map((ex) => (
                <button key={ex} onClick={() => send(ex)} className="rounded-xl border border-line bg-surface-2/50 p-3 text-left text-[13px] text-ink-2 hover:border-line-strong hover:text-ink">
                  {ex}
                </button>
              ))}
            </div>
          </div>
        )}
        {turns.map((t, i) =>
          t.role === "user" ? (
            <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex justify-end">
              <div className="max-w-[80%] rounded-2xl rounded-br-md bg-red/90 px-4 py-2.5 text-[14px] text-white">{(t.parts[0] as { text: string }).text}</div>
            </motion.div>
          ) : (
            <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
              {t.parts.map((p, j) =>
                p.kind === "text" ? (
                  <div key={j} className="prose-agent max-w-[92%] text-[14.5px] leading-relaxed text-ink" dangerouslySetInnerHTML={{ __html: md(p.text) }} />
                ) : (
                  <ToolCard key={p.step.id} step={p.step} />
                ),
              )}
              {t.status && (
                <div className="flex items-center gap-2 text-[13px] text-ink-2">
                  <Loader2 size={14} className="animate-spin text-red" /> {t.status}
                </div>
              )}
              {t.error && <div className="rounded-lg border border-red/40 bg-red/10 px-3 py-2 text-[13px] text-red-light">{t.error}</div>}
              {t.meta && (
                <div className="font-mono text-[11px] text-ink-3">
                  {t.meta.turns} model turns · {t.meta.usage.input.toLocaleString()} in / {t.meta.usage.output.toLocaleString()} out tokens
                </div>
              )}
            </motion.div>
          ),
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="flex items-end gap-2 border-t border-line p-3"
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(input);
            }
          }}
          rows={1}
          placeholder="Who can lead a Kafka migration in Warsaw next month?"
          className="max-h-32 min-h-[44px] flex-1 resize-none rounded-xl border border-line bg-surface-2 px-4 py-3 text-sm outline-none placeholder:text-ink-3 focus:border-line-strong"
        />
        <Button type="submit" disabled={busy || !input.trim()} className="h-[44px] w-[44px] !px-0" >
          {busy ? <Loader2 size={16} className="animate-spin" /> : <ArrowUp size={18} />}
        </Button>
      </form>
    </div>
  );
}

function ToolCard({ step }: { step: ToolStep }) {
  const [open, setOpen] = useState(false);
  const done = step.result !== undefined;
  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      className={cx("max-w-[92%] overflow-hidden rounded-xl border bg-surface-2/60", step.is_error ? "border-red/50" : "border-violet/40")}
    >
      <button onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left">
        <span className={cx("flex h-7 w-7 items-center justify-center rounded-full", done ? "bg-violet/20 text-violet-light" : "bg-surface-8 text-ink-2")}>
          {done ? <Check size={14} /> : <Loader2 size={14} className="animate-spin" />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[13px] font-semibold text-ink">{step.name}</span>
            <span className="text-[11px] text-ink-3">MCP → Gateway → Python → Qdrant</span>
          </div>
          <div className="truncate text-[12.5px] text-ink-2">{done ? summarize(step.result) : argsLine(step.input)}</div>
        </div>
        {step.took_ms !== undefined && <span className="font-mono text-[11px] text-ink-3">{step.took_ms} ms</span>}
        <ChevronDown size={15} className={cx("text-ink-3 transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="overflow-hidden">
            <div className="grid gap-2 border-t border-line p-3 md:grid-cols-2">
              <JsonBlock title="arguments" value={step.input} />
              <JsonBlock title="result" value={step.result} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function argsLine(input: unknown) {
  const o = (input ?? {}) as Record<string, unknown>;
  return Object.entries(o)
    .filter(([, v]) => v !== "" && v !== 0 && v !== false)
    .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
    .join("  ");
}

function JsonBlock({ title, value }: { title: string; value: unknown }) {
  return (
    <div className="min-w-0">
      <div className="mb-1 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-3">{title}</div>
      <pre className="scroll-thin max-h-72 overflow-auto rounded-lg bg-bg p-3 font-mono text-[11.5px] leading-relaxed text-ink-2">
        {JSON.stringify(value, null, 2)}
      </pre>
    </div>
  );
}

/* ---------------------------------------------------------------- tool console */

interface McpToolDef {
  name: string;
  title?: string;
  description?: string;
  inputSchema: { properties?: Record<string, { type?: string | string[] }>; required?: string[] };
}

const DEFAULTS: Record<string, Record<string, unknown>> = {
  find_candidates: { query: "RAG assistant for a bank", skills: "llm, rag", city: "Copenhagen", radius_km: 300, remote_ok: true, max_day_rate: 1300, min_clearance: "", available_by: "", languages: "Danish", limit: 5 },
  get_consultant: { consultant_id: 333 },
  find_similar: { consultant_id: 333, max_day_rate: 900, available_by: "", limit: 3 },
  shortlist_diverse: { query: "kubernetes platform engineering", skills: "kubernetes", max_day_rate: 1200, diversity: 0.6, limit: 5 },
  assemble_team: { project_brief: "Sovereign cloud RAG platform", roles: "ML engineer; platform engineer; security architect", city: "Berlin", max_day_rate: 1600, min_clearance: "baseline", available_by: "" },
  market_snapshot: { skills: "kafka, dbt", city: "" },
  warmup: {},
};

function typeOf(t?: string | string[]) {
  if (Array.isArray(t)) return t.includes("string") ? "string" : t[0];
  return t ?? "string";
}

function ToolConsole() {
  const [tools, setTools] = useState<McpToolDef[]>([]);
  const [meta, setMeta] = useState<{ url: string; took_ms: number } | null>(null);
  const [sel, setSel] = useState("find_candidates");
  const [args, setArgs] = useState<Record<string, unknown>>(DEFAULTS.find_candidates);
  const [result, setResult] = useState<{ result: unknown; took_ms: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/mcp/tools")
      .then((r) => r.json())
      .then((j) => {
        if (j.error) setErr(j.hint ?? j.error);
        else {
          setTools(j.tools);
          setMeta({ url: j.url, took_ms: j.took_ms });
        }
      })
      .catch((e) => setErr(String(e)));
  }, []);

  const tool = useMemo(() => tools.find((t) => t.name === sel), [tools, sel]);

  function pick(name: string) {
    setSel(name);
    setArgs(DEFAULTS[name] ?? {});
    setResult(null);
  }

  async function call() {
    setBusy(true);
    setResult(null);
    try {
      const r = await fetch("/api/mcp/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: sel, arguments: args }),
      });
      const j = await r.json();
      if (j.error) setErr(j.error);
      else setResult(j);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[280px_1fr]">
      <div className="card h-fit p-3">
        <div className="px-2 pb-2 pt-1 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-2">tools/list</div>
        {err && <div className="px-2 text-[13px] text-red-light">{err}</div>}
        <div className="space-y-1">
          {tools.map((t, i) => (
            <motion.button
              key={t.name}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.05 }}
              onClick={() => pick(t.name)}
              className={cx("w-full rounded-lg px-3 py-2 text-left transition-colors", sel === t.name ? "bg-red/10 ring-1 ring-red/50" : "hover:bg-surface-2")}
            >
              <div className="font-mono text-[13px] font-semibold">{t.name}</div>
              <div className="line-clamp-2 text-[12px] text-ink-2">{t.description}</div>
            </motion.button>
          ))}
        </div>
        {meta && <div className="px-2 pt-3 font-mono text-[11px] text-ink-3">{meta.url} · {meta.took_ms} ms</div>}
      </div>

      <div className="min-w-0 space-y-4">
        {tool && (
          <div className="card p-5">
            <div className="font-mono text-[15px] font-semibold">{tool.name}</div>
            <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-ink-2">{tool.description}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {Object.entries(tool.inputSchema.properties ?? {}).map(([k, v]) => {
                const t = typeOf(v.type);
                return (
                  <label key={k} className="block">
                    <span className="mb-1 flex items-center justify-between font-mono text-[12px]">
                      <span className="text-ink">{k}</span>
                      <span className="text-ink-3">{t}</span>
                    </span>
                    {t === "boolean" ? (
                      <select
                        value={String(args[k] ?? false)}
                        onChange={(e) => setArgs({ ...args, [k]: e.target.value === "true" })}
                        className="h-10 w-full rounded-lg border border-line bg-surface-2 px-3 text-sm"
                      >
                        <option value="true">true</option>
                        <option value="false">false</option>
                      </select>
                    ) : (
                      <input
                        value={String(args[k] ?? "")}
                        onChange={(e) => setArgs({ ...args, [k]: t === "integer" ? parseInt(e.target.value || "0") : t === "number" ? parseFloat(e.target.value || "0") : e.target.value })}
                        className="h-10 w-full rounded-lg border border-line bg-surface-2 px-3 font-mono text-[13px] outline-none focus:border-line-strong"
                      />
                    )}
                  </label>
                );
              })}
            </div>
            <div className="mt-4 flex items-center gap-3">
              <Button onClick={call} disabled={busy}>
                {busy ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />} tools/call
              </Button>
              {result && <span className="font-mono text-[12px] text-ink-3">{result.took_ms} ms end-to-end over MCP</span>}
            </div>
          </div>
        )}
        <AnimatePresence>
          {result && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="grid gap-4 xl:grid-cols-2">
              <JsonBlock title="JSON-RPC request" value={{ jsonrpc: "2.0", method: "tools/call", params: { name: sel, arguments: args } }} />
              <JsonBlock title="result (unwrapped)" value={result.result} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
