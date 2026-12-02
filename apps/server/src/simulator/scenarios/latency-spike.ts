import { scenarioEnvelope } from "./envelope";
import type { ScenarioDefinition } from "./types";

export const latencySpikeScenario: ScenarioDefinition = {
  name: "latency-spike",
  defaultDurationMs: 45_000,
  conditionsAt: (elapsedMs, durationMs) => {
    const envelope = scenarioEnvelope(elapsedMs, durationMs);
    return {
      stageLatencyMultipliers: {
        generate: 1 + 2 * envelope,
      },
    };
  },
};
