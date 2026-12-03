# ADR 0009: Cost allocation rules

## Status

Accepted (Module 7 — Cost page)

## Context

The Cost page needs per-stage spend, not just per-trace totals. The simulator
previously computed `costUsd` as tokens × model rate up front, so a trace that
died in `retrieve` still "billed" the full generate call — which would make the
"cost of errors" section meaningless.

## Decision

- `stageSchema` gains an optional `costUsd`. Every stage that _ran_ records
  what it consumed; stages after a failure never enter the array, so they bill
  nothing.
- **Rate card** (the allocation rules, kept deliberately simple and
  deterministic):
  - `generate` is the only LLM call → owns 100% of token spend
    (`inputTokens × inputUsdPerToken + outputTokens × outputUsdPerToken`
    from `MODEL_PROFILES`).
  - `retrieve`, `rerank`, `guardrail` bill fixed per-invocation infra fees
    (`STAGE_INFRA_COST_USD` in `generator.ts`).
- `trace.costUsd` is now the sum of stage costs, rounded to 6 decimals —
  trace totals always reconcile with the stage breakdown.
- A trace that times out _inside_ `generate` still bills the full token cost
  (the work happened); a trace that fails in `retrieve` bills only the infra
  fee. That asymmetry is what makes wasted-spend analysis interesting.

## Consequences

- `/api/metrics/cost` aggregates stage/model/status/failure-stage buckets
  server-side; the frontend never recomputes money.
- "Cost by type" groups by **model**, not a `trace_type` field — the
  simulator produces one pipeline shape, and model is the dominant cost
  driver (3–30× rate spread). Documented here so the mapping is explicit.
- No retries/fallbacks are modeled, so "wasted vs recovered" collapses to:
  all non-ok trace cost is wasted. The UI says this plainly instead of
  faking a retry dimension.
- Reconciliation against provider invoices is out of scope for a simulator;
  the rate card _is_ the invoice by construction.
