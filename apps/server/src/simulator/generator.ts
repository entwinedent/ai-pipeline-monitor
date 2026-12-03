import {
  STAGE_NAMES,
  type GuardrailReason,
  type Stage,
  type StageName,
  type Trace,
} from "@apm/shared";
import type { Clock } from "./clock";
import { getModelProfile, pickModelProfile, type ModelProfile } from "./models";
import { clamp01, createRng, sampleLognormal, type Rng } from "./random";
import { STAGE_GENERATORS } from "./stages";
import { resolveConditions, type ConditionsSource, type SimulatorConditions } from "./types";

export type TraceGeneratorOptions = {
  clock: Clock;
  seed?: number;
  modelId?: string;
  conditions?: ConditionsSource;
};

function clampInt(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

// Rate card for non-LLM stages: fixed per-invocation infra fees. The
// `generate` stage is the only LLM call and owns 100% of token spend;
// retrieve/rerank/guardrail bill a small deterministic infra fee each.
// See docs/adr/0009-cost-allocation.md.
const STAGE_INFRA_COST_USD: Partial<Record<StageName, number>> = {
  retrieve: 0.00002,
  rerank: 0.00004,
  guardrail: 0.00006,
};

const GUARDRAIL_REASON_WEIGHTS: Record<GuardrailReason, number> = {
  pii: 0.2,
  toxicity: 0.15,
  ungrounded: 0.2,
  "off-topic": 0.25,
  "prompt-injection": 0.2,
};

function pickGuardrailReason(rng: Rng, groundedness: number): GuardrailReason {
  const weights: Record<GuardrailReason, number> = {
    ...GUARDRAIL_REASON_WEIGHTS,
    ungrounded: GUARDRAIL_REASON_WEIGHTS.ungrounded + (1 - groundedness) * 0.5,
  };
  const total = Object.values(weights).reduce((sum, weight) => sum + weight, 0);
  let roll = rng() * total;
  for (const reason of Object.keys(weights) as GuardrailReason[]) {
    roll -= weights[reason];
    if (roll <= 0) {
      return reason;
    }
  }
  return "off-topic";
}

export class TraceGenerator {
  private readonly rng: Rng;
  private readonly clock: Clock;
  private readonly conditionsSource: () => SimulatorConditions | undefined;
  private readonly fixedModel: ModelProfile | undefined;
  private traceCounter = 0;

  constructor(options: TraceGeneratorOptions) {
    this.rng = createRng(options.seed ?? 1);
    this.clock = options.clock;
    const conditionsOption = options.conditions;
    if (typeof conditionsOption === "function") {
      this.conditionsSource = conditionsOption;
    } else {
      this.conditionsSource = () => conditionsOption;
    }
    this.fixedModel = options.modelId ? getModelProfile(options.modelId) : undefined;
  }

  nextTrace(): Trace {
    const conditions = resolveConditions(this.conditionsSource());
    const model = this.fixedModel ?? pickModelProfile(this.rng, conditions.modelWeightMultipliers);
    const inputTokens = clampInt(sampleLognormal(this.rng, Math.log(1200), 0.5), 50, 8000);
    const outputTokens = clampInt(
      sampleLognormal(this.rng, Math.log(350), 0.45) * conditions.outputTokenMultiplier,
      20,
      model.maxOutputTokens,
    );
    const tokenCostUsd =
      inputTokens * model.inputUsdPerToken + outputTokens * model.outputUsdPerToken;

    const stages: Stage[] = [];
    let offsetMs = 0;
    let failedStage: StageName | undefined;
    let status: Trace["status"] = "ok";
    let retrieveScore = 0.35;
    let rerankScore = 0.35;
    let guardrailFlagged = false;

    for (const stageName of STAGE_NAMES) {
      const output = STAGE_GENERATORS[stageName]({
        rng: this.rng,
        conditions,
        model,
        outputTokens,
      });
      const durationMs = Math.max(1, Math.round(output.durationMs));
      const stageCostUsd =
        stageName === "generate" ? tokenCostUsd : (STAGE_INFRA_COST_USD[stageName] ?? 0);
      const stage: Stage = {
        name: stageName,
        startOffsetMs: Math.round(offsetMs),
        durationMs,
        status: output.status,
        costUsd: Number(stageCostUsd.toFixed(6)),
        ...(output.error ? { error: output.error } : {}),
      };
      stages.push(stage);
      offsetMs += durationMs;

      if (output.score !== undefined) {
        if (stageName === "retrieve") retrieveScore = output.score;
        if (stageName === "rerank") rerankScore = output.score;
      }
      if (stageName === "guardrail") {
        guardrailFlagged = output.flagged ?? false;
      }

      if (output.status !== "ok") {
        failedStage = stageName;
        status = output.status === "timeout" ? "timeout" : "error";
        break;
      }
    }

    const groundedness = clamp01(
      0.42 +
        retrieveScore * 0.42 +
        model.qualityBias -
        conditions.qualityPenalty +
        this.rng() * 0.06,
    );
    const relevance = clamp01(
      0.48 +
        rerankScore * 0.38 +
        model.qualityBias * 0.5 -
        conditions.qualityPenalty +
        this.rng() * 0.06,
    );
    const feedback = this.rng() < Math.min(1, 0.12 + conditions.thumbsDownBoost) ? "down" : "up";
    const guardrailReason = guardrailFlagged
      ? pickGuardrailReason(this.rng, groundedness)
      : undefined;

    const id = `trace_${this.traceCounter.toString().padStart(4, "0")}_${Math.floor(
      this.rng() * 0xffffffff,
    ).toString(36)}`;
    this.traceCounter += 1;

    const costUsd = Number(stages.reduce((sum, stage) => sum + (stage.costUsd ?? 0), 0).toFixed(6));

    return {
      id,
      createdAt: new Date(this.clock.now()).toISOString(),
      model: model.id,
      inputTokens,
      outputTokens,
      costUsd,
      totalLatencyMs: Math.round(offsetMs),
      status,
      ...(failedStage ? { failedStage } : {}),
      stages,
      scores: {
        groundedness,
        relevance,
      },
      guardrailFlagged,
      ...(guardrailReason ? { guardrailReason } : {}),
      feedback,
    };
  }
}

export function createTraceGenerator(options: TraceGeneratorOptions): TraceGenerator {
  return new TraceGenerator(options);
}
