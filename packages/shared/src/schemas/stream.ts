import { z } from "zod";
import { traceSchema } from "./trace";

export const scenarioNameSchema = z.enum([
  "latency-spike",
  "cost-drift",
  "quality-drop",
  "outage",
]);

export const anomalySchema = z.object({
  id: z.string(),
  metric: z.enum(["latency", "errorRate", "cost", "quality", "guardrailRate"]),
  severity: z.enum(["warning", "critical"]),
  status: z.enum(["open", "resolved"]),
  openedAt: z.string().datetime(),
  resolvedAt: z.string().datetime().optional(),
  baseline: z.number(),
  observed: z.number(),
  message: z.string(),
});

export const streamEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("trace"), trace: traceSchema }),
  z.object({
    type: z.literal("scenario"),
    name: scenarioNameSchema,
    state: z.enum(["started", "stopped"]),
    at: z.string().datetime(),
  }),
  z.object({ type: z.literal("anomaly"), anomaly: anomalySchema }),
  z.object({ type: z.literal("heartbeat"), at: z.string().datetime() }),
]);

export const timeseriesQuerySchema = z.object({
  windowMinutes: z.coerce.number().positive().max(24 * 60).default(60),
  bucketSeconds: z.coerce.number().int().positive().max(3600).default(60),
});

export const timeseriesBucketSchema = z.object({
  start: z.string().datetime(),
  p95LatencyMs: z.number().nonnegative(),
  errorRate: z.number().min(0).max(1),
  avgCostUsd: z.number().nonnegative(),
  avgQuality: z.number().min(0).max(1),
});

export const timeseriesResponseSchema = z.object({
  windowMinutes: z.number().positive(),
  bucketSeconds: z.number().int().positive(),
  buckets: z.array(timeseriesBucketSchema),
});

export const scenarioStateSchema = z.object({
  name: scenarioNameSchema,
  state: z.enum(["started", "stopped"]),
  at: z.string().datetime(),
});

export const activeScenarioSchema = z.object({
  name: scenarioNameSchema,
  startedAt: z.string().datetime(),
  durationMs: z.number().positive(),
  elapsedMs: z.number().nonnegative(),
  remainingMs: z.number().nonnegative(),
});

export const activeScenariosResponseSchema = z.object({
  scenarios: z.array(activeScenarioSchema),
});

export const anomalyListResponseSchema = z.object({
  anomalies: z.array(anomalySchema),
});

export type ScenarioName = z.infer<typeof scenarioNameSchema>;
export type Anomaly = z.infer<typeof anomalySchema>;
export type StreamEvent = z.infer<typeof streamEventSchema>;
export type TimeseriesQuery = z.infer<typeof timeseriesQuerySchema>;
export type TimeseriesBucket = z.infer<typeof timeseriesBucketSchema>;
export type TimeseriesResponse = z.infer<typeof timeseriesResponseSchema>;
export type ScenarioState = z.infer<typeof scenarioStateSchema>;
export type ActiveScenario = z.infer<typeof activeScenarioSchema>;
export type ActiveScenariosResponse = z.infer<typeof activeScenariosResponseSchema>;
export type AnomalyListResponse = z.infer<typeof anomalyListResponseSchema>;
