import type { Metadata } from "next";
import { Tutorial } from "@/components/tutorial/Tutorial";

export const metadata: Metadata = {
  title: "Constraint-Aware Matching for AI Agents · Qdrant tutorial",
  description:
    "Why agents need hard rules inside retrieval: dense + BM25 with filters in every prefetch, formula rescoring, and one typed tool for MCP, Java and .NET via Graftcode.",
};

export default function Page() {
  return <Tutorial />;
}
