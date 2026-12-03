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

## Testing and coverage

- **Unit/component (Vitest + Testing Library + MSW):** 47 web tests, 63 server
  tests covering shared schemas, detector, simulator, stream hub, API client,
  stream client (fake EventSource), hooks, FilterBar, sortable headers
  (`aria-sort`), connection badge, scenario panel (incl. countdown-not-live),
  and MiniChart axis math extracted into `chartMath.ts`.
- **E2E (Playwright, 24 tests):** live feed, scenario outage, quality,
  trace detail, axe on **every route in both light and dark themes** (fails on
  serious/critical), filtering + URL sort persistence, offline/online and
  server-aborted-stream reconnect (`POST /api/test/abort-streams`, gated to
  `NODE_ENV=test`/`APM_TEST_HOOKS` so it cannot exist in production),
  keyboard-only journey, skip link, route titles/focus, 320px reflow,
  forced-colors, and reduced-motion.
- **Coverage (`npm run test:coverage` per workspace):** server+shared
  **90.3% lines / 83.2% branches** against a 70% floor; web **45.5% lines /
  32.9% branches** — UI components lean on the e2e/axe suite, and the floor is
  set just under measured values as a regression guard.

## Accessibility

See `docs/case-study/accessibility.md` — axe clean on all routes in both
themes, keyboard journey verified, route-change announcements added, anomaly
banner roles fixed, charts have a data-table fallback, and zoom/forced-colors/
reduced-motion checks pass. Honest gaps documented there.

## Artifacts

- `docs/case-study/assets/` — Lighthouse JSON/HTML reports, baseline JSON, scenario verification output
- `docs/case-study/scenario-verification.md` — scripted scenario results
- `docs/case-study/accessibility.md` — a11y audit, issues found/fixed, gaps
