# AI Pipeline Monitor

[![CI](https://github.com/entwinedent/ai-pipeline-monitor/actions/workflows/ci.yml/badge.svg)](https://github.com/entwinedent/ai-pipeline-monitor/actions/workflows/ci.yml)
[![E2E](https://github.com/entwinedent/ai-pipeline-monitor/actions/workflows/e2e.yml/badge.svg)](https://github.com/entwinedent/ai-pipeline-monitor/actions/workflows/e2e.yml)
[![Lighthouse](https://github.com/entwinedent/ai-pipeline-monitor/actions/workflows/lighthouse.yml/badge.svg)](https://github.com/entwinedent/ai-pipeline-monitor/actions/workflows/lighthouse.yml)
[![Live demo](https://img.shields.io/badge/demo-live-brightgreen)](https://ai-pipeline-monitor.onrender.com)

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

### Production mode (single process)

```bash
npm run build
npm run start:prod   # Hono serves the built SPA + API + SSE on :8787
```

One process serves everything — deep links like `/traces/:id` work via the SPA fallback. See `docs/runbooks/deployment.md` for the Render deploy, public-safety env vars (`PUBLIC_ORIGIN`, `DEMO_KEY`, `DEMO_DIRECTOR`), and the live smoke test.

> **Single instance only.** All state (trace store, scenarios, anomalies, SSE hub) is in-memory. Run exactly one replica — horizontal scaling would split the demo.

## Repository layout

```
apps/server    Hono API: trace store, simulator, SSE stream, metrics, anomalies
apps/web       React 19 + Vite SPA (features/ organization)
packages/shared  Zod schemas shared by server and client (single source of truth)
scripts/       Baseline capture, scenario verification, bundle budget, runtime profiler
docs/          ADRs, architecture notes, runbooks, case study
```

## Common commands

| Command                                      | Purpose                                                   |
| -------------------------------------------- | --------------------------------------------------------- |
| `npm run dev -w @apm/server` / `-w @apm/web` | Dev servers                                               |
| `npm run typecheck`                          | TypeScript across all workspaces                          |
| `npm test`                                   | Unit + integration tests                                  |
| `npm run test:coverage`                      | Tests with v8 coverage + thresholds (per workspace)       |
| `npm run lint` / `format:check`              | ESLint flat config (ts, react-hooks, jsx-a11y) / Prettier |
| `npm run test:e2e`                           | Playwright suite (incl. axe checks)                       |
| `npm run test:live`                          | Post-deploy smoke test (`LIVE_URL=...` required)          |
| `npm run start:prod`                         | Production build + single-process server on :8787         |
| `npm run build`                              | Production build for all workspaces                       |
| `npm run check:bundle`                       | Gzip bundle budget gate (main <100 KiB, chunks <30 KiB)   |
| `ANALYZE=1 npm run build -w @apm/web`        | Bundle treemap → `apps/web/dist/bundle-stats.json`        |
| `node scripts/verify-scenarios.mjs`          | Headless scenario smoke test                              |
| `node scripts/capture-runtime-baseline.mjs`  | DOM nodes / heap / long-task baseline                     |
| `node scripts/profile-runtime.mjs`           | React commit + longtask profiler                          |

## Documentation

- `docs/architecture/overview.md` — system design and request flow
- `docs/architecture/data-model.md` — trace schema and API surface
- `docs/adr/` — architecture decision records (0001–0008)
- `docs/runbooks/` — how to add scenarios, pages, and deploy to production
- `docs/decisions.md` — dated engineering log with measured numbers
- `docs/case-study/` — draft write-up and verification artifacts
