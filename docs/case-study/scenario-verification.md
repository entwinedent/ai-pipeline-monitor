# Scenario verification pass

This document describes the live verification pass for the anomaly detector and simulator scenarios, what it proves, and how to run it.

## What it verifies

The pass answers three questions for every scenario:

1. **Does the scenario visibly fire?** Each scenario should produce at least one anomaly on the expected metric. A scenario that produces no alert is reported as `none` — it is evidence the scenario (or the detector) does not work at demo scale, not something to paper over.
2. **How fast does the alert appear?** The detector needs 3 consecutive 5-second buckets above threshold, and scenarios ramp over their first 20%. Expect roughly 20–40 seconds from scenario start to first alert.
3. **Does the alert resolve after the scenario ends?** Hysteresis requires 3 consecutive buckets back below the resolve threshold, so resolution should land within ~15–30 seconds of the scenario stopping.

Expected mapping:

| Scenario | Expected anomaly |
|---|---|
| `latency-spike` | `latency` |
| `quality-drop` | `quality` |
| `outage` | `errorRate` (possibly `latency` too) |
| `cost-drift` | `cost` — the known risk; gradual drift with a slower EWMA alpha may never cross z > 3 inside a 2-minute window |

## How it works

`scripts/verify-scenarios.mjs` (run via `npm run verify:scenarios`):

1. Spawns `npm run dev -w @apm/server` and waits for `/api/health`. On startup the server primes the detector baseline from seeded history, so the warmup period is already satisfied.
2. For each scenario in order (`latency-spike`, `quality-drop`, `outage`, `cost-drift`), it POSTs `/api/scenarios/:name/start` with `durationMs = 120000`, then polls `/api/anomalies` every 2 seconds.
3. It records every anomaly opened during the scenario window: metric, severity, seconds from scenario start to `openedAt`, whether it reached `resolved`, resolve delay, whether resolution happened after the scenario end, and baseline vs observed values.
4. After the 2-minute window it POSTs `/stop`, then keeps polling for up to `resolveWaitMs` (default 60s) so post-scenario resolution is captured.
5. It prints a markdown table and the full JSON results; `--out=<path>` also writes the JSON to disk (used for `docs/case-study/assets/scenario-verification.json`).

Flags: `--scenario=<name>` to run one scenario, `--duration-ms`, `--resolve-wait-ms`, `--api=<base>`, `--no-server` (use an already-running server), `--out=<path>`.

## How to read the results

- `none` in the anomaly column means the scenario did not visibly fire within the window. Per the pass rules, that scenario should not be demoed as working until the drift is steepened or the duration is lengthened.
- `Open delay` is measured from scenario start, so values around 12–25s are healthy; values near 0s suggest a pre-existing anomaly leaked into the window.
- `Resolved = yes` with `After end? = yes` is the expected hysteresis behavior. `Resolved = no` means the anomaly was still open when the resolve wait expired — check whether the baseline is too tight (e.g. `errorRate` baseline near zero keeps z-scores pinned high) or the scenario is still active.
- `baseline` vs `observed` shows how far the metric moved; tiny baselines (e.g. `errorRate ~1e-64`) mean the z-score saturates and the alert is essentially binary.

## What it is for

- **Demo rehearsal:** run it before presenting to confirm which scenarios produce which alerts and roughly when.
- **Detector regression check:** a change to bucket size, thresholds, alpha, or scenario envelopes should be re-verified here.
- **Case-study evidence:** the JSON artifact records real detection latency and resolution behavior instead of anecdote.

## Latest run (2026-12-02)

Full pass, 120s per scenario, 60s resolve wait. Raw data: `assets/scenario-verification.json`.

| Scenario | Anomalies observed | Notes |
|---|---|---|
| `latency-spike` | `latency` warning @11s, `latency` critical @31s, `errorRate` critical @36s and @127s | Primary metric fired as expected; a `latency` critical was still open when the resolve wait expired. |
| `quality-drop` | `quality` warning @16s, `quality` critical @25s, `errorRate` critical @25s | Expected metric fired early; `errorRate` alert is detector noise (see below). |
| `outage` | `errorRate` critical @8s, `quality` critical @23s | `errorRate` fired fastest of all scenarios, as expected. |
| `cost-drift` | `cost` warning @59s, `cost` critical @63s, plus `errorRate` noise | **Cost drift does visibly fire** — later than the other scenarios, consistent with the slower alpha. |

### Findings

- **`errorRate` is the noisiest metric.** Its primed baseline is ~1e-64 with near-zero variance, so the z-score saturates at 1000 and almost any nonzero error bucket opens a critical alert — including during `latency-spike`, `quality-drop`, and `cost-drift`, where it does not belong. Resolution is also slow (70–125s) because the baseline takes a long time to re-converge.
- **Anomalies leak across scenario boundaries.** Because resolution can take longer than the gap between scenarios, alerts opened in one window are still open (or re-open) during the next scenario's window, so the table attributes them to whichever scenario was running.
- **`cost-drift` is not a dud.** Despite the slower alpha it produced `cost` warning at ~59s and critical at ~63s, inside the 2-minute window.

### Follow-ups worth doing

- Give `errorRate` a variance floor (or an absolute-rate threshold) so a near-zero baseline cannot saturate the z-score.
- In the verifier, wait for all anomalies to resolve (or reset detector state) between scenarios so windows stay independent.
- Consider attributing anomalies by `openedAt` *and* requiring the metric to match the scenario's expected metric before counting it as a pass.
