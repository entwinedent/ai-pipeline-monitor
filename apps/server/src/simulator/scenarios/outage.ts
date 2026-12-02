import { scenarioEnvelope } from "./envelope";
import type { ScenarioDefinition } from "./types";

export const outageScenario: ScenarioDefinition = {
  name: "outage",
  defaultDurationMs: 30_000,
  conditionsAt: (elapsedMs, durationMs) => {
    const envelope = scenarioEnvelope(elapsedMs, durationMs);
    return {
      errorRateBoost: 0.12 * envelope,
      stageErrorRateBoosts: {
        retrieve: 1 * envelope,
      },
    };
  },
};
