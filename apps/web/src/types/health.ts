import * as z from "zod/mini";

export const healthResponseSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  uptimeMs: z.number().check(z.nonnegative()),
  timestamp: z.iso.datetime(),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;
