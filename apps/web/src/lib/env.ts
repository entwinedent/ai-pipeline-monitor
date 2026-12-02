import { z } from "zod";

const envSchema = z.object({
  MODE: z.enum(["development", "production", "test"]).default("development"),
  VITE_API_BASE_URL: z.string().min(1).default("/api"),
});

const parsed = envSchema.parse(import.meta.env);

if (
  !parsed.VITE_API_BASE_URL.startsWith("/") &&
  !parsed.VITE_API_BASE_URL.startsWith("http://") &&
  !parsed.VITE_API_BASE_URL.startsWith("https://")
) {
  throw new Error(
    `Invalid VITE_API_BASE_URL: ${parsed.VITE_API_BASE_URL}. Use a path starting with / or an http(s) URL.`,
  );
}

export const env = parsed;
