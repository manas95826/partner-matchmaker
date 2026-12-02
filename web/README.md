# Partner Matchmaker UI

Next.js 16 app for the Graftcode × Qdrant sample. See the [root README](../README.md).

- `src/lib/graft.ts`: calls the Python `TalentMatching` service through the Gateway-generated TypeScript graft (`vendor/talent-graft.tgz`)
- `src/lib/mcp.ts`: MCP client for the Gateway's auto-generated MCP endpoint
- `src/app/api/agent/route.ts`: Claude agent loop whose tools are discovered from MCP at request time
- `src/components/*`: matchmaker, team builder, market intel, agent + MCP console

```bash
cp .env.example .env.local   # optionally add ANTHROPIC_API_KEY
npm run dev
```
