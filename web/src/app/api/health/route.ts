import { talent } from "@/lib/graft";
import { listTools, withMcp } from "@/lib/mcp";
import { ok } from "@/lib/http";

export async function GET() {
  const [graft, mcp] = await Promise.allSettled([
    talent.warmup(),
    withMcp(async (c) => (await listTools(c)).length),
  ]);
  return ok({
    graft: graft.status === "fulfilled" ? { ok: true, ...graft.value } : { ok: false, error: String(graft.reason) },
    mcp: mcp.status === "fulfilled" ? { ok: true, tools: mcp.value } : { ok: false, error: String(mcp.reason) },
    agent: { enabled: Boolean(process.env.ANTHROPIC_API_KEY), model: process.env.CLAUDE_MODEL ?? "claude-opus-5-5" },
  });
}
