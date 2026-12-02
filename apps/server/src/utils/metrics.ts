import type { MetricsSummary, Trace } from "@apm/shared";
import { percentile } from "./percentile";

function average(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function computeMetricsSummary(
  traces: Trace[],
  windowMinutes: number,
  nowMs: number,
): MetricsSummary {
  const cutoff = nowMs - windowMinutes * 60_000;
  const window = traces.filter((trace) => Date.parse(trace.createdAt) >= cutoff);
  const latencies = window.map((trace) => trace.totalLatencyMs);
  const errorCount = window.filter((trace) => trace.status !== "ok").length;
  const totalCostUsd = window.reduce((sum, trace) => sum + trace.costUsd, 0);

  return {
    windowMinutes,
    traceCount: window.length,
    errorRate: window.length === 0 ? 0 : errorCount / window.length,
    p50LatencyMs: percentile(latencies, 50),
    p95LatencyMs: percentile(latencies, 95),
    p99LatencyMs: percentile(latencies, 99),
    totalCostUsd: Number(totalCostUsd.toFixed(6)),
    avgGroundedness: average(window.map((trace) => trace.scores.groundedness)),
    avgRelevance: average(window.map((trace) => trace.scores.relevance)),
  };
}
