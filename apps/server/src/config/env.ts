import { z } from "zod";

const envSchema = z.object({
  HOST: z.string().min(1).default("localhost"),
  PORT: z.coerce.number().int().positive().default(8787),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  TRAFFIC_RATE_PER_SEC: z.coerce.number().positive().max(1000).default(3),
  // In-memory trace store cap. Production defaults smaller to fit free-tier RAM.
  STORE_CAPACITY: z.coerce.number().int().positive().default(50_000),
  // Public deployment settings. PUBLIC_ORIGIN locks CORS + enables prod guards.
  PUBLIC_ORIGIN: z.string().optional(),
  // Shared secret required in the X-Demo-Key header for scenario mutations.
  // When unset (local dev/test) scenario endpoints stay open.
  DEMO_KEY: z.string().min(1).optional(),
  // Server-side demo loop: auto-run scenarios so visitors always see activity.
  DEMO_DIRECTOR: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  DEMO_SCENARIO_MS: z.coerce.number().int().positive().default(60_000),
  DEMO_INTERVAL_MS: z.coerce.number().int().positive().default(240_000),
  // Scenario abuse limits (always enforced, keyed or not).
  SCENARIO_COOLDOWN_MS: z.coerce.number().int().nonnegative().default(30_000),
  SCENARIO_MAX_DURATION_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(10 * 60_000),
  SCENARIO_RATE_LIMIT_PER_MIN: z.coerce.number().int().positive().default(12),
  // SSE connection caps.
  SSE_MAX_PER_IP: z.coerce.number().int().positive().default(5),
  SSE_MAX_TOTAL: z.coerce.number().int().positive().default(200),
  // Serve the built SPA (apps/web/dist) from this process.
  SERVE_STATIC: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  WEB_DIST_DIR: z.string().optional(),
});

export const env = envSchema.parse(process.env);
export const isProduction = env.NODE_ENV === "production";
