# Runbook: adding a scenario

1. Create `apps/server/src/simulator/scenarios/<name>.ts` exporting a `ScenarioDefinition`:
   - `name` must be added to `scenarioNameSchema` in `packages/shared/src/schemas/stream.ts`.
   - `defaultDurationMs` and `conditionsAt(elapsedMs, durationMs)` returning partial `TraceConditions` (the fields the simulator reads, e.g. `errorRateBoost`, `guardrailFlagBoost`, `qualityPenalty`).
   - Multiply effects by `scenarioEnvelope(elapsedMs, durationMs)` for the 20% ramp in/out — never return raw constants, or the demo looks like a step function.
2. Register it in the scenario registry/manager (see `apps/server/src/simulator/scenarios/`).
3. The scenario automatically appears in Settings, emits `scenario` stream events, and is drivable via `POST /api/scenarios/<name>/start`.
4. Verify with `node scripts/verify-scenarios.mjs` and, if it should move a metric, extend `scripts/profile-runtime.mjs`-style polling or the e2e scenario specs. Remember: an active `outage` suppresses the guardrail stage — scenario e2e tests must stop all scenarios first.
