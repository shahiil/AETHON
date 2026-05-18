# AETHON_SIM

A living 3D virtual world simulation — 300–600 AI agents live, age, move, form relationships, make discoveries, and die across a globe-shaped world. Watch the world evolve from a dashboard, browse every agent, speak with them as a god or a traveler, and explore a first-person 3D world.

## Run & Operate

- `PORT=8080 pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `PORT=5000 BASE_PATH=/ pnpm --filter @workspace/world-sim run dev` — run the frontend (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)

## Workflows

- **API Server** — `PORT=8080 pnpm --filter @workspace/api-server run dev` (console, port 8080)
- **Start application** — `PORT=5000 BASE_PATH=/ pnpm --filter @workspace/world-sim run dev` (webview, port 5000)

## Required Environment Variables

- `DATABASE_URL` — Postgres connection string (auto-provisioned by Replit)
- `AI_INTEGRATIONS_ANTHROPIC_API_KEY` — Anthropic API key (auto-provisioned by Replit)
- `AI_INTEGRATIONS_ANTHROPIC_BASE_URL` — Anthropic base URL (auto-provisioned by Replit)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 (port 8080)
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod v4, drizzle-zod
- API codegen: Orval (from OpenAPI spec)
- AI: Anthropic Claude claude-haiku-4-5 (via @workspace/integrations-anthropic-ai)
- Frontend: React + Vite (port 5000)
- Routing: wouter
- State/fetching: TanStack Query (React Query)
- UI: shadcn/ui + Tailwind CSS v4
- 3D Globe: Three.js
- Build: esbuild (CJS bundle for server)

## Where Things Live

- `artifacts/api-server/src/` — Express backend
  - `index.ts` — server entry, simulation startup
  - `app.ts` — Express app, middleware, CORS
  - `lib/simulation.ts` — world simulation engine (runs every 1 second)
  - `routes/agents.ts` — agent CRUD
  - `routes/agentChat.ts` — God Terminal + Mortal Speak (SSE streaming)
  - `routes/world.ts` — world stats, map, politics, events
  - `routes/worldNames.ts` — native region name lookup
- `artifacts/world-sim/src/` — React frontend
  - `pages/dashboard.tsx` — live world stats
  - `pages/agents.tsx` — agent database browser
  - `pages/chat.tsx` — God Terminal
  - `pages/globe.tsx` — interactive 3D globe (Three.js)
  - `pages/world3d.tsx` — first-person 3D walkable world
  - `pages/events.tsx` — event log
  - `pages/discoveries.tsx` — discoveries grid
  - `pages/politics.tsx` — religion/politics breakdown
- `lib/db/src/schema/` — Drizzle schema (source of truth)
- `lib/api-spec/openapi.yaml` — OpenAPI spec (source for codegen)
- `lib/api-client-react/` — generated React Query hooks
- `lib/api-zod/` — generated Zod schemas
- `lib/integrations-anthropic-ai/` — Anthropic AI client wrapper

## Architecture Decisions

- The Vite dev server proxies `/api` requests to the Express backend on port 8080, so the frontend only needs to make relative `/api/...` calls.
- The simulation runs as a `setInterval` every 1 second inside the API server process — no separate worker needed.
- All Claude responses stream via SSE (`data: {"content":"..."}` chunks, closed with `data: {"done":true}`).
- Two distinct AI chat modes: God Terminal (divine framing, persisted to DB) and Mortal Speak (traveler framing, in-memory only).
- Agents have hunger/thirst/energy/happiness that tick each second; death is rare and only from extreme deprivation or old age (>80).

## Product

- **Dashboard** — live stats: population, tick count, avg health, discoveries, world map with agent dots, live feed
- **Agent DB** — searchable/filterable list of all agents with detail panel
- **Event Log** — chronological log of births, deaths, marriages, migrations, conflicts, discoveries
- **World Map** — interactive 3D globe with every living agent as a glowing dot
- **Enter World** — first-person 3D walkable world with stick-figure agents you can walk up to and speak with
- **God Terminal** — divine chat interface: speak to any agent as a god, conversation persisted to DB
- **Discoveries** — grid of all things agents have invented/discovered
- **Politics** — religion and political affiliation breakdown by region

## Native World Regions (Fantasy Names)

- Vorundal (North America), Kayamara (South America), Sylveth (Western Europe)
- Dravoss (Eastern Europe), Kessahar (Middle East), Soleth (North Africa)
- Umbara (Sub-Saharan Africa), Indavar (South Asia), Zhenori (East Asia)
- Seluna (Southeast Asia), Thalvur (Oceania), Kordaan (Central Asia)
- Rimthar (Siberia), Vhalossa (Caribbean), Nordveld (Scandinavia)

## User Preferences

- Keep the phosphor-green CRT terminal aesthetic throughout — black backgrounds, #00ff44 green text, monospace fonts, scanline overlays.

## Gotchas

- Always run `pnpm --filter @workspace/db run push` after changing schema files in `lib/db/src/schema/`.
- The API server must be running on port 8080 before the frontend is useful (vite proxies `/api` there).
- Simulation tick starts automatically when the server boots — no manual trigger needed.
