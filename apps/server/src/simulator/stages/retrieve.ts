import { clamp01 } from "../random";
import type { StageContext, StageOutput } from "./types";
import { baseStage } from "./utils";

export function generateRetrieveStage(ctx: StageContext): StageOutput {
  const result = baseStage(ctx, {
    stageName: "retrieve",
    baseMs: 180,
    sigma: 0.45,
    errorProb: 0.012,
    timeoutProb: 0.006,
  });

  const score = clamp01(0.66 + ctx.rng() * 0.28);
  result.score = result.status === "ok" ? score : clamp01(score * 0.45);
  return result;
}
