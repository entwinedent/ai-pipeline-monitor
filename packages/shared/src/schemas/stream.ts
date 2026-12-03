import * as z from "zod/mini";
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
  openedAt: z.iso.datetime(),
  resolvedAt: z.optional(z.iso.datetime()),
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
    at: z.iso.datetime(),
  }),
  z.object({ type: z.literal("anomaly"), anomaly: anomalySchema }),
  z.object({ type: z.literal("heartbeat"), at: z.iso.datetime() }),
]);

export const timeseriesQuerySchema = z.object({
  windowMinutes: z.prefault(
    z.coerce.number().check(z.positive(), z.maximum(24 * 60)),
    60,
  ),
  bucketSeconds: z.prefault(
    z.coerce.number().check(z.int(), z.positive(), z.maximum(3600)),
    60,
  ),
});

export const timeseriesBucketSchema = z.object({
  start: z.iso.datetime(),
  p95LatencyMs: z.number().check(z.nonnegative()),
  errorRate: z.number().check(z.minimum(0), z.maximum(1)),
  avgCostUsd: z.number().check(z.nonnegative()),
  avgQuality: z.number().check(z.minimum(0), z.maximum(1)),
});

export const timeseriesResponseSchema = z.object({
  windowMinutes: z.number().check(z.positive()),
  bucketSeconds: z.number().check(z.int(), z.positive()),
  buckets: z.array(timeseriesBucketSchema),
});

export const scenarioStateSchema = z.object({
  name: scenarioNameSchema,
  state: z.enum(["started", "stopped"]),
  at: z.iso.datetime(),
});

export const activeScenarioSchema = z.object({
  name: scenarioNameSchema,
  startedAt: z.iso.datetime(),
  durationMs: z.number().check(z.positive()),
  elapsedMs: z.number().check(z.nonnegative()),
  remainingMs: z.number().check(z.nonnegative()),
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
