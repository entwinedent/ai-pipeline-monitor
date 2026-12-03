# Scenario verification pass

This document describes the live verification pass for the anomaly detector and simulator scenarios, what it proves, and how to run it.

## What it verifies

The pass is a regression check, not just a demo rehearsal. For every scenario it answers four questions:

1. **Does the scenario visibly fire?** Each scenario must produce at least one anomaly on its expected metric. A scenario that produces no alert fails the run.
2. **Does it fire on the right metric?** Anomalies on metrics outside the expected set _and_ a documented allow-list of secondary effects count as unexpected and fail the run (e.g. an outage may legitimately move `latency`, but `cost-drift` firing `errorRate` does not).
3. **How fast does the alert appear?** The detector needs 3 consecutive 5-second buckets above threshold, and scenarios ramp over their first 20%. Expect roughly 20–40 seconds from scenario start to first alert.
4. **Does everything resolve before the next scenario?** After the scenario window the script waits until _no_ anomalies remain open (up to `--settle-ms`), then idles for a `--cooldown-ms` cool-down so stragglers are still attributed to the right scenario and the next scenario starts from a clean detector state. A scenario that never settles fails the run.

Expected metrics and allowed secondary effects:

| Scenario        | Expected    | Allowed secondary    |
| --------------- | ----------- | -------------------- |
| `latency-spike` | `latency`   | `errorRate`          |
| `quality-drop`  | `quality`   | —                    |
| `outage`        | `errorRate` | `latency`, `quality` |
| `cost-drift`    | `cost`      | —                    |

The script exits nonzero if any scenario is missing an expected anomaly, produces an unexpected one, or fails to settle — so it can gate a demo rehearsal or CI job.

## How it works

`scripts/verify-scenarios.mjs` (run via `npm run verify:scenarios`):

1. Spawns `npm run dev -w @apm/server` and waits for `/api/health`. On startup the server primes the detector baseline from seeded history, so the warmup period is already satisfied.
2. For each scenario in order (`latency-spike`, `quality-drop`, `outage`, `cost-drift`), it POSTs `/api/scenarios/:name/start` with `durationMs = 120000`, then polls `/api/anomalies` every 2 seconds.
3. It records every anomaly opened from scenario start until the cool-down ends: metric, severity, seconds from scenario start to `openedAt`, whether it reached `resolved`, resolve delay, whether resolution happened after the scenario end, and baseline vs observed values.
4. After the 2-minute window it POSTs `/stop`, then keeps polling until zero anomalies are open (up to `--settle-ms`, default 120s), followed by a `--cooldown-ms` (default 10s) quiet period. Only then does the next scenario start, so windows never overlap.
5. It scores each scenario: every expected metric must appear, no metric outside expected ∪ allowed-secondary may appear, and all anomalies must settle. It prints a markdown table plus PASS/FAIL verdicts, writes the full JSON with `--out=<path>`, and exits nonzero if any scenario fails.

Flags: `--scenario=<name>` to run one scenario, `--duration-ms`, `--settle-ms`, `--cooldown-ms`, `--api=<base>`, `--no-server` (use an already-running server), `--out=<path>`.

## How to read the results

- The verdict line is the regression signal: `FAIL` means a missing expected metric, an unexpected metric, or anomalies that never settled — investigate before demoing.
- `Open delay` is measured from scenario start, so values around 12–25s are healthy; values near 0s suggest a pre-existing anomaly leaked into the window.
- `Resolved = yes` with `After end? = yes` is the expected hysteresis behavior. `Resolved = no` means the anomaly was still open when the settle window expired.
- `baseline` vs `observed` shows how far the metric moved. Since the detector fix, `errorRate` z-scores are bounded by a binomial sigma floor instead of saturating at 1000.

## What it is for

- **Demo rehearsal:** run it before presenting to confirm which scenarios produce which alerts and roughly when.
- **Detector regression check:** a change to bucket size, thresholds, alpha, or scenario envelopes should be re-verified here.
- **Case-study evidence:** the JSON artifact records real detection latency and resolution behavior instead of anecdote.

## Latest run (2026-12-03, trustworthy pass)

Full pass with settle + cool-down between scenarios and PASS/FAIL verdicts. **All four scenarios PASS; exit code 0.** Raw data: `assets/scenario-verification.json`.

| Scenario        | Verdict | Anomalies observed                                               | Notes                                                                   |
| --------------- | ------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `latency-spike` | PASS    | `latency` critical @25s                                          | Resolved ~5s after scenario end.                                        |
| `quality-drop`  | PASS    | `quality` critical @28s                                          | Resolved ~5s after scenario end.                                        |
| `outage`        | PASS    | `errorRate` warning @13s → critical @19s, `quality` warning @33s | `errorRate` fired first as expected; `quality` is an allowed secondary. |
| `cost-drift`    | PASS    | `cost` warning @24s, `cost` critical @29s                        | Fires earlier than before after steepening the drift envelope.          |

### What this run fixed

Making the verifier trustworthy exposed three real defects, all fixed and re-verified:

- **Resolution dead-zone.** Critical anomalies could park open forever when the metric settled between z = 1.5 and z = 3 — `latency` stayed open through a 120s settle window. Resolution now triggers after three consecutive _non-breach_ buckets instead of requiring z < 1.5, so alerts clear ~5–15s after a scenario ends.
- **Sparse priming buckets.** The 8-trace minimum bucket size also skipped the seeded history (~0.7 traces/bucket), leaving the detector cold. `prime()` now bypasses the minimum since it only seeds baselines.
- **`cost-drift` stopped firing** once the material-change gate landed (drift was too gentle relative to the +20% requirement). The envelope was steepened (output tokens up to 2×, `apm-large` weight up to 6×) and it now alerts at ~24–29s.

The earlier noisy run (dozens of `errorRate` false positives, z = 1000 saturation) is what motivated the sigma floor, minimum bucket size, and material-change guards in ADR 0006.
