import type { Trace } from "@apm/shared";
import { describe, expect, it } from "vitest";
import { computeWaterfall, MIN_WATERFALL_WIDTH_PCT } from "./waterfall";

function makeTrace(stages: Trace["stages"], totalLatencyMs = 1000): Trace {
  return {
    id: "trace_test",
    createdAt: "2026-01-01T00:00:00.000Z",
    model: "apm-mid",
    inputTokens: 100,
    outputTokens: 50,
    costUsd: 0.001,
    totalLatencyMs,
    status: "ok",
    stages,
    scores: { groundedness: 0.8, relevance: 0.8 },
    guardrailFlagged: false,
  };
}

describe("computeWaterfall", () => {
  it("returns left/width percentages for every stage in pipeline order", () => {
    const trace = makeTrace(
      [
        { name: "retrieve", startOffsetMs: 0, durationMs: 200, status: "ok" },
        { name: "rerank", startOffsetMs: 200, durationMs: 300, status: "ok" },
        { name: "generate", startOffsetMs: 500, durationMs: 400, status: "ok" },
        { name: "guardrail", startOffsetMs: 900, durationMs: 100, status: "ok" },
      ],
      1000,
    );
    const result = computeWaterfall(trace);
    expect(result.map((stage) => stage.name)).toEqual([
      "retrieve",
      "rerank",
      "generate",
      "guardrail",
    ]);
    expect(result[0]).toMatchObject({ ran: true, leftPct: 0, widthPct: 20, sharePct: 20 });
    expect(result[1]).toMatchObject({ leftPct: 20, widthPct: 30 });
    expect(result[3]).toMatchObject({ leftPct: 90, widthPct: 10 });
  });

  it("marks stages after a failure as not run", () => {
    const trace = makeTrace(
      [
        { name: "retrieve", startOffsetMs: 0, durationMs: 200, status: "ok" },
        {
          name: "rerank",
          startOffsetMs: 200,
          durationMs: 100,
          status: "error",
          error: "reranker timeout",
        },
      ],
      300,
    );
    const result = computeWaterfall(trace);
    expect(result[1]).toMatchObject({ ran: true, status: "error" });
    expect(result[2]).toMatchObject({ ran: false, status: "not-run" });
    expect(result[3]).toMatchObject({ ran: false, status: "not-run" });
  });

  it("gives tiny stages a minimum visible width", () => {
    const trace = makeTrace(
      [
        { name: "retrieve", startOffsetMs: 0, durationMs: 995, status: "ok" },
        { name: "rerank", startOffsetMs: 995, durationMs: 1, status: "ok" },
        { name: "generate", startOffsetMs: 996, durationMs: 2, status: "ok" },
        { name: "guardrail", startOffsetMs: 998, durationMs: 2, status: "ok" },
      ],
      1000,
    );
    const result = computeWaterfall(trace);
    const rerank = result[1]!;
    expect(rerank.widthPct).toBeCloseTo(MIN_WATERFALL_WIDTH_PCT);
    expect(rerank.sharePct).toBeCloseTo(0.1);
  });
});
