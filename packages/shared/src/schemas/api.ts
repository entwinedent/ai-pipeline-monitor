import { z } from "zod";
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
  status: statusSchema.optional(),
  model: z.string().optional(),
  failedStage: stageNameSchema.optional(),
  minLatencyMs: z.coerce.number().nonnegative().optional(),
  guardrailFlagged: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
  guardrailReason: guardrailReasonSchema.optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  sortBy: traceSortBySchema.default("time"),
  sortDir: traceSortDirSchema.default("desc"),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().optional(),
});

export const traceListResponseSchema = z.object({
  items: z.array(traceSchema),
  nextCursor: z.string().nullable(),
  total: z.number().int().nonnegative(),
});

export const metricsSummarySchema = z.object({
  windowMinutes: z.number().positive(),
  traceCount: z.number().int().nonnegative(),
  errorRate: z.number().min(0).max(1),
  p50LatencyMs: z.number().nonnegative(),
  p95LatencyMs: z.number().nonnegative(),
  p99LatencyMs: z.number().nonnegative(),
  totalCostUsd: z.number().nonnegative(),
  avgGroundedness: z.number().min(0).max(1),
  avgRelevance: z.number().min(0).max(1),
});

export const qualityTotalsSchema = z.object({
  traceCount: z.number().int().nonnegative(),
  flaggedCount: z.number().int().nonnegative(),
  flagRate: z.number().min(0).max(1),
  thumbsDownCount: z.number().int().nonnegative(),
  lowQualityCount: z.number().int().nonnegative(),
});

export const qualityReasonCountSchema = z.object({
  reason: guardrailReasonSchema,
  count: z.number().int().nonnegative(),
});

export const qualityModelBreakdownSchema = z.object({
  model: z.string(),
  traces: z.number().int().nonnegative(),
  flagRate: z.number().min(0).max(1),
  avgGroundedness: z.number().min(0).max(1),
  avgRelevance: z.number().min(0).max(1),
});

export const qualityBucketSchema = z.object({
  start: z.string().datetime(),
  traceCount: z.number().int().nonnegative(),
  flaggedCount: z.number().int().nonnegative(),
  flagRate: z.number().min(0).max(1),
  avgGroundedness: z.number().min(0).max(1),
  avgRelevance: z.number().min(0).max(1),
});

export const qualityHistogramSchema = z.object({
  groundedness: z.array(z.number().int().nonnegative()).length(10),
  relevance: z.array(z.number().int().nonnegative()).length(10),
});

export const qualityMetricsResponseSchema = z.object({
  windowMinutes: z.number().positive(),
  bucketSeconds: z.number().int().positive(),
  totals: qualityTotalsSchema,
  reasons: z.array(qualityReasonCountSchema),
  models: z.array(qualityModelBreakdownSchema),
  series: z.array(qualityBucketSchema),
  histogram: qualityHistogramSchema,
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
export type ApiErrorBody = z.infer<typeof apiErrorSchema>;
export type TraceSortBy = z.infer<typeof traceSortBySchema>;
export type TraceSortDir = z.infer<typeof traceSortDirSchema>;
