import { z } from "zod";
import { STAGE_NAMES } from "../constants/stages";

export const stageNameSchema = z.enum(STAGE_NAMES);
export const statusSchema = z.enum(["ok", "error", "timeout"]);
export const guardrailReasonSchema = z.enum([
  "pii",
  "toxicity",
  "ungrounded",
  "off-topic",
  "prompt-injection",
]);

export const stageSchema = z.object({
  name: stageNameSchema,
  startOffsetMs: z.number().nonnegative(),
  durationMs: z.number().nonnegative(),
  status: statusSchema,
  error: z.string().optional(),
});

export const traceSchema = z.object({
  id: z.string(),
  createdAt: z.string().datetime(),
  model: z.string(),
  inputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  costUsd: z.number().nonnegative(),
  totalLatencyMs: z.number().nonnegative(),
  status: statusSchema,
  failedStage: stageNameSchema.optional(),
  stages: z.array(stageSchema),
  scores: z.object({
    groundedness: z.number().min(0).max(1),
    relevance: z.number().min(0).max(1),
  }),
  guardrailFlagged: z.boolean(),
  guardrailReason: guardrailReasonSchema.optional(),
  feedback: z.enum(["up", "down"]).optional(),
});

export type Stage = z.infer<typeof stageSchema>;
export type Trace = z.infer<typeof traceSchema>;
export type GuardrailReason = z.infer<typeof guardrailReasonSchema>;
