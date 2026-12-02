import raw from "@/data/tutorial.json";
import { CalendarClock, Euro, Languages, MapPin, ShieldCheck, Sparkles, type LucideIcon } from "lucide-react";

/** Precomputed by scripts/build_tutorial_data.py against the seeded sample roster. */

export type ConstraintKey = "rate" | "clearance" | "location" | "availability" | "language";
export type Violation = ConstraintKey | "skills";
export type ApproachKey = "a" | "b" | "c";

export interface Slot {
  id: number;
  name: string;
  title: string;
  city: string;
  rate: number;
  clearance: string;
  remote: boolean;
  km: number;
  skills: string[];
  violations: Violation[];
}

export interface ApproachResult {
  slots: Slot[];
  valid: number;
  coverage: number;
  median_km: number;
  full_coverage: number;
}

export interface Combo {
  matching: number;
  depth_for_10: number | null;
  a: ApproachResult;
  b: ApproachResult;
  c: ApproachResult;
  stages: string[];
  filters: string[];
}

export interface Scenario {
  id: string;
  name: string;
  query: string;
  skills: string[];
  city: string;
  radius_km: number;
  remote_ok: boolean;
  constraints: { rate?: number; clearance?: string; location?: boolean; availability?: string; language?: string };
  keys: ConstraintKey[];
  combos: Record<string, Combo>;
  funnel: { label?: string; key?: Violation; count: number }[];
  formula: { name: string; title: string; city: string; score: number; terms: { rrf: number; skills: number; geo: number; rating: number } }[];
}

export const DATA = raw as unknown as { generated: string; roster: number; model: string; scenarios: Scenario[] };
export const SCENARIOS = DATA.scenarios;
export const scenario = (id: string) => SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0];

export const comboKey = (s: Scenario, active: Set<ConstraintKey>) => s.keys.filter((k) => active.has(k)).join(",");

export const CONSTRAINT_META: Record<Violation, { icon: LucideIcon; short: string }> = {
  skills: { icon: Sparkles, short: "skills" },
  rate: { icon: Euro, short: "rate" },
  clearance: { icon: ShieldCheck, short: "clearance" },
  location: { icon: MapPin, short: "location" },
  availability: { icon: CalendarClock, short: "dates" },
  language: { icon: Languages, short: "language" },
};

export function constraintLabel(s: Scenario, k: ConstraintKey) {
  const c = s.constraints;
  switch (k) {
    case "rate":
      return `≤ €${c.rate?.toLocaleString("en")}/day`;
    case "clearance":
      return `${c.clearance === "top_secret" ? "Top secret" : c.clearance === "secret" ? "SECRET" : "Baseline"}+ clearance`;
    case "location":
      return `${s.radius_km} km of ${s.city}${s.remote_ok ? " or remote" : ""}`;
    case "availability":
      return `Free by ${new Date(c.availability + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}`;
    case "language":
      return `Speaks ${c.language}`;
  }
}

export const APPROACHES: Record<ApproachKey, { name: string; color: string; how: string }> = {
  a: { name: "Search, then filter", color: "#03A9F4", how: "Plain vector top 10. The agent drops people who break a rule." },
  b: { name: "Filtered vector search", color: "#FF9800", how: "Rules applied inside the search. Ranked by meaning only." },
  c: { name: "Qdrant composed query", color: "#DC244C", how: "Rules inside dense + BM25 retrieval, fused and rescored." },
};
