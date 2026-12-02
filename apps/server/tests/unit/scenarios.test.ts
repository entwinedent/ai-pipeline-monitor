import { describe, expect, it } from "vitest";
import { createManualClock } from "../../src/simulator/clock";
import { scenarioEnvelope } from "../../src/simulator/scenarios/envelope";
import { ScenarioManager } from "../../src/simulator/scenarios/manager";

describe("scenarioEnvelope", () => {
  it("ramps up, holds, and ramps down", () => {
    expect(scenarioEnvelope(0, 100)).toBe(0);
    expect(scenarioEnvelope(10, 100)).toBeCloseTo(0.5);
    expect(scenarioEnvelope(20, 100)).toBe(1);
    expect(scenarioEnvelope(50, 100)).toBe(1);
    expect(scenarioEnvelope(80, 100)).toBe(1);
    expect(scenarioEnvelope(90, 100)).toBeCloseTo(0.5);
    expect(scenarioEnvelope(100, 100)).toBe(0);
    expect(scenarioEnvelope(110, 100)).toBe(0);
  });
});

describe("ScenarioManager", () => {
  it("ramps latency-spike generate latency through the envelope", () => {
    const clock = createManualClock(0);
    const manager = new ScenarioManager(clock);
    manager.start("latency-spike", 1000);

    clock.set(0);
    expect(manager.conditionsAt().stageLatencyMultipliers?.generate).toBeCloseTo(1);
    clock.set(100);
    expect(manager.conditionsAt().stageLatencyMultipliers?.generate).toBeCloseTo(2);
    clock.set(200);
    expect(manager.conditionsAt().stageLatencyMultipliers?.generate).toBeCloseTo(3);
    clock.set(500);
    expect(manager.conditionsAt().stageLatencyMultipliers?.generate).toBeCloseTo(3);
    clock.set(900);
    expect(manager.conditionsAt().stageLatencyMultipliers?.generate).toBeCloseTo(2);
    clock.set(1000);
    expect(manager.conditionsAt().stageLatencyMultipliers?.generate).toBeUndefined();
  });

  it("merges active scenario conditions", () => {
    const clock = createManualClock(0);
    const manager = new ScenarioManager(clock);
    manager.start("latency-spike", 1000);
    manager.start("cost-drift", 1000);
    manager.start("quality-drop", 1000);
    manager.start("outage", 1000);
    clock.set(500);

    const conditions = manager.conditionsAt();

    expect(conditions.stageLatencyMultipliers?.generate).toBeCloseTo(3);
    expect(conditions.outputTokenMultiplier).toBeCloseTo(1.6);
    expect(conditions.modelWeightMultipliers?.["apm-large"]).toBeCloseTo(4);
    expect(conditions.qualityPenalty).toBeCloseTo(0.3);
    expect(conditions.guardrailFlagBoost).toBeCloseTo(0.25);
    expect(conditions.thumbsDownBoost).toBeCloseTo(0.3);
    expect(conditions.errorRateBoost).toBeCloseTo(0.12);
    expect(conditions.stageErrorRateBoosts?.retrieve).toBeCloseTo(1);
  });

  it("restarting an active scenario resets its clock", () => {
    const clock = createManualClock(0);
    const manager = new ScenarioManager(clock);
    manager.start("latency-spike", 1000);
    clock.set(500);
    expect(manager.conditionsAt().stageLatencyMultipliers?.generate).toBeCloseTo(3);

    manager.start("latency-spike", 1000);
    expect(manager.conditionsAt().stageLatencyMultipliers?.generate).toBeCloseTo(1);
    expect(manager.active()[0]?.elapsedMs).toBe(0);
  });

  it("expires scenarios after their duration", () => {
    const clock = createManualClock(0);
    const manager = new ScenarioManager(clock);
    manager.start("outage", 100);
    clock.set(150);

    expect(manager.active()).toEqual([]);
    expect(manager.conditionsAt().errorRateBoost ?? 0).toBe(0);
  });

  it("stop removes scenario conditions", () => {
    const clock = createManualClock(0);
    const manager = new ScenarioManager(clock);
    manager.start("quality-drop", 1000);
    clock.set(500);
    expect(manager.conditionsAt().qualityPenalty).toBeCloseTo(0.3);

    manager.stop("quality-drop");
    expect(manager.conditionsAt().qualityPenalty ?? 0).toBe(0);
  });
});
