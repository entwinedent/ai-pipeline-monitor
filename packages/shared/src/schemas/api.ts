import * as z from "zod/mini";
import { guardrailReasonSchema, statusSchema, stageNameSchema, traceSchema } from "./trace";

export const traceSortBySchema = z.enum([
  "time",
  "model",
  "status",
  "latency",
  "tokens",
  "cost",
  "groundedness",
  "relevance",
]);

export const traceSortDirSchema = z.enum(["asc", "desc"]);

export const traceListQuerySchema = z.object({
  status: z.optional(statusSchema),
  model: z.optional(z.string()),
  failedStage: z.optional(stageNameSchema),
  minLatencyMs: z.optional(z.coerce.number().check(z.nonnegative())),
  guardrailFlagged: z.optional(
    z.pipe(
      z.enum(["true", "false"]),
      z.transform((value) => value === "true"),
    ),
  ),
  guardrailReason: z.optional(guardrailReasonSchema),
  from: z.optional(z.iso.datetime()),
  to: z.optional(z.iso.datetime()),
  sortBy: z.prefault(traceSortBySchema, "time"),
  sortDir: z.prefault(traceSortDirSchema, "desc"),
  limit: z.prefault(z.coerce.number().check(z.int(), z.minimum(1), z.maximum(200)), 50),
  cursor: z.optional(z.string()),
});

export const traceListResponseSchema = z.object({
  items: z.array(traceSchema),
  nextCursor: z.nullable(z.string()),
  total: z.number().check(z.int(), z.nonnegative()),
});

export const metricsSummarySchema = z.object({
  windowMinutes: z.number().check(z.positive()),
  traceCount: z.number().check(z.int(), z.nonnegative()),
  errorRate: z.number().check(z.minimum(0), z.maximum(1)),
  p50LatencyMs: z.number().check(z.nonnegative()),
  p95LatencyMs: z.number().check(z.nonnegative()),
  p99LatencyMs: z.number().check(z.nonnegative()),
  totalCostUsd: z.number().check(z.nonnegative()),
  avgGroundedness: z.number().check(z.minimum(0), z.maximum(1)),
  avgRelevance: z.number().check(z.minimum(0), z.maximum(1)),
});

export const qualityTotalsSchema = z.object({
  traceCount: z.number().check(z.int(), z.nonnegative()),
  flaggedCount: z.number().check(z.int(), z.nonnegative()),
  flagRate: z.number().check(z.minimum(0), z.maximum(1)),
  thumbsDownCount: z.number().check(z.int(), z.nonnegative()),
  lowQualityCount: z.number().check(z.int(), z.nonnegative()),
});

export const qualityReasonCountSchema = z.object({
  reason: guardrailReasonSchema,
  count: z.number().check(z.int(), z.nonnegative()),
});

export const qualityModelBreakdownSchema = z.object({
  model: z.string(),
  traces: z.number().check(z.int(), z.nonnegative()),
  flagRate: z.number().check(z.minimum(0), z.maximum(1)),
  avgGroundedness: z.number().check(z.minimum(0), z.maximum(1)),
  avgRelevance: z.number().check(z.minimum(0), z.maximum(1)),
});

export const qualityBucketSchema = z.object({
  start: z.iso.datetime(),
  traceCount: z.number().check(z.int(), z.nonnegative()),
  flaggedCount: z.number().check(z.int(), z.nonnegative()),
  flagRate: z.number().check(z.minimum(0), z.maximum(1)),
  avgGroundedness: z.number().check(z.minimum(0), z.maximum(1)),
  avgRelevance: z.number().check(z.minimum(0), z.maximum(1)),
});

export const qualityHistogramSchema = z.object({
  groundedness: z.array(z.number().check(z.int(), z.nonnegative())).check(z.length(10)),
  relevance: z.array(z.number().check(z.int(), z.nonnegative())).check(z.length(10)),
});

export const qualityMetricsResponseSchema = z.object({
  windowMinutes: z.number().check(z.positive()),
  bucketSeconds: z.number().check(z.int(), z.positive()),
  totals: qualityTotalsSchema,
  reasons: z.array(qualityReasonCountSchema),
  models: z.array(qualityModelBreakdownSchema),
  series: z.array(qualityBucketSchema),
  histogram: qualityHistogramSchema,
});

export const costBucketSchema = z.object({
  start: z.iso.datetime(),
  costUsd: z.number().check(z.nonnegative()),
  traceCount: z.number().check(z.int(), z.nonnegative()),
  models: z.record(z.string(), z.number().check(z.nonnegative())),
});

export const costModelBreakdownSchema = z.object({
  model: z.string(),
  costUsd: z.number().check(z.nonnegative()),
  traceCount: z.number().check(z.int(), z.nonnegative()),
  sharePct: z.number().check(z.minimum(0), z.maximum(1)),
  avgCostUsd: z.number().check(z.nonnegative()),
  inputTokens: z.number().check(z.int(), z.nonnegative()),
  outputTokens: z.number().check(z.int(), z.nonnegative()),
});

export const costStageBreakdownSchema = z.object({
  stage: stageNameSchema,
  costUsd: z.number().check(z.nonnegative()),
  traceCount: z.number().check(z.int(), z.nonnegative()),
  sharePct: z.number().check(z.minimum(0), z.maximum(1)),
});

export const costStatusBreakdownSchema = z.object({
  status: statusSchema,
  traceCount: z.number().check(z.int(), z.nonnegative()),
  costUsd: z.number().check(z.nonnegative()),
});

export const costStageFailureSchema = z.object({
  stage: z.nullable(stageNameSchema),
  traceCount: z.number().check(z.int(), z.nonnegative()),
  costUsd: z.number().check(z.nonnegative()),
});

export const costErrorBreakdownSchema = z.object({
  traceCount: z.number().check(z.int(), z.nonnegative()),
  costUsd: z.number().check(z.nonnegative()),
  sharePct: z.number().check(z.minimum(0), z.maximum(1)),
  byStatus: z.array(costStatusBreakdownSchema),
  byFailedStage: z.array(costStageFailureSchema),
});

export const costMetricsResponseSchema = z.object({
  windowMinutes: z.number().check(z.positive()),
  bucketSeconds: z.number().check(z.int(), z.positive()),
  totals: z.object({
    traceCount: z.number().check(z.int(), z.nonnegative()),
    totalCostUsd: z.number().check(z.nonnegative()),
    avgCostUsd: z.number().check(z.nonnegative()),
    p50CostUsd: z.number().check(z.nonnegative()),
    p95CostUsd: z.number().check(z.nonnegative()),
    flaggedCostUsd: z.number().check(z.nonnegative()),
    flaggedCostShare: z.number().check(z.minimum(0), z.maximum(1)),
  }),
  models: z.array(costModelBreakdownSchema),
  stages: z.array(costStageBreakdownSchema),
  errors: costErrorBreakdownSchema,
  series: z.array(costBucketSchema),
});

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
  }),
});

export type TraceListQuery = z.infer<typeof traceListQuerySchema>;
export type TraceListResponse = z.infer<typeof traceListResponseSchema>;
export type MetricsSummary = z.infer<typeof metricsSummarySchema>;
export type QualityMetricsResponse = z.infer<typeof qualityMetricsResponseSchema>;
export type CostMetricsResponse = z.infer<typeof costMetricsResponseSchema>;
export type ApiErrorBody = z.infer<typeof apiErrorSchema>;
export type TraceSortBy = z.infer<typeof traceSortBySchema>;
export type TraceSortDir = z.infer<typeof traceSortDirSchema>;
