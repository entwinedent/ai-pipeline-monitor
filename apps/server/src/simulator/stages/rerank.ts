import { clamp01 } from "../random";
import type { StageContext, StageOutput } from "./types";
import { baseStage } from "./utils";

export function generateRerankStage(ctx: StageContext): StageOutput {
  const result = baseStage(ctx, {
    stageName: "rerank",
    baseMs: 120,
    sigma: 0.4,
    errorProb: 0.008,
    timeoutProb: 0.004,
  });

  const score = clamp01(0.6 + ctx.rng() * 0.32);
  result.score = result.status === "ok" ? score : clamp01(score * 0.5);
  return result;
}
