import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { serveStatic } from "@hono/node-server/serve-static";
import { apiErrorSchema } from "@apm/shared";
import { Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";
import { env } from "./config/env";
import { requestLog } from "./middleware/request-log";
import { anomalyRoutes } from "./routes/anomalies";
import { healthRoutes } from "./routes/health";
import { metricsRoutes } from "./routes/metrics";
import { scenarioRoutes } from "./routes/scenarios";
import { streamRoutes } from "./routes/stream";
import { traceRoutes } from "./routes/traces";
import { apiCors } from "./utils/cors";
import { apiError } from "./utils/errors";
import { validateResponse } from "./utils/validate";

export const app = new Hono();

app.use(requestLog);
app.use(
  secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      // React inline style attributes need 'unsafe-inline' for style-src-attr.
      styleSrc: ["'self'", "'unsafe-inline'"],
      styleSrcAttr: ["'unsafe-inline'"],
      imgSrc: ["'self'", "data:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'none'"],
      frameAncestors: ["'none'"],
      formAction: ["'self'"],
    },
    xFrameOptions: "DENY",
    referrerPolicy: "strict-origin-when-cross-origin",
  }),
);
app.use("/api/*", apiCors);

app.route("/", healthRoutes);
app.route("/api", healthRoutes);
app.route("/api/traces", traceRoutes);
app.route("/api/metrics", metricsRoutes);
app.route("/api/scenarios", scenarioRoutes);
app.route("/api/anomalies", anomalyRoutes);
app.route("/api", streamRoutes);

// Single-process production mode: serve the built SPA with an index.html
// fallback so deep links like /traces/:id work without a separate web server.
let spaHtml: string | null = null;
if (env.SERVE_STATIC) {
  const distDir = env.WEB_DIST_DIR ?? fileURLToPathSafe("../../web/dist/");
  const indexPath = resolve(distDir, "index.html");
  try {
    spaHtml = readFileSync(indexPath, "utf8");
  } catch {
    console.warn(`SERVE_STATIC enabled but no index.html at ${indexPath}`);
  }
  app.use("/assets/*", async (c, next) => {
    await next();
    const contentType = c.res.headers.get("content-type") ?? "";
    if (c.res.status === 200 && !contentType.includes("text/html")) {
      c.header("Cache-Control", "public, max-age=31536000, immutable");
    }
  });
  app.use(
    serveStatic({
      root: distDir,
    }),
  );
}

function fileURLToPathSafe(rel: string): string {
  // apps/server/src/app.ts -> repoRoot/apps/web/dist
  return fileURLToPath(new URL(rel, import.meta.url));
}

app.notFound((c) => {
  const path = c.req.path;
  const looksLikeFile = /\.[a-z0-9]+$/i.test(path);
  if (spaHtml && c.req.method === "GET" && !path.startsWith("/api") && !looksLikeFile) {
    return c.html(spaHtml);
  }
  return c.json(validateResponse(apiErrorSchema, apiError("not_found", "Route not found")), 404);
});

app.onError((err, c) => {
  console.error(err);
  return c.json(
    validateResponse(apiErrorSchema, apiError("internal_error", "Internal server error")),
    500,
  );
});
