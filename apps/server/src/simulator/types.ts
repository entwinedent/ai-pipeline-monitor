export type SimulatorConditions = {
  latencyMultiplier?: number;
  errorRateBoost?: number;
  qualityPenalty?: number;
};

export type ResolvedConditions = {
  latencyMultiplier: number;
  errorRateBoost: number;
  qualityPenalty: number;
};

export function resolveConditions(conditions?: SimulatorConditions): ResolvedConditions {
  return {
    latencyMultiplier: conditions?.latencyMultiplier ?? 1,
    errorRateBoost: conditions?.errorRateBoost ?? 0,
    qualityPenalty: conditions?.qualityPenalty ?? 0,
  };
}
