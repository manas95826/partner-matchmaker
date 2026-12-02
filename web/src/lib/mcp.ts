import "server-only";

/**
 * MCP client for Graftcode Gateway's auto-generated MCP server.
 * Nobody wrote an MCP server for the talent service: the Gateway derives every tool, its
 * description and its JSON schema from the Python method signatures and docstrings.
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

export const MCP_URL = process.env.GATEWAY_MCP_URL ?? "http://localhost:8090/mcp";

export interface McpTool {
  name: string;
  title?: string;
  description?: string;
  inputSchema: { type: "object"; properties?: Record<string, unknown>; required?: string[] };
}

export async function withMcp<T>(fn: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ name: "talent-matchmaker-web", version: "1.0.0" });
  const transport = new StreamableHTTPClientTransport(new URL(MCP_URL));
  await client.connect(transport);
  try {
    return await fn(client);
  } finally {
    await client.close().catch(() => {});
  }
}

export async function listTools(client: Client): Promise<McpTool[]> {
  const res = await client.listTools();
  return res.tools as McpTool[];
}

/** Gateway returns `str` results as a JSON-encoded string; unwrap to the service's JSON document. */
export function unwrapToolResult(res: unknown): { text: string; json: unknown } {
  const r = res as { content?: Array<{ type: string; text?: string }>; structuredContent?: { value?: unknown } };
  let text = "";
  const sc = r.structuredContent?.value;
  if (typeof sc === "string") text = sc;
  else {
    const block = r.content?.find((c) => c.type === "text");
    text = block?.text ?? "";
    try {
      const once = JSON.parse(text);
      if (typeof once === "string") text = once;
    } catch {
      /* keep raw */
    }
  }
  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { text, json };
}
