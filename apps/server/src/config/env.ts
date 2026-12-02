import { z } from "zod";

const envSchema = z.object({
  HOST: z.string().min(1).default("localhost"),
  PORT: z.coerce.number().int().positive().default(8787),
});

export const env = envSchema.parse(process.env);
