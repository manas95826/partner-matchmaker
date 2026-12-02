import Anthropic from "@anthropic-ai/sdk";
import { listTools, unwrapToolResult, withMcp, type McpTool } from "@/lib/mcp";

/**
 * "Ask Claude" - an agent loop whose tools come straight from Graftcode Gateway's MCP endpoint.
 *
 * Flow: Claude (Messages API) -> tool_use -> MCP tools/call -> Gateway -> Python TalentMatching
 * -> Qdrant. There is no tool code in this file: tool names, descriptions and schemas are
 * discovered at request time from the Gateway, which derived them from Python type hints and
 * docstrings.
 *
 * Streams Server-Sent Events to the browser so the UI can animate each step.
 */

const MODEL = process.env.CLAUDE_MODEL ?? "claude-opus-5-5";

const SYSTEM = `You are a staffing partner at a consulting firm. You help account managers find, compare and staff consultants from the partner bench.

Use the tools to answer; never invent consultants, rates or availability. Tool results are JSON. Each candidate includes "why" reasons and an "explain" block that describes the Qdrant query that ran.

Calling conventions for these tools:
- Every parameter is required. Use "" for "no constraint" on text fields, 0 for numbers, false for booleans.
- List-valued parameters (skills, languages, roles) are comma-separated strings, e.g. "kubernetes, terraform".
- Dates are ISO (YYYY-MM-DD). Today is 2026-12-01.

When you answer: lead with the recommendation, name people with their id, day rate, location and availability, and say briefly why they fit. Keep it scannable: short paragraphs or a compact list. Mention trade-offs (rate vs. seniority, clearance, availability). If nothing matches, relax one constraint, say which one, and try again.`;

/**
 * Gateway 1.5.2 describes `str` parameters as ["string","integer","number"]. Collapse those
 * unions to "string" so the schema reads naturally for the model. Everything else is passed
 * through untouched.
 */
function toClaudeTool(t: McpTool): Anthropic.Tool {
  const props: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(t.inputSchema.properties ?? {})) {
    const p = { ...(v as Record<string, unknown>) };
    if (Array.isArray(p.type) && p.type.includes("string")) p.type = "string";
    props[k] = p;
  }
  return {
    name: t.name,
    description: t.description ?? t.title ?? t.name,
    input_schema: { type: "object", properties: props, required: t.inputSchema.required ?? [] },
  };
}

type Event =
  | { type: "status"; message: string }
  | { type: "tools"; tools: { name: string; description: string }[] }
  | { type: "text"; delta: string }
  | { type: "tool_call"; id: string; name: string; input: unknown }
  | { type: "tool_result"; id: string; name: string; result: unknown; took_ms: number; is_error?: boolean }
  | { type: "done"; turns: number; usage: { input: number; output: number } }
  | { type: "error"; message: string };

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json(
      { error: "ANTHROPIC_API_KEY is not set. Add it to web/.env.local to enable the agent." },
      { status: 400 },
    );
  }
  const body = await req.json().catch(() => ({}));
  const history: Anthropic.MessageParam[] = Array.isArray(body.messages) ? body.messages : [];
  if (!history.length) return Response.json({ error: "messages required" }, { status: 400 });

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (e: Event) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(e)}\n\n`));
      const client = new Anthropic();
      try {
        await withMcp(async (mcp) => {
          send({ type: "status", message: "Discovering tools from Graftcode Gateway (MCP)…" });
          const mcpTools = (await listTools(mcp)).filter((t) => t.name !== "warmup");
          const tools = mcpTools.map(toClaudeTool);
          send({ type: "tools", tools: tools.map((t) => ({ name: t.name, description: t.description ?? "" })) });

          const messages: Anthropic.Beta.BetaMessageParam[] = [...history] as Anthropic.Beta.BetaMessageParam[];
          const usage = { input: 0, output: 0 };
          let turns = 0;

          while (turns < 8) {
            turns++;
            const s = client.beta.messages.stream(
              {
                model: MODEL,
                max_tokens: 16000,
                system: SYSTEM,
                tools,
                messages,
                output_config: { effort: "medium" },
                betas: ["server-side-fallback-2026-07-01"],
                fallbacks: "default",
              },
              { signal: req.signal },
            );
            s.on("text", (delta) => send({ type: "text", delta }));
            const msg = await s.finalMessage();
            usage.input += msg.usage.input_tokens;
            usage.output += msg.usage.output_tokens;

            if (msg.stop_reason === "refusal") {
              send({ type: "error", message: "The model declined this request." });
              break;
            }
            const toolUses = msg.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
            if (msg.stop_reason !== "tool_use" || toolUses.length === 0) break;

            messages.push({ role: "assistant", content: msg.content as Anthropic.Beta.BetaContentBlockParam[] });

            // Run this turn's tool calls in parallel, return all results in one user message.
            const results = await Promise.all(
              toolUses.map(async (tu): Promise<Anthropic.Beta.BetaToolResultBlockParam> => {
                send({ type: "tool_call", id: tu.id, name: tu.name, input: tu.input });
                const t0 = performance.now();
                try {
                  const res = await mcp.callTool({ name: tu.name, arguments: tu.input as Record<string, unknown> });
                  const { json, text } = unwrapToolResult(res);
                  const took_ms = Math.round(performance.now() - t0);
                  send({ type: "tool_result", id: tu.id, name: tu.name, result: json ?? text, took_ms });
                  return { type: "tool_result", tool_use_id: tu.id, content: text || "(empty)" };
                } catch (err) {
                  const message = err instanceof Error ? err.message : String(err);
                  send({ type: "tool_result", id: tu.id, name: tu.name, result: { error: message }, took_ms: 0, is_error: true });
                  return { type: "tool_result", tool_use_id: tu.id, content: message, is_error: true };
                }
              }),
            );
            messages.push({ role: "user", content: results });
          }
          send({ type: "done", turns, usage });
        });
      } catch (err) {
        const message =
          err instanceof Anthropic.APIError
            ? `Claude API error ${err.status}: ${err.message}`
            : err instanceof Error
              ? err.message
              : String(err);
        send({ type: "error", message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-store, no-transform",
      connection: "keep-alive",
    },
  });
}
