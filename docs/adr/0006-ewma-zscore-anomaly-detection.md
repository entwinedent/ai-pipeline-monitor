# 0006: Detect anomalies with EWMA z-scores and hysteresis

## Status

Accepted

## Context

The monitor needs to flag latency spikes, error-rate jumps, cost drift, and quality regressions without crying wolf on normal variance. A fixed threshold fires on noise; a naive rolling average gets contaminated by the very anomaly it is trying to detect, so the baseline drifts toward the bad behavior and the alert never opens.

## Decision

Traces are aggregated into 5-second buckets, and buckets with fewer than 8 traces are skipped as statistically unreliable. Each metric (p95 latency, error rate, avg cost, avg groundedness) keeps an EWMA mean and variance; cost uses a slower alpha so slow drift is not absorbed too quickly. Directional z-scores make lower groundedness anomalous, but three guards keep the z-score honest: a binomial-aware sigma floor for `errorRate` (`sqrt(max(p0, 0.01) * (1 - p0) / n)`) so a near-zero baseline cannot saturate at z = 1000, a minimum bucket size, and a minimum absolute-change requirement (latency +25%, error rate +3pp, cost +20%, quality -0.05) so statistically significant but meaningless shifts do not alert. A warning opens after three consecutive buckets above z = 3, critical after three above z = 5, and resolves after three consecutive buckets that are not materially breaching — this replaced a fixed z < 1.5 resolve threshold after verification showed anomalies could park forever in the dead zone between 1.5 and 3. Baselines freeze while a breach streak is active and while an anomaly is open, and historical traces prime the baseline at startup without emitting alerts.

## Why

Hysteresis (open high, resolve low, require consecutive buckets) trades a few buckets of detection delay for a huge drop in flapping. Freezing the baseline during a breach is the key detail: it stops the detector from learning the spike as the new normal, which is the failure mode that makes simple moving-average alerts useless.

## Tradeoff

This catches sustained shifts, not every anomaly. It can miss changes that stay inside the learned variance, anomalies shorter than the bucket-plus-streak window, and correlated multi-metric shifts where each metric alone stays under threshold. It also assumes the primed history is representative; real concept drift has to be handled by retraining the baseline during quiet periods, which the freeze rule partially does but does not guarantee.
