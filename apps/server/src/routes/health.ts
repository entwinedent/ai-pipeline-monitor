import { Hono } from "hono";

export const healthRoutes = new Hono();

healthRoutes.get("/health", (c) =>
  c.json({
    status: "ok",
    uptimeMs: Math.round(process.uptime() * 1000),
    timestamp: new Date().toISOString(),
  }),
);
