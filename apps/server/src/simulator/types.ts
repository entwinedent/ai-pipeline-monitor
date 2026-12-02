import type { StageName } from "@apm/shared";

export type SimulatorConditions = {
  latencyMultiplier?: number;
  stageLatencyMultipliers?: Partial<Record<StageName, number>>;
  errorRateBoost?: number;
  stageErrorRateBoosts?: Partial<Record<StageName, number>>;
  qualityPenalty?: number;
  guardrailFlagBoost?: number;
  thumbsDownBoost?: number;
  outputTokenMultiplier?: number;
  modelWeightMultipliers?: Partial<Record<string, number>>;
};

export type ConditionsSource = SimulatorConditions | (() => SimulatorConditions | undefined);

export type ResolvedConditions = {
  latencyMultiplier: number;
  stageLatencyMultipliers: Partial<Record<StageName, number>>;
  errorRateBoost: number;
  stageErrorRateBoosts: Partial<Record<StageName, number>>;
  qualityPenalty: number;
  guardrailFlagBoost: number;
  thumbsDownBoost: number;
  outputTokenMultiplier: number;
  modelWeightMultipliers: Partial<Record<string, number>>;
};

export function resolveConditions(conditions?: SimulatorConditions): ResolvedConditions {
  return {
    latencyMultiplier: conditions?.latencyMultiplier ?? 1,
    stageLatencyMultipliers: conditions?.stageLatencyMultipliers ?? {},
    errorRateBoost: conditions?.errorRateBoost ?? 0,
    stageErrorRateBoosts: conditions?.stageErrorRateBoosts ?? {},
    qualityPenalty: conditions?.qualityPenalty ?? 0,
    guardrailFlagBoost: conditions?.guardrailFlagBoost ?? 0,
    thumbsDownBoost: conditions?.thumbsDownBoost ?? 0,
    outputTokenMultiplier: conditions?.outputTokenMultiplier ?? 1,
    modelWeightMultipliers: conditions?.modelWeightMultipliers ?? {},
  };
}
