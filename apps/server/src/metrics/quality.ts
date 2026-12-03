import type {
  GuardrailReason,
  QualityMetricsResponse,
  Trace,
} from "@apm/shared";
import { guardrailReasonSchema } from "@apm/shared";

export const LOW_QUALITY_GROUNDEDNESS = 0.6;
export const HISTOGRAM_BINS = 10;

const REASONS = guardrailReasonSchema.options;

function rate(part: number, whole: number): number {
  return whole === 0 ? 0 : part / whole;
}

function histogramBin(value: number): number {
  return Math.min(HISTOGRAM_BINS - 1, Math.max(0, Math.floor(value * HISTOGRAM_BINS)));
}

type BucketAccumulator = {
  start: number;
  traces: number;
  flagged: number;
  groundedness: number;
  relevance: number;
};

export function computeQualityMetrics(
  traces: Trace[],
  windowMinutes: number,
  bucketSeconds: number,
  nowMs: number,
): QualityMetricsResponse {
  const cutoff = nowMs - windowMinutes * 60_000;
  const bucketMs = bucketSeconds * 1_000;

  const window = traces.filter((trace) => {
    const timestamp = Date.parse(trace.createdAt);
    return timestamp >= cutoff && timestamp <= nowMs;
  });

  const reasonCounts = new Map<GuardrailReason, number>();
  const byModel = new Map<
    string,
    { traces: number; flagged: number; groundedness: number; relevance: number }
  >();
  const buckets = new Map<number, BucketAccumulator>();
  const groundednessHist = new Array<number>(HISTOGRAM_BINS).fill(0);
  const relevanceHist = new Array<number>(HISTOGRAM_BINS).fill(0);

  let flaggedCount = 0;
  let thumbsDownCount = 0;
  let lowQualityCount = 0;

  for (const trace of window) {
    if (trace.guardrailFlagged) {
      flaggedCount += 1;
      if (trace.guardrailReason) {
        reasonCounts.set(
          trace.guardrailReason,
          (reasonCounts.get(trace.guardrailReason) ?? 0) + 1,
        );
      }
    }
    if (trace.feedback === "down") {
      thumbsDownCount += 1;
    }
    if (trace.scores.groundedness < LOW_QUALITY_GROUNDEDNESS) {
      lowQualityCount += 1;
    }

    const gIdx = histogramBin(trace.scores.groundedness);
    groundednessHist[gIdx] = (groundednessHist[gIdx] ?? 0) + 1;
    const rIdx = histogramBin(trace.scores.relevance);
    relevanceHist[rIdx] = (relevanceHist[rIdx] ?? 0) + 1;

    const model = byModel.get(trace.model) ?? {
      traces: 0,
      flagged: 0,
      groundedness: 0,
      relevance: 0,
    };
    model.traces += 1;
    if (trace.guardrailFlagged) {
      model.flagged += 1;
    }
    model.groundedness += trace.scores.groundedness;
    model.relevance += trace.scores.relevance;
    byModel.set(trace.model, model);

    const timestamp = Date.parse(trace.createdAt);
    const start = Math.floor(timestamp / bucketMs) * bucketMs;
    const bucket = buckets.get(start) ?? {
      start,
      traces: 0,
      flagged: 0,
      groundedness: 0,
      relevance: 0,
    };
    bucket.traces += 1;
    if (trace.guardrailFlagged) {
      bucket.flagged += 1;
    }
    bucket.groundedness += trace.scores.groundedness;
    bucket.relevance += trace.scores.relevance;
    buckets.set(start, bucket);
  }

  const traceCount = window.length;

  return {
    windowMinutes,
    bucketSeconds,
    totals: {
      traceCount,
      flaggedCount,
      flagRate: rate(flaggedCount, traceCount),
      thumbsDownCount,
      lowQualityCount,
    },
    reasons: REASONS.map((reason) => ({
      reason,
      count: reasonCounts.get(reason) ?? 0,
    })).filter((entry) => entry.count > 0),
    models: [...byModel.entries()]
      .map(([model, stats]) => ({
        model,
        traces: stats.traces,
        flagRate: rate(stats.flagged, stats.traces),
        avgGroundedness: stats.groundedness / Math.max(1, stats.traces),
        avgRelevance: stats.relevance / Math.max(1, stats.traces),
      }))
      .sort((a, b) => b.traces - a.traces),
    series: [...buckets.values()]
      .sort((a, b) => a.start - b.start)
      .map((bucket) => ({
        start: new Date(bucket.start).toISOString(),
        traceCount: bucket.traces,
        flaggedCount: bucket.flagged,
        flagRate: rate(bucket.flagged, bucket.traces),
        avgGroundedness: bucket.groundedness / Math.max(1, bucket.traces),
        avgRelevance: bucket.relevance / Math.max(1, bucket.traces),
      })),
    histogram: {
      groundedness: groundednessHist,
      relevance: relevanceHist,
    },
  };
}
