import {
  apiErrorSchema,
  costMetricsResponseSchema,
  metricsSummarySchema,
  qualityMetricsResponseSchema,
  timeseriesQuerySchema,
  timeseriesResponseSchema,
} from "@apm/shared";
import { Hono } from "hono";
import { z } from "zod";
import { traceStore } from "../store";
import { apiError } from "../utils/errors";
import { computeMetricsSummary } from "../utils/metrics";
import { computeTimeseries } from "../utils/timeseries";
import { computeQualityMetrics } from "../metrics/quality";
import { computeCostMetrics } from "../metrics/cost";
import { validateResponse } from "../utils/validate";

const metricsQuerySchema = z.object({
  windowMinutes: z.coerce
    .number()
    .positive()
    .max(24 * 60)
    .default(60),
});

export const metricsRoutes = new Hono();

metricsRoutes.get("/summary", (c) => {
  const parsed = metricsQuerySchema.safeParse(c.req.query());
  if (!parsed.success) {
    return c.json(
      validateResponse(apiErrorSchema, apiError("invalid_query", parsed.error.message)),
      400,
    );
  }

  const summary = computeMetricsSummary(traceStore.all(), parsed.data.windowMinutes, Date.now());

  return c.json(validateResponse(metricsSummarySchema, summary));
});

metricsRoutes.get("/timeseries", (c) => {
  const parsed = timeseriesQuerySchema.safeParse(c.req.query());
  if (!parsed.success) {
    return c.json(
      validateResponse(apiErrorSchema, apiError("invalid_query", parsed.error.message)),
      400,
    );
  }

  const series = computeTimeseries(
    traceStore.all(),
    parsed.data.windowMinutes,
    parsed.data.bucketSeconds,
    Date.now(),
  );

  return c.json(validateResponse(timeseriesResponseSchema, series));
});

metricsRoutes.get("/cost", (c) => {
  const parsed = timeseriesQuerySchema.safeParse(c.req.query());
  if (!parsed.success) {
    return c.json(
      validateResponse(apiErrorSchema, apiError("invalid_query", parsed.error.message)),
      400,
    );
  }

  const cost = computeCostMetrics(
    traceStore.all(),
    parsed.data.windowMinutes,
    parsed.data.bucketSeconds,
    Date.now(),
  );

  return c.json(validateResponse(costMetricsResponseSchema, cost));
});

metricsRoutes.get("/quality", (c) => {
  const parsed = timeseriesQuerySchema.safeParse(c.req.query());
  if (!parsed.success) {
    return c.json(
      validateResponse(apiErrorSchema, apiError("invalid_query", parsed.error.message)),
      400,
    );
  }

  const quality = computeQualityMetrics(
    traceStore.all(),
    parsed.data.windowMinutes,
    parsed.data.bucketSeconds,
    Date.now(),
  );

  return c.json(validateResponse(qualityMetricsResponseSchema, quality));
});
