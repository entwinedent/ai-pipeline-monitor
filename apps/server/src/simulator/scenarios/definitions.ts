import type { ScenarioName } from "@apm/shared";
import { costDriftScenario } from "./cost-drift";
import { latencySpikeScenario } from "./latency-spike";
import { outageScenario } from "./outage";
import { qualityDropScenario } from "./quality-drop";
import type { ScenarioDefinition } from "./types";

export const SCENARIOS: Record<ScenarioName, ScenarioDefinition> = {
  "latency-spike": latencySpikeScenario,
  "cost-drift": costDriftScenario,
  "quality-drop": qualityDropScenario,
  outage: outageScenario,
};

export function getScenarioDefinition(name: ScenarioName): ScenarioDefinition {
  return SCENARIOS[name];
}
