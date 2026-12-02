import "server-only";

export function ok(data: unknown) {
  return Response.json(data, { headers: { "cache-control": "no-store" } });
}

export function fail(err: unknown, status = 502) {
  const message = err instanceof Error ? err.message : String(err);
  const hint = /ECONNREFUSED|connect|socket|WebSocket|timed out/i.test(message)
    ? "Graftcode Gateway is not reachable. Start it with ./scripts/gateway.sh"
    : undefined;
  return Response.json({ error: message, hint }, { status, headers: { "cache-control": "no-store" } });
}

export const num = (v: unknown, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
export const str = (v: unknown, d = "") => (typeof v === "string" ? v : d);
export const strs = (v: unknown): string[] =>
  Array.isArray(v) ? v.map(String).map((s) => s.trim()).filter(Boolean) : [];
