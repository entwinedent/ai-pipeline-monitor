import type { StageContext, StageOutput } from "./types";
import { baseStage } from "./utils";

export function generateGenerateStage(ctx: StageContext): StageOutput {
  return baseStage(ctx, {
    stageName: "generate",
    baseMs: 220 + ctx.outputTokens * 0.55,
    sigma: 0.38,
    errorProb: 0.015,
    timeoutProb: 0.01,
  });
}
