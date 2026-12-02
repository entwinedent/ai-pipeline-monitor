import type { Rng } from "../random";
import type { ModelProfile } from "../models";
import type { ResolvedConditions } from "../types";

export type StageStatus = "ok" | "error" | "timeout";

export type StageOutput = {
  durationMs: number;
  status: StageStatus;
  error?: string;
  score?: number;
  flagged?: boolean;
};

export type StageContext = {
  rng: Rng;
  conditions: ResolvedConditions;
  model: ModelProfile;
  outputTokens: number;
};

export type StageGenerator = (ctx: StageContext) => StageOutput;
