import { z } from "zod";

const envSchema = z.object({
  MODE: z.enum(["development", "production", "test"]).default("development"),
  VITE_API_BASE_URL: z.string().min(1).default("/api"),
});

export const env = envSchema.parse(import.meta.env);
