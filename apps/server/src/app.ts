import { apiErrorSchema } from "@apm/shared";
import { Hono } from "hono";
import { requestLog } from "./middleware/request-log";
import { anomalyRoutes } from "./routes/anomalies";
import { healthRoutes } from "./routes/health";
import { metricsRoutes } from "./routes/metrics";
import { scenarioRoutes } from "./routes/scenarios";
import { streamRoutes } from "./routes/stream";
import { traceRoutes } from "./routes/traces";
import { apiError } from "./utils/errors";
import { validateResponse } from "./utils/validate";

export const app = new Hono();

app.use(requestLog);
app.route("/", healthRoutes);
app.route("/api", healthRoutes);
app.route("/api/traces", traceRoutes);
app.route("/api/metrics", metricsRoutes);
app.route("/api/scenarios", scenarioRoutes);
app.route("/api/anomalies", anomalyRoutes);
app.route("/api", streamRoutes);

app.notFound((c) =>
  c.json(validateResponse(apiErrorSchema, apiError("not_found", "Route not found")), 404),
);

app.onError((err, c) => {
  console.error(err);
  return c.json(
    validateResponse(apiErrorSchema, apiError("internal_error", "Internal server error")),
    500,
  );
});
