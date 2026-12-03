import type { CostMetricsResponse, StageName, Trace } from "@apm/shared";
import { stageNameSchema } from "@apm/shared";
import { percentile } from "../utils/percentile";

const STAGES = stageNameSchema.options;

function rate(part: number, whole: number): number {
  return whole === 0 ? 0 : part / whole;
}

function round6(value: number): number {
  return Number(value.toFixed(6));
}

type ModelAccumulator = {
  costUsd: number;
  traceCount: number;
  inputTokens: number;
  outputTokens: number;
};

type StageAccumulator = {
  costUsd: number;
  traceCount: number;
};

type StatusAccumulator = {
  traceCount: number;
  costUsd: number;
};

export function computeCostMetrics(
  traces: Trace[],
  windowMinutes: number,
  bucketSeconds: number,
  nowMs: number,
): CostMetricsResponse {
  const cutoff = nowMs - windowMinutes * 60_000;
  const bucketMs = bucketSeconds * 1_000;

  const window = traces.filter((trace) => {
    const timestamp = Date.parse(trace.createdAt);
    return timestamp >= cutoff && timestamp <= nowMs;
  });

  const costs = window.map((trace) => trace.costUsd);
  const totalCostUsd = window.reduce((sum, trace) => sum + trace.costUsd, 0);

  const models = new Map<string, ModelAccumulator>();
  const stages = new Map<StageName, StageAccumulator>();
  const byStatus = new Map<Trace["status"], StatusAccumulator>();
  const byFailedStage = new Map<StageName | null, StatusAccumulator>();
  const buckets = new Map<
    number,
    { costUsd: number; traceCount: number; models: Map<string, number> }
  >();

  let flaggedCostUsd = 0;
  let errorTraceCount = 0;
  let errorCostUsd = 0;

  for (const trace of window) {
    const model = models.get(trace.model) ?? {
      costUsd: 0,
      traceCount: 0,
      inputTokens: 0,
      outputTokens: 0,
    };
    model.costUsd += trace.costUsd;
    model.traceCount += 1;
    model.inputTokens += trace.inputTokens;
    model.outputTokens += trace.outputTokens;
    models.set(trace.model, model);

    for (const stage of trace.stages) {
      const acc = stages.get(stage.name) ?? { costUsd: 0, traceCount: 0 };
      acc.costUsd += stage.costUsd ?? 0;
      acc.traceCount += 1;
      stages.set(stage.name, acc);
    }

    if (trace.status !== "ok") {
      errorTraceCount += 1;
      errorCostUsd += trace.costUsd;
      const statusAcc = byStatus.get(trace.status) ?? { traceCount: 0, costUsd: 0 };
      statusAcc.traceCount += 1;
      statusAcc.costUsd += trace.costUsd;
      byStatus.set(trace.status, statusAcc);

      const failureKey = trace.failedStage ?? null;
      const stageAcc = byFailedStage.get(failureKey) ?? { traceCount: 0, costUsd: 0 };
      stageAcc.traceCount += 1;
      stageAcc.costUsd += trace.costUsd;
      byFailedStage.set(failureKey, stageAcc);
    }

    if (trace.guardrailFlagged) {
      flaggedCostUsd += trace.costUsd;
    }

    const timestamp = Date.parse(trace.createdAt);
    const start = Math.floor(timestamp / bucketMs) * bucketMs;
    const bucket = buckets.get(start) ?? {
      costUsd: 0,
      traceCount: 0,
      models: new Map<string, number>(),
    };
    bucket.costUsd += trace.costUsd;
    bucket.traceCount += 1;
    bucket.models.set(trace.model, (bucket.models.get(trace.model) ?? 0) + trace.costUsd);
    buckets.set(start, bucket);
  }

  const traceCount = window.length;

  return {
    windowMinutes,
    bucketSeconds,
    totals: {
      traceCount,
      totalCostUsd: round6(totalCostUsd),
      avgCostUsd: round6(rate(totalCostUsd, traceCount)),
      p50CostUsd: round6(percentile(costs, 50)),
      p95CostUsd: round6(percentile(costs, 95)),
      flaggedCostUsd: round6(flaggedCostUsd),
      flaggedCostShare: rate(flaggedCostUsd, totalCostUsd),
    },
    models: [...models.entries()]
      .map(([model, acc]) => ({
        model,
        costUsd: round6(acc.costUsd),
        traceCount: acc.traceCount,
        sharePct: rate(acc.costUsd, totalCostUsd),
        avgCostUsd: round6(rate(acc.costUsd, acc.traceCount)),
        inputTokens: acc.inputTokens,
        outputTokens: acc.outputTokens,
      }))
      .sort((a, b) => b.costUsd - a.costUsd),
    stages: STAGES.map((stage) => {
      const acc = stages.get(stage) ?? { costUsd: 0, traceCount: 0 };
      return {
        stage,
        costUsd: round6(acc.costUsd),
        traceCount: acc.traceCount,
        sharePct: rate(acc.costUsd, totalCostUsd),
      };
    }).filter((entry) => entry.traceCount > 0),
    errors: {
      traceCount: errorTraceCount,
      costUsd: round6(errorCostUsd),
      sharePct: rate(errorCostUsd, totalCostUsd),
      byStatus: (["error", "timeout"] as const)
        .map((status) => {
          const acc = byStatus.get(status) ?? { traceCount: 0, costUsd: 0 };
          return {
            status,
            traceCount: acc.traceCount,
            costUsd: round6(acc.costUsd),
          };
        })
        .filter((entry) => entry.traceCount > 0),
      byFailedStage: [...byFailedStage.entries()]
        .map(([stage, acc]) => ({
          stage,
          traceCount: acc.traceCount,
          costUsd: round6(acc.costUsd),
        }))
        .sort((a, b) => b.costUsd - a.costUsd),
    },
    series: [...buckets.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([start, bucket]) => ({
        start: new Date(start).toISOString(),
        costUsd: round6(bucket.costUsd),
        traceCount: bucket.traceCount,
        models: Object.fromEntries(
          [...bucket.models.entries()].map(([model, cost]) => [model, round6(cost)]),
        ),
      })),
  };
}
