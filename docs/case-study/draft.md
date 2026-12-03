# Case study draft

Skeleton — fill in narrative around the measured artifacts.

## Problem

Monitoring simulated LLM pipeline traffic (retrieve → rerank → generate → guardrail) with live traces, history, per-trace forensics, quality analytics, and anomaly alerting — built to production-quality frontend/backend standards.

## Key decisions (see docs/adr/ and docs/decisions.md)

- Monorepo with shared Zod contracts (ADR 0001, 0003)
- SSE over WebSockets, with replay, backpressure, heartbeat, restart detection (ADR 0002, 0005)
- 250 ms render batching for streams (ADR 0004)
- EWMA z-score anomaly detection with hysteresis (ADR 0006)
- Virtualized tables preserving ARIA table semantics (ADR 0007)
- Guardrail reason taxonomy and quality thresholds (ADR 0008)

## Measured wins

- Traces table: 45,195 → 348 DOM nodes, 81 MB → 17 MB heap after virtualization
- Live Feed CLS: → 0.0002; Lighthouse performance 1.0
- Bundle: recharts (~118 KiB gzip) replaced by ~3.5 kB SVG charts; zod → zod/mini; main chunk 89.3 KiB gzip under a 100 KiB budget enforced by `npm run check:bundle`
- React commits under live traffic: avg 2.8 ms, 0 long tasks (dev-mode Profiler; production verified via longtask observer)

## Artifacts

- `docs/case-study/assets/` — Lighthouse JSON/HTML reports, baseline JSON, scenario verification output
- `docs/case-study/scenario-verification.md` — scripted scenario results
