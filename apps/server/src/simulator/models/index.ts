import type { Rng } from "../random";

export type ModelProfile = {
  id: string;
  name: string;
  stageLatencyScale: number;
  inputUsdPerToken: number;
  outputUsdPerToken: number;
  qualityBias: number;
  maxOutputTokens: number;
  weight: number;
};

export const MODEL_PROFILES: readonly ModelProfile[] = [
  {
    id: "apm-small",
    name: "Apm Small",
    stageLatencyScale: 0.75,
    inputUsdPerToken: 0.00000015,
    outputUsdPerToken: 0.0000006,
    qualityBias: -0.04,
    maxOutputTokens: 800,
    weight: 0.5,
  },
  {
    id: "apm-mid",
    name: "Apm Mid",
    stageLatencyScale: 1,
    inputUsdPerToken: 0.00000075,
    outputUsdPerToken: 0.000003,
    qualityBias: 0,
    maxOutputTokens: 1600,
    weight: 0.35,
  },
  {
    id: "apm-large",
    name: "Apm Large",
    stageLatencyScale: 1.6,
    inputUsdPerToken: 0.000003,
    outputUsdPerToken: 0.000015,
    qualityBias: 0.05,
    maxOutputTokens: 3200,
    weight: 0.15,
  },
];

export function getModelProfile(id: string): ModelProfile {
  const profile = MODEL_PROFILES.find((model) => model.id === id);
  if (!profile) {
    throw new Error(`Unknown model profile: ${id}`);
  }
  return profile;
}

export function pickModelProfile(
  rng: Rng,
  modelWeightMultipliers?: Partial<Record<string, number>>,
): ModelProfile {
  const totalWeight = MODEL_PROFILES.reduce(
    (sum, model) => sum + model.weight * (modelWeightMultipliers?.[model.id] ?? 1),
    0,
  );
  let roll = rng() * totalWeight;

  for (const model of MODEL_PROFILES) {
    roll -= model.weight * (modelWeightMultipliers?.[model.id] ?? 1);
    if (roll <= 0) {
      return model;
    }
  }

  return MODEL_PROFILES[MODEL_PROFILES.length - 1]!;
}
