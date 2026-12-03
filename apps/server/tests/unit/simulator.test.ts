import { STAGE_NAMES } from "@apm/shared";
import { describe, expect, it } from "vitest";
import { createManualClock } from "../../src/simulator/clock";
import { createTraceGenerator } from "../../src/simulator/generator";
import { getModelProfile } from "../../src/simulator/models";

describe("TraceGenerator", () => {
  it("produces identical traces for the same seed", () => {
    const make = () =>
      createTraceGenerator({ clock: createManualClock(0), seed: 42, modelId: "apm-mid" });
    const first = make();
    const second = make();

    expect([first.nextTrace(), first.nextTrace()]).toEqual([
      second.nextTrace(),
      second.nextTrace(),
    ]);
  });

  it("emits all stages for a healthy trace", () => {
    const generator = createTraceGenerator({
      clock: createManualClock(0),
      seed: 42,
      modelId: "apm-mid",
    });
    const trace = generator.nextTrace();

    expect(trace.status).toBe("ok");
    expect(trace.stages.map((stage) => stage.name)).toEqual([...STAGE_NAMES]);
    expect(trace.failedStage).toBeUndefined();
  });

  it("stops later stages after a timeout", () => {
    const generator = createTraceGenerator({
      clock: createManualClock(0),
      seed: 1,
      modelId: "apm-mid",
      conditions: { errorRateBoost: 2 },
    });
    const trace = generator.nextTrace();

    expect(trace.status).toBe("timeout");
    expect(trace.failedStage).toBe("retrieve");
    expect(trace.stages).toHaveLength(1);
    expect(trace.stages[0]?.name).toBe("retrieve");
  });

  it("prices cost from the model token rates plus stage infra fees", () => {
    const generator = createTraceGenerator({
      clock: createManualClock(0),
      seed: 7,
      modelId: "apm-large",
    });
    const trace = generator.nextTrace();
    const profile = getModelProfile(trace.model);
    const tokenCost =
      trace.inputTokens * profile.inputUsdPerToken + trace.outputTokens * profile.outputUsdPerToken;

    // trace.costUsd reconciles with the sum of per-stage costs, and the
    // generate stage carries the full token spend.
    const stageSum = trace.stages.reduce((sum, stage) => sum + (stage.costUsd ?? 0), 0);
    expect(trace.costUsd).toBeCloseTo(stageSum, 6);
    const generate = trace.stages.find((stage) => stage.name === "generate");
    if (generate) {
      expect(generate.costUsd).toBeCloseTo(tokenCost, 6);
    }
    expect(trace.scores.groundedness).toBeGreaterThanOrEqual(0);
    expect(trace.scores.groundedness).toBeLessThanOrEqual(1);
    expect(trace.scores.relevance).toBeGreaterThanOrEqual(0);
    expect(trace.scores.relevance).toBeLessThanOrEqual(1);
  });
});
