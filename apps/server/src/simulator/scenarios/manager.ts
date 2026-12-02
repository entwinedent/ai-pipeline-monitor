import type { ScenarioName, StageName } from "@apm/shared";
import type { Clock } from "../clock";
import type { SimulatorConditions } from "../types";
import { getScenarioDefinition } from "./definitions";

export type ActiveScenarioInfo = {
  name: ScenarioName;
  startedAt: string;
  durationMs: number;
  elapsedMs: number;
  remainingMs: number;
};

type ActiveScenario = {
  name: ScenarioName;
  startedAtMs: number;
  durationMs: number;
};

export class ScenarioManager {
  private readonly activeScenarios = new Map<ScenarioName, ActiveScenario>();

  constructor(private readonly clock: Clock) {}

  start(name: ScenarioName, durationMs?: number): void {
    const definition = getScenarioDefinition(name);
    this.activeScenarios.set(name, {
      name,
      startedAtMs: this.clock.now(),
      durationMs: durationMs ?? definition.defaultDurationMs,
    });
  }

  stop(name: ScenarioName): boolean {
    return this.activeScenarios.delete(name);
  }

  active(): ActiveScenarioInfo[] {
    this.pruneExpired(this.clock.now());
    const now = this.clock.now();
    return [...this.activeScenarios.values()]
      .map((scenario) => {
        const elapsedMs = Math.max(0, now - scenario.startedAtMs);
        return {
          name: scenario.name,
          startedAt: new Date(scenario.startedAtMs).toISOString(),
          durationMs: scenario.durationMs,
          elapsedMs,
          remainingMs: Math.max(0, scenario.durationMs - elapsedMs),
        };
      })
      .sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  }

  conditionsAt(nowMs = this.clock.now()): SimulatorConditions {
    this.pruneExpired(nowMs);
    const merged: SimulatorConditions = {};

    for (const scenario of this.activeScenarios.values()) {
      const definition = getScenarioDefinition(scenario.name);
      const elapsedMs = Math.max(0, nowMs - scenario.startedAtMs);
      this.mergeInto(merged, definition.conditionsAt(elapsedMs, scenario.durationMs));
    }

    return merged;
  }

  private pruneExpired(nowMs: number): void {
    for (const [name, scenario] of this.activeScenarios) {
      if (nowMs - scenario.startedAtMs >= scenario.durationMs) {
        this.activeScenarios.delete(name);
      }
    }
  }

  private mergeInto(target: SimulatorConditions, source: SimulatorConditions): void {
    target.latencyMultiplier = (target.latencyMultiplier ?? 1) * (source.latencyMultiplier ?? 1);
    target.errorRateBoost = (target.errorRateBoost ?? 0) + (source.errorRateBoost ?? 0);
    target.qualityPenalty = (target.qualityPenalty ?? 0) + (source.qualityPenalty ?? 0);
    target.guardrailFlagBoost = (target.guardrailFlagBoost ?? 0) + (source.guardrailFlagBoost ?? 0);
    target.thumbsDownBoost = (target.thumbsDownBoost ?? 0) + (source.thumbsDownBoost ?? 0);
    target.outputTokenMultiplier =
      (target.outputTokenMultiplier ?? 1) * (source.outputTokenMultiplier ?? 1);

    if (source.stageLatencyMultipliers) {
      const record = (target.stageLatencyMultipliers ??= {});
      for (const [stage, value] of Object.entries(source.stageLatencyMultipliers)) {
        if (value === undefined) continue;
        const key = stage as StageName;
        record[key] = (record[key] ?? 1) * value;
      }
    }

    if (source.stageErrorRateBoosts) {
      const record = (target.stageErrorRateBoosts ??= {});
      for (const [stage, value] of Object.entries(source.stageErrorRateBoosts)) {
        if (value === undefined) continue;
        const key = stage as StageName;
        record[key] = (record[key] ?? 0) + value;
      }
    }

    if (source.modelWeightMultipliers) {
      const record = (target.modelWeightMultipliers ??= {});
      for (const [model, value] of Object.entries(source.modelWeightMultipliers)) {
        if (value === undefined) continue;
        record[model] = (record[model] ?? 1) * value;
      }
    }
  }
}
