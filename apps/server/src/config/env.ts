import { z } from "zod";

const envSchema = z.object({
  HOST: z.string().min(1).default("localhost"),
  PORT: z.coerce.number().int().positive().default(8787),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  TRAFFIC_RATE_PER_SEC: z.coerce.number().positive().max(1000).default(3),
});

export const env = envSchema.parse(process.env);
