# 0008: Guardrail reasons, quality thresholds, and the optional guardrailReason field

## Status

Accepted

## Context

The Quality page needs to explain _why_ guardrails fired, not just that they did. The simulator also needed a way to make the quality-drop scenario visibly change the trigger chart and reason breakdown during demos.

## Decision

`guardrailReason` is an optional enum on the trace (`pii`, `toxicity`, `ungrounded`, `off-topic`, `prompt-injection`). It is optional because traces generated before the field existed must remain schema-valid, and because "flagged with no recorded reason" is a legitimate state worth distinguishing from "not flagged". The simulator assigns reasons only to flagged traces using weighted sampling (`off-topic` 0.25, `pii`/`ungrounded`/`prompt-injection` 0.2, `toxicity` 0.15), with `ungrounded`'s weight boosted by `+0.5 × (1 − groundedness)` so low-quality answers correlate with the ungrounded reason — the demo story is coherent, not random.

Chosen thresholds:

- **Low quality**: `groundedness < 0.6` — matches the threshold marker drawn on the score bars and histograms on the trace detail and quality pages.
- **Guardrail flag rate**: baseline ~8% (`0.08 + guardrailFlagBoost`); `quality-drop` adds up to +0.25, pushing observed flag rates to ~30%, which is what the e2e check asserts (>0.2 per bucket).
- **Anomaly metric**: `guardrailRate` was added as a fifth detector metric with a binomial sigma floor and material threshold, same pattern as `errorRate`.
- **Histograms**: 10 fixed bins over [0, 1] so distributions are comparable across windows.

## Why

Optional-with-reason keeps the contract backward compatible while still letting the UI distinguish "flagged, reason known" from "flagged, reason unknown" (rendered as a generic "Flagged" badge). Weighting `ungrounded` by groundedness makes the simulator's story match what a real guardrail would do — a plausible demo beats a random one when an interviewer asks "why did it flag that?".

## Tradeoff

Reason weights are hand-tuned, not learned; they exist to make demos legible. The 0.6 groundedness cutoff is a product choice, not a statistically derived boundary — it is exposed as a named constant (`LOW_QUALITY_THRESHOLD`, `SCORE_THRESHOLD`) so it can be revisited in one place.
