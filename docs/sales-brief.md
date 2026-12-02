# Sales brief: agent business tools on Qdrant (with Graftcode)

**Use with:** accounts building agents or MCP integrations, especially enterprises whose AI team works in Python and whose core systems run on Java or .NET.

## The problem you'll hear

- "Our agents use vector search, but they keep recommending things that violate obvious constraints (price, region, eligibility, availability)."
- "We wrapped our retrieval in an MCP server, and now we're maintaining that, a REST API, and SDKs for the Java team."
- "The generic Qdrant MCP server is fine for memory, but our use case needs real queries."

## What to show

The **Partner Matchmaker** sample (`[REPO URL]`), a consultant-matching service:
- **Business tools, not raw search.** Agents call `find_candidates(skills, city, max_day_rate, clearance, …)`, and every constraint is enforced inside Qdrant, inside every retriever.
- **Composable retrieval in one query.** Dense + BM25 on full-text indexes (new in Qdrant 1.20), weighted rank fusion, and formula rescoring with geo distance and business signals. MMR, recommend, and facets cover other questions.
- **Explainable results.** Every response says which filters and stages ran, so agents can justify recommendations.
- **Zero glue with Graftcode Gateway.** The Python service becomes MCP tools for any agent and typed packages for Java, .NET, and TypeScript automatically.

## Talk track (60 seconds)

> "Most agent stacks give the model a search box and hope it filters the results itself. That breaks as soon as constraints get strict. The pattern here is to write the business query once, in Python on Qdrant, with every filter inside the engine. Graftcode then publishes it as an MCP tool for your agents and as a native library for your Java or .NET services. One implementation, one owner, every consumer. Want to see it staff a project team in one tool call?"

## Discovery questions

1. Which agent actions depend on retrieval, and which hard constraints apply (price, region, permissions, availability)?
2. Where do those constraints get enforced today: in the query, or by the agent after retrieval?
3. Which languages need the retrieval logic besides Python?
4. Are you maintaining MCP servers or API wrappers just to expose existing services?

## Guardrails

- Qdrant is a "vector search engine". Don't call it a vector database in body copy.
- The latency figures in the sample are from a laptop demo, not benchmarks. Don't quote them as performance claims.
- The demo data is synthetic. Don't imply it reflects a customer.
- For Graftcode pricing, licensing, and roadmap, refer to Graftcode `[CONTACT]`.
