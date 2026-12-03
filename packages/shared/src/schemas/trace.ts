import * as z from "zod/mini";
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
  startOffsetMs: z.number().check(z.nonnegative()),
  durationMs: z.number().check(z.nonnegative()),
  status: statusSchema,
  costUsd: z.optional(z.number().check(z.nonnegative())),
  error: z.optional(z.string()),
});

export const traceSchema = z.object({
  id: z.string(),
  createdAt: z.iso.datetime(),
  model: z.string(),
  inputTokens: z.number().check(z.int(), z.nonnegative()),
  outputTokens: z.number().check(z.int(), z.nonnegative()),
  costUsd: z.number().check(z.nonnegative()),
  totalLatencyMs: z.number().check(z.nonnegative()),
  status: statusSchema,
  failedStage: z.optional(stageNameSchema),
  stages: z.array(stageSchema),
  scores: z.object({
    groundedness: z.number().check(z.minimum(0), z.maximum(1)),
    relevance: z.number().check(z.minimum(0), z.maximum(1)),
  }),
  guardrailFlagged: z.boolean(),
  guardrailReason: z.optional(guardrailReasonSchema),
  feedback: z.optional(z.enum(["up", "down"])),
});

export type Stage = z.infer<typeof stageSchema>;
export type Trace = z.infer<typeof traceSchema>;
export type GuardrailReason = z.infer<typeof guardrailReasonSchema>;
