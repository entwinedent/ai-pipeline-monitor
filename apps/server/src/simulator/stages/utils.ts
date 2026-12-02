import type { StageName } from "@apm/shared";
import { sampleLognormal } from "../random";
import type { StageContext, StageOutput } from "./types";

type BaseStageOptions = {
  stageName: StageName;
  baseMs: number;
  sigma: number;
  errorProb: number;
  timeoutProb: number;
  timeoutFactor?: number;
};

export function baseStage(ctx: StageContext, options: BaseStageOptions): StageOutput {
  const latencyScale = ctx.model.stageLatencyScale * ctx.conditions.latencyMultiplier;
  const durationMs =
    sampleLognormal(ctx.rng, Math.log(options.baseMs), options.sigma) * latencyScale;
  const timeoutProb = options.timeoutProb + ctx.conditions.errorRateBoost * 0.5;
  const errorProb = options.errorProb + ctx.conditions.errorRateBoost;
  const roll = ctx.rng();

  if (roll < timeoutProb) {
    return {
      durationMs: Math.max(1, durationMs * (options.timeoutFactor ?? 3)),
      status: "timeout",
      error: `${options.stageName} timed out`,
    };
  }

  if (roll < timeoutProb + errorProb) {
    return {
      durationMs: Math.max(1, durationMs * 0.6),
      status: "error",
      error: `${options.stageName} failed`,
    };
  }

  return {
    durationMs: Math.max(1, durationMs),
    status: "ok",
  };
}
