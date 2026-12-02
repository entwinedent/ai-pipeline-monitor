import { anomalyListResponseSchema } from "@apm/shared";
import { Hono } from "hono";
import { anomalyDetector } from "../anomalies";
import { validateResponse } from "../utils/validate";

export const anomalyRoutes = new Hono();

anomalyRoutes.get("/", (c) => {
  return c.json(
    validateResponse(anomalyListResponseSchema, {
      anomalies: anomalyDetector.list(),
    }),
  );
});
