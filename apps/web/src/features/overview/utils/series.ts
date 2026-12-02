import type { TimeseriesBucket, Trace } from "@apm/shared";

export function percentile(values: number[], p: number): number {
  if (values.length === 0) {
    return 0;
  }
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 1) {
    return sorted[0]!;
  }
  const clamped = Math.min(100, Math.max(0, p));
  const rank = (clamped / 100) * (sorted.length - 1);
  const lower = Math.floor(rank);
  const upper = Math.ceil(rank);
  const weight = rank - lower;
  return sorted[lower]! + (sorted[upper]! - sorted[lower]!) * weight;
}

export function bucketStartFor(timestampMs: number, bucketSeconds: number): number {
  const bucketMs = bucketSeconds * 1_000;
  return Math.floor(timestampMs / bucketMs) * bucketMs;
}

export function computeLiveBucket(
  traces: Trace[],
  bucketSeconds: number,
  nowMs: number,
): TimeseriesBucket | null {
  const start = bucketStartFor(nowMs, bucketSeconds);
  const inBucket = traces.filter(
    (trace) => bucketStartFor(Date.parse(trace.createdAt), bucketSeconds) === start,
  );
  if (inBucket.length === 0) {
    return null;
  }

  const errors = inBucket.filter((trace) => trace.status !== "ok").length;
  return {
    start: new Date(start).toISOString(),
    p95LatencyMs: percentile(
      inBucket.map((trace) => trace.totalLatencyMs),
      95,
    ),
    errorRate: errors / inBucket.length,
    avgCostUsd: inBucket.reduce((sum, trace) => sum + trace.costUsd, 0) / inBucket.length,
    avgQuality:
      inBucket.reduce(
        (sum, trace) => sum + (trace.scores.groundedness + trace.scores.relevance) / 2,
        0,
      ) / inBucket.length,
  };
}

export function mergeLiveBucket(
  buckets: TimeseriesBucket[],
  live: TimeseriesBucket | null,
): TimeseriesBucket[] {
  if (!live) {
    return buckets;
  }
  if (buckets.some((bucket) => bucket.start === live.start)) {
    return buckets.map((bucket) => (bucket.start === live.start ? live : bucket));
  }
  const last = buckets[buckets.length - 1];
  if (!last || live.start > last.start) {
    return [...buckets, live];
  }
  return buckets;
}
