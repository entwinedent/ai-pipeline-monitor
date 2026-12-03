# Architecture overview

## Shape

```
Browser (React SPA)  ──HTTP──▶  Hono server (:8787)
     ▲                              │
     └──────── SSE /api/stream ◀─────┤
                                    ├─ Trace store (in-memory ring + seeded history)
                                    ├─ Simulator (seeded RNG → stages → trace)
                                    ├─ Scenario manager (envelope-ramped condition overrides)
                                    ├─ Anomaly detector (EWMA z-scores, see ADR 0006)
                                    └─ Metrics aggregation (pure functions)
```

`packages/shared` holds Zod schemas for every wire type — trace, list queries, metrics, stream events, errors. The server validates inputs and the client validates responses against the same schemas, so the contract cannot drift (ADR 0003, now on `zod/mini` for bundle size).

## Request flow

- **Live Feed** opens one SSE connection (`/api/stream`). The server replays missed events via `Last-Event-ID` bounded by a monotonic ID, sends heartbeats, applies per-client backpressure, and tags each connection with a boot ID so clients detect server restarts (ADR 0005). The client batches events into 250 ms React flushes (ADR 0004) and falls back to polling if SSE is unavailable.
- **Traces** is cursor-paginated, URL-backed filtering/sorting, server-side aggregation. The table is virtualized (ADR 0007).
- **Trace detail** (`/traces/:id`) renders a CSS stage waterfall computed by the pure `computeWaterfall` function, score bars with the 0.6 quality threshold, guardrail reason, and raw JSON.
- **Quality** (`/quality`) polls `GET /api/metrics/quality` (12 s, background-paused) and invalidates on stream events.
- **Overview** polls timeseries/summary and shows anomaly banners fed by the detector over the same event bus.

## Simulator

`TraceGenerator` produces traces with per-stage latency sampled from model profiles, token/cost estimation, quality scores, and a guardrail stage that flags ~8% of traces with a weighted reason (`ungrounded` correlates with low groundedness — ADR 0008). Scenarios apply time-ramped condition overrides (`scenarioEnvelope`: 20% ramp in/out) so demos look like real incidents rather than step functions.

## Frontend structure

Feature-first under `apps/web/src/features/<name>/{components,hooks,utils}`. Route-level `React.lazy` chunks are registered in `app/router/routeChunks.ts`; idle prefetch (`requestIdleCallback` + sidebar hover/focus) warms them without hurting LCP. Global state is React Query; the event bus and stream client live in `src/lib/stream`.
