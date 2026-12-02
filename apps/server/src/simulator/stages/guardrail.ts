import type { StageContext, StageOutput } from "./types";
import { baseStage } from "./utils";

export function generateGuardrailStage(ctx: StageContext): StageOutput {
  const result = baseStage(ctx, {
    stageName: "guardrail",
    baseMs: 90,
    sigma: 0.35,
    errorProb: 0.005,
    timeoutProb: 0.003,
  });

  if (result.status === "ok") {
    result.flagged = ctx.rng() < Math.min(1, 0.08 + ctx.conditions.guardrailFlagBoost);
  }

  return result;
}
