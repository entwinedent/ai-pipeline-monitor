import type { Trace } from "@apm/shared";
import { describe, expect, it } from "vitest";
import { computeTimeseries } from "../../src/utils/timeseries";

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

describe("computeTimeseries", () => {
  const nowMs = Date.parse("2026-01-01T12:00:00.000Z");

  it("aggregates traces into ordered buckets", () => {
    const traces = [
      makeTrace({
        id: "a",
        createdAt: "2026-01-01T11:59:10.000Z",
        totalLatencyMs: 100,
        status: "ok",
        costUsd: 0.01,
        scores: { groundedness: 0.8, relevance: 0.8 },
      }),
      makeTrace({
        id: "b",
        createdAt: "2026-01-01T11:59:20.000Z",
        totalLatencyMs: 300,
        status: "error",
        costUsd: 0.02,
        scores: { groundedness: 0.4, relevance: 0.6 },
      }),
      makeTrace({
        id: "c",
        createdAt: "2026-01-01T11:58:30.000Z",
        totalLatencyMs: 200,
        status: "ok",
        costUsd: 0.01,
        scores: { groundedness: 1, relevance: 1 },
      }),
      makeTrace({
        id: "old",
        createdAt: "2026-01-01T11:00:00.000Z",
        totalLatencyMs: 999,
        status: "error",
        costUsd: 5,
        scores: { groundedness: 0, relevance: 0 },
      }),
    ];

    const series = computeTimeseries(traces, 15, 60, nowMs);

    expect(series.windowMinutes).toBe(15);
    expect(series.bucketSeconds).toBe(60);
    expect(series.buckets).toHaveLength(2);
    expect(series.buckets[0]!.start).toBe("2026-01-01T11:58:00.000Z");
    expect(series.buckets[1]!.start).toBe("2026-01-01T11:59:00.000Z");

    const second = series.buckets[1]!;
    expect(second.p95LatencyMs).toBeCloseTo(290, 5);
    expect(second.errorRate).toBe(0.5);
    expect(second.avgCostUsd).toBeCloseTo(0.015, 6);
    expect(second.avgQuality).toBeCloseTo(0.65, 6);
  });
});
