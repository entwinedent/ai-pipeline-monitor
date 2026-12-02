import { scenarioEnvelope } from "./envelope";
import type { ScenarioDefinition } from "./types";

export const qualityDropScenario: ScenarioDefinition = {
  name: "quality-drop",
  defaultDurationMs: 60_000,
  conditionsAt: (elapsedMs, durationMs) => {
    const envelope = scenarioEnvelope(elapsedMs, durationMs);
    return {
      qualityPenalty: 0.3 * envelope,
      guardrailFlagBoost: 0.25 * envelope,
      thumbsDownBoost: 0.3 * envelope,
    };
  },
};
