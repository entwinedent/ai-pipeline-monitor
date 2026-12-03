# AI Pipeline Monitor

A monitoring dashboard for simulated LLM pipeline traces. The backend generates realistic `retrieve → rerank → generate → guardrail` traces with seeded randomness, latency/cost/quality drift, and on-demand failure scenarios; the frontend streams them live over SSE and serves historical search, per-trace forensics, aggregate metrics, and anomaly alerting.

Built as an interview case study — every non-obvious decision is recorded in `docs/adr/` and measured results live in `docs/decisions.md`.

## Quickstart

```bash
npm install
npm run dev    # starts BOTH apps: API on :8787 + web on :5173 (Ctrl+C stops both)
```

Windows alternative: `.\scripts\dev.ps1`. To run them separately:

```bash
npm run dev -w @apm/server   # API + simulator on :8787
npm run dev -w @apm/web      # Vite dev server on :5173 (proxies /api)
```

Open http://localhost:5173. Scenarios (latency spike, cost drift, quality drop, outage) can be triggered from **Settings** or `POST /api/scenarios/:name/start`.

## Repository layout

```
apps/server    Hono API: trace store, simulator, SSE stream, metrics, anomalies
apps/web       React 19 + Vite SPA (features/ organization)
packages/shared  Zod schemas shared by server and client (single source of truth)
scripts/       Baseline capture, scenario verification, bundle budget, runtime profiler
docs/          ADRs, architecture notes, runbooks, case study
```

## Common commands

| Command                                      | Purpose                                                 |
| -------------------------------------------- | ------------------------------------------------------- |
| `npm run dev -w @apm/server` / `-w @apm/web` | Dev servers                                             |
| `npm run typecheck`                          | TypeScript across all workspaces                        |
| `npm test`                                   | Unit + integration tests (server 63, web 21+)           |
| `npm run test:e2e`                           | Playwright suite (9 tests, incl. axe checks)            |
| `npm run build`                              | Production build for all workspaces                     |
| `npm run check:bundle`                       | Gzip bundle budget gate (main <100 KiB, chunks <30 KiB) |
| `ANALYZE=1 npm run build -w @apm/web`        | Bundle treemap → `apps/web/dist/bundle-stats.json`      |
| `node scripts/verify-scenarios.mjs`          | Headless scenario smoke test                            |
| `node scripts/capture-runtime-baseline.mjs`  | DOM nodes / heap / long-task baseline                   |
| `node scripts/profile-runtime.mjs`           | React commit + longtask profiler                        |

## Documentation

- `docs/architecture/overview.md` — system design and request flow
- `docs/architecture/data-model.md` — trace schema and API surface
- `docs/adr/` — architecture decision records (0001–0008)
- `docs/runbooks/` — how to add scenarios and pages
- `docs/decisions.md` — dated engineering log with measured numbers
- `docs/case-study/` — draft write-up and verification artifacts
