import { unwrapToolResult, withMcp } from "@/lib/mcp";
import { fail, ok, str } from "@/lib/http";

/** Direct MCP tools/call: the exact request an agent would send to the Gateway. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const name = str(b.name);
  const args = (b.arguments ?? {}) as Record<string, unknown>;
  try {
    const t0 = performance.now();
    const res = await withMcp((c) => c.callTool({ name, arguments: args }));
    const { json, text } = unwrapToolResult(res);
    return ok({ name, arguments: args, result: json ?? text, took_ms: Math.round(performance.now() - t0) });
  } catch (e) {
    return fail(e);
  }
}
