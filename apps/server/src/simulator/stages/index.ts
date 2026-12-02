import type { StageName } from "@apm/shared";
import { generateGenerateStage } from "./generate";
import { generateGuardrailStage } from "./guardrail";
import { generateRerankStage } from "./rerank";
import { generateRetrieveStage } from "./retrieve";
import type { StageGenerator } from "./types";

export * from "./types";

export const STAGE_GENERATORS: Record<StageName, StageGenerator> = {
  retrieve: generateRetrieveStage,
  rerank: generateRerankStage,
  generate: generateGenerateStage,
  guardrail: generateGuardrailStage,
};
