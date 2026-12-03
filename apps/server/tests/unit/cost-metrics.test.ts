import type { Stage, Trace } from "@apm/shared";
import { describe, expect, it } from "vitest";
import { computeCostMetrics } from "../../src/metrics/cost";

function makeStage(name: Stage["name"], costUsd: number, status: Stage["status"] = "ok"): Stage {
  return { name, startOffsetMs: 0, durationMs: 10, status, costUsd };
}

function makeTrace(partial: Partial<Trace> & Pick<Trace, "id" | "createdAt">): Trace {
  return {
    model: "apm-mid",
    inputTokens: 100,
    outputTokens: 50,
    costUsd: 0.001,
    totalLatencyMs: 200,
    status: "ok",
    stages: [makeStage("retrieve", 0.00002), makeStage("generate", 0.0009)],
    scores: { groundedness: 0.9, relevance: 0.9 },
    guardrailFlagged: false,
    ...partial,
  };
}

const NOW = Date.parse("2026-01-01T12:00:00.000Z");
const INSIDE = "2026-01-01T11:55:00.000Z";
const OUTSIDE = "2026-01-01T10:00:00.000Z";

describe("computeCostMetrics", () => {
  it("returns zeroed totals for an empty window", () => {
    const result = computeCostMetrics([], 60, 60, NOW);
    expect(result.totals.traceCount).toBe(0);
    expect(result.totals.totalCostUsd).toBe(0);
    expect(result.models).toEqual([]);
    expect(result.errors.traceCount).toBe(0);
    expect(result.series).toEqual([]);
  });

  it("excludes traces outside the window", () => {
    const result = computeCostMetrics(
      [
        makeTrace({ id: "in", createdAt: INSIDE, costUsd: 0.002 }),
        makeTrace({ id: "out", createdAt: OUTSIDE, costUsd: 0.5 }),
      ],
      60,
      60,
      NOW,
    );
    expect(result.totals.traceCount).toBe(1);
    expect(result.totals.totalCostUsd).toBe(0.002);
  });

  it("aggregates totals, percentiles, models, stages, and series", () => {
    const traces = [
      makeTrace({
        id: "a",
        createdAt: INSIDE,
        model: "apm-small",
        costUsd: 0.001,
        inputTokens: 100,
        outputTokens: 50,
        guardrailFlagged: true,
      }),
      makeTrace({
        id: "b",
        createdAt: INSIDE,
        model: "apm-large",
        costUsd: 0.01,
        inputTokens: 500,
        outputTokens: 200,
      }),
      makeTrace({
        id: "c",
        createdAt: INSIDE,
        model: "apm-small",
        costUsd: 0.002,
        status: "timeout",
        failedStage: "generate",
        stages: [makeStage("generate", 0.002, "timeout")],
      }),
    ];
    const result = computeCostMetrics(traces, 60, 60, NOW);

    expect(result.totals.traceCount).toBe(3);
    expect(result.totals.totalCostUsd).toBeCloseTo(0.013, 6);
    expect(result.totals.avgCostUsd).toBeCloseTo(0.013 / 3, 6);
    expect(result.totals.p50CostUsd).toBeGreaterThan(0);
    expect(result.totals.flaggedCostUsd).toBeCloseTo(0.001, 6);

    const small = result.models.find((m) => m.model === "apm-small");
    const large = result.models.find((m) => m.model === "apm-large");
    expect(small?.traceCount).toBe(2);
    expect(small?.costUsd).toBeCloseTo(0.003, 6);
    expect(large?.costUsd).toBeCloseTo(0.01, 6);
    expect(result.models[0]?.model).toBe("apm-large"); // sorted by cost desc

    const generate = result.stages.find((s) => s.stage === "generate");
    const retrieve = result.stages.find((s) => s.stage === "retrieve");
    expect(generate?.traceCount).toBe(3);
    expect(generate?.costUsd).toBeCloseTo(0.0009 + 0.0009 + 0.002, 6);
    expect(retrieve?.traceCount).toBe(2); // the timeout trace only ran generate

    expect(result.errors.traceCount).toBe(1);
    expect(result.errors.costUsd).toBeCloseTo(0.002, 6);
    expect(result.errors.byStatus[0]).toMatchObject({ status: "timeout", traceCount: 1 });
    expect(result.errors.byFailedStage[0]).toMatchObject({ stage: "generate", traceCount: 1 });

    expect(result.series).toHaveLength(1);
    expect(result.series[0]?.costUsd).toBeCloseTo(0.013, 6);
    expect(result.series[0]?.models["apm-small"]).toBeCloseTo(0.003, 6);
  });
});
