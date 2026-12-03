import type { Trace } from "@apm/shared";
import { describe, expect, it } from "vitest";
import { computeQualityMetrics } from "../../src/metrics/quality";

function makeTrace(
  partial: Partial<Trace> &
    Pick<Trace, "id" | "createdAt" | "scores">,
): Trace {
  return {
    model: "apm-mid",
    inputTokens: 100,
    outputTokens: 50,
    costUsd: 0.001,
    totalLatencyMs: 200,
    status: "ok",
    stages: [],
    guardrailFlagged: false,
    ...partial,
  };
}

const NOW = Date.parse("2026-01-01T12:00:00.000Z");
const INSIDE = "2026-01-01T11:55:00.000Z";
const OUTSIDE = "2026-01-01T10:00:00.000Z";

describe("computeQualityMetrics", () => {
  it("returns zeroed totals for an empty window", () => {
    const result = computeQualityMetrics([], 60, 60, NOW);
    expect(result.totals).toEqual({
      traceCount: 0,
      flaggedCount: 0,
      flagRate: 0,
      thumbsDownCount: 0,
      lowQualityCount: 0,
    });
    expect(result.reasons).toEqual([]);
    expect(result.models).toEqual([]);
    expect(result.series).toEqual([]);
    expect(result.histogram.groundedness).toHaveLength(10);
    expect(result.histogram.relevance).toHaveLength(10);
  });

  it("excludes traces outside the window", () => {
    const traces = [
      makeTrace({
        id: "in",
        createdAt: INSIDE,
        scores: { groundedness: 0.9, relevance: 0.9 },
      }),
      makeTrace({
        id: "out",
        createdAt: OUTSIDE,
        scores: { groundedness: 0.9, relevance: 0.9 },
        guardrailFlagged: true,
        guardrailReason: "pii",
      }),
    ];
    const result = computeQualityMetrics(traces, 60, 60, NOW);
    expect(result.totals.traceCount).toBe(1);
    expect(result.totals.flaggedCount).toBe(0);
  });

  it("counts every flagged trace when all are flagged", () => {
    const traces = Array.from({ length: 4 }, (_, index) =>
      makeTrace({
        id: `t${index}`,
        createdAt: INSIDE,
        scores: { groundedness: 0.9 - index * 0.15, relevance: 0.8 },
        guardrailFlagged: true,
        guardrailReason: index % 2 === 0 ? "pii" : "toxicity",
        feedback: index === 0 ? "down" : "up",
      }),
    );
    const result = computeQualityMetrics(traces, 60, 60, NOW);
    expect(result.totals.flaggedCount).toBe(4);
    expect(result.totals.flagRate).toBe(1);
    expect(result.totals.thumbsDownCount).toBe(1);
    expect(result.totals.lowQualityCount).toBe(1);
    const reasonTotal = result.reasons.reduce((sum, entry) => sum + entry.count, 0);
    expect(reasonTotal).toBe(result.totals.flaggedCount);
    expect(result.reasons.find((entry) => entry.reason === "pii")?.count).toBe(2);
  });

  it("handles a window with no flagged traces", () => {
    const traces = Array.from({ length: 3 }, (_, index) =>
      makeTrace({
        id: `t${index}`,
        createdAt: INSIDE,
        scores: { groundedness: 0.9, relevance: 0.9 },
      }),
    );
    const result = computeQualityMetrics(traces, 60, 60, NOW);
    expect(result.totals.flaggedCount).toBe(0);
    expect(result.totals.flagRate).toBe(0);
    expect(result.reasons).toEqual([]);
    expect(result.models[0]?.flagRate).toBe(0);
  });

  it("sums reason counts to the flagged total and buckets the series", () => {
    const traces = [
      makeTrace({
        id: "a",
        createdAt: "2026-01-01T11:59:10.000Z",
        model: "apm-large",
        scores: { groundedness: 0.3, relevance: 0.4 },
        guardrailFlagged: true,
        guardrailReason: "ungrounded",
      }),
      makeTrace({
        id: "b",
        createdAt: "2026-01-01T11:59:50.000Z",
        model: "apm-large",
        scores: { groundedness: 0.95, relevance: 0.9 },
        guardrailFlagged: true,
        guardrailReason: "prompt-injection",
      }),
      makeTrace({
        id: "c",
        createdAt: "2026-01-01T11:58:00.000Z",
        model: "apm-small",
        scores: { groundedness: 0.7, relevance: 0.7 },
      }),
    ];
    const result = computeQualityMetrics(traces, 60, 60, NOW);
    const reasonTotal = result.reasons.reduce((sum, entry) => sum + entry.count, 0);
    expect(reasonTotal).toBe(result.totals.flaggedCount);
    expect(result.models).toHaveLength(2);
    expect(result.series.length).toBeGreaterThan(0);
    const seriesTotal = result.series.reduce((sum, bucket) => sum + bucket.traceCount, 0);
    expect(seriesTotal).toBe(result.totals.traceCount);
    expect(result.histogram.groundedness.reduce((a, b) => a + b, 0)).toBe(3);
  });
});
