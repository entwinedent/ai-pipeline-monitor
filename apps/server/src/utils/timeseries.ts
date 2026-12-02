import type { TimeseriesBucket, TimeseriesResponse, Trace } from "@apm/shared";
import { percentile } from "./percentile";

type BucketAccumulator = {
  latencies: number[];
  count: number;
  errors: number;
  costUsd: number;
  quality: number;
};

export function computeTimeseries(
  traces: Trace[],
  windowMinutes: number,
  bucketSeconds: number,
  nowMs: number,
): TimeseriesResponse {
  const cutoff = nowMs - windowMinutes * 60_000;
  const bucketMs = bucketSeconds * 1_000;
  const buckets = new Map<number, BucketAccumulator>();

  for (const trace of traces) {
    const timestamp = Date.parse(trace.createdAt);
    if (timestamp < cutoff || timestamp > nowMs) {
      continue;
    }
    const start = Math.floor(timestamp / bucketMs) * bucketMs;
    let bucket = buckets.get(start);
    if (!bucket) {
      bucket = { latencies: [], count: 0, errors: 0, costUsd: 0, quality: 0 };
      buckets.set(start, bucket);
    }
    bucket.latencies.push(trace.totalLatencyMs);
    bucket.count += 1;
    if (trace.status !== "ok") {
      bucket.errors += 1;
    }
    bucket.costUsd += trace.costUsd;
    bucket.quality += (trace.scores.groundedness + trace.scores.relevance) / 2;
  }

  const items: TimeseriesBucket[] = [...buckets.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([start, bucket]) => ({
      start: new Date(start).toISOString(),
      p95LatencyMs: percentile(bucket.latencies, 95),
      errorRate: bucket.errors / bucket.count,
      avgCostUsd: bucket.costUsd / bucket.count,
      avgQuality: bucket.quality / bucket.count,
    }));

  return { windowMinutes, bucketSeconds, buckets: items };
}
