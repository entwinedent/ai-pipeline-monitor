import type { ScenarioName } from "@apm/shared";
import type { SimulatorConditions } from "../types";

export type ScenarioConditionsAt = (elapsedMs: number, durationMs: number) => SimulatorConditions;

export type ScenarioDefinition = {
  name: ScenarioName;
  defaultDurationMs: number;
  conditionsAt: ScenarioConditionsAt;
};
