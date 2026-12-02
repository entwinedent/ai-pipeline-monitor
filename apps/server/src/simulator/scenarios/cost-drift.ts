import { scenarioEnvelope } from "./envelope";
import type { ScenarioDefinition } from "./types";

export const costDriftScenario: ScenarioDefinition = {
  name: "cost-drift",
  defaultDurationMs: 120_000,
  conditionsAt: (elapsedMs, durationMs) => {
    const envelope = scenarioEnvelope(elapsedMs, durationMs);
    return {
      outputTokenMultiplier: 1 + 0.6 * envelope,
      modelWeightMultipliers: {
        "apm-large": 1 + 3 * envelope,
      },
    };
  },
};
