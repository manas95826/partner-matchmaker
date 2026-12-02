import "server-only";

/**
 * TypeScript -> Python, no REST layer.
 *
 * `talent-graft` is the package Graftcode Gateway generated from the Python `TalentMatching`
 * class. Calling `TalentMatching.findCandidates(...)` here executes the Python method in the
 * Gateway over a WebSocket. The Next.js app never sees Qdrant, FastEmbed, or any HTTP routes
 * for the service.
 */
import { GraftConfig, TalentMatching } from "talent-graft";

let configured = false;
function ensureConfigured() {
  if (configured) return;
  GraftConfig.host = process.env.GRAFT_HOST ?? "ws://localhost:8090/ws";
  configured = true;
}

export type Timed<T> = T & { _transport: { via: "graft"; method: string; roundtrip_ms: number } };

async function call<T>(method: string, fn: () => Promise<string>): Promise<Timed<T>> {
  ensureConfigured();
  const t0 = performance.now();
  const raw = await fn();
  const roundtrip_ms = Math.round((performance.now() - t0) * 10) / 10;
  const data = JSON.parse(raw) as T;
  return { ...data, _transport: { via: "graft", method, roundtrip_ms } };
}

export interface SearchInput {
  query: string;
  skills: string[];
  city: string;
  radiusKm: number;
  remoteOk: boolean;
  maxDayRate: number;
  minClearance: string;
  availableBy: string;
  languages: string[];
  limit: number;
}

export const talent = {
  findCandidates: (i: SearchInput) =>
    call("TalentMatching.findCandidates", () =>
      TalentMatching.findCandidates(
        i.query,
        i.skills.join(", "),
        i.city,
        i.radiusKm,
        i.remoteOk,
        i.maxDayRate,
        i.minClearance,
        i.availableBy,
        i.languages.join(", "),
        i.limit,
      ),
    ),
  getConsultant: (id: number) =>
    call("TalentMatching.getConsultant", () => TalentMatching.getConsultant(id)),
  findSimilar: (id: number, maxDayRate: number, availableBy: string, limit: number) =>
    call("TalentMatching.findSimilar", () =>
      TalentMatching.findSimilar(id, maxDayRate, availableBy, limit),
    ),
  shortlistDiverse: (query: string, skills: string[], maxDayRate: number, diversity: number, limit: number) =>
    call("TalentMatching.shortlistDiverse", () =>
      TalentMatching.shortlistDiverse(query, skills.join(", "), maxDayRate, diversity, limit),
    ),
  assembleTeam: (brief: string, roles: string[], city: string, maxDayRate: number, minClearance: string, availableBy: string) =>
    call("TalentMatching.assembleTeam", () =>
      TalentMatching.assembleTeam(brief, roles.join("; "), city, maxDayRate, minClearance, availableBy),
    ),
  marketSnapshot: (skills: string[], city: string) =>
    call("TalentMatching.marketSnapshot", () => TalentMatching.marketSnapshot(skills.join(", "), city)),
  warmup: () => call("TalentMatching.warmup", () => TalentMatching.warmup()),
};
