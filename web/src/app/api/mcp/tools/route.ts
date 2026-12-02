import { listTools, MCP_URL, withMcp } from "@/lib/mcp";
import { fail, ok } from "@/lib/http";

export async function GET() {
  try {
    const t0 = performance.now();
    const tools = await withMcp(listTools);
    return ok({ url: MCP_URL, tools, took_ms: Math.round(performance.now() - t0) });
  } catch (e) {
    return fail(e);
  }
}
