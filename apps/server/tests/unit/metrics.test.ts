import type { Trace } from "@apm/shared";
import { describe, expect, it } from "vitest";
import { computeMetricsSummary } from "../../src/utils/metrics";

function makeTrace(
  partial: Partial<Trace> &
    Pick<Trace, "id" | "createdAt" | "totalLatencyMs" | "status" | "costUsd" | "scores">,
): Trace {
  return {
    model: "apm-mid",
    inputTokens: 100,
    outputTokens: 50,
    stages: [],
    guardrailFlagged: false,
    ...partial,
  };
}

describe("computeMetricsSummary", () => {
  const nowMs = Date.parse("2026-01-01T12:00:00.000Z");

  it("computes windowed aggregates and percentiles", () => {
    const traces = [
      makeTrace({
        id: "in-ok",
        createdAt: "2026-01-01T11:30:00.000Z",
        totalLatencyMs: 100,
        status: "ok",
        costUsd: 0.01,
        scores: { groundedness: 0.8, relevance: 0.9 },
      }),
      makeTrace({
        id: "in-timeout",
        createdAt: "2026-01-01T11:45:00.000Z",
        totalLatencyMs: 300,
        status: "timeout",
        costUsd: 0.02,
        scores: { groundedness: 0.4, relevance: 0.5 },
      }),
      makeTrace({
        id: "out-old",
        createdAt: "2026-01-01T10:30:00.000Z",
        totalLatencyMs: 999,
        status: "error",
        costUsd: 5,
        scores: { groundedness: 0.1, relevance: 0.1 },
      }),
    ];

    const summary = computeMetricsSummary(traces, 60, nowMs);

    expect(summary.windowMinutes).toBe(60);
    expect(summary.traceCount).toBe(2);
    expect(summary.errorRate).toBe(0.5);
    expect(summary.p50LatencyMs).toBe(200);
    expect(summary.p95LatencyMs).toBe(290);
    expect(summary.p99LatencyMs).toBe(298);
    expect(summary.totalCostUsd).toBeCloseTo(0.03, 6);
    expect(summary.avgGroundedness).toBeCloseTo(0.6, 6);
    expect(summary.avgRelevance).toBeCloseTo(0.7, 6);
  });

  it("returns zeros when the window is empty", () => {
    const traces = [
      makeTrace({
        id: "out-old",
        createdAt: "2026-01-01T10:30:00.000Z",
        totalLatencyMs: 999,
        status: "error",
        costUsd: 5,
        scores: { groundedness: 0.1, relevance: 0.1 },
      }),
    ];

    const summary = computeMetricsSummary(traces, 60, nowMs);

    expect(summary.traceCount).toBe(0);
    expect(summary.errorRate).toBe(0);
    expect(summary.p50LatencyMs).toBe(0);
    expect(summary.totalCostUsd).toBe(0);
    expect(summary.avgGroundedness).toBe(0);
    expect(summary.avgRelevance).toBe(0);
  });
});
