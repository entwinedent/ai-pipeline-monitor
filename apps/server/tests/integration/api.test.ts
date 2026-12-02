import { apiErrorSchema, metricsSummarySchema, traceListResponseSchema } from "@apm/shared";
import { describe, expect, it } from "vitest";
import { app } from "../../src/app";

describe("API routes", () => {
  it("lists traces with a valid response shape", async () => {
    const response = await app.request("/api/traces?limit=5");
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(() => traceListResponseSchema.parse(body)).not.toThrow();
    expect(body.items.length).toBeLessThanOrEqual(5);
    expect(body.total).toBeGreaterThanOrEqual(body.items.length);
  });

  it("returns a typed 404 for an unknown trace", async () => {
    const response = await app.request("/api/traces/does-not-exist");
    expect(response.status).toBe(404);

    const body = await response.json();
    expect(apiErrorSchema.parse(body).error.code).toBe("trace_not_found");
  });

  it("returns a metrics summary", async () => {
    const response = await app.request("/api/metrics/summary?windowMinutes=60");
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(() => metricsSummarySchema.parse(body)).not.toThrow();
  });

  it("rejects an invalid trace query", async () => {
    const response = await app.request("/api/traces?status=bad");
    expect(response.status).toBe(400);

    const body = await response.json();
    expect(apiErrorSchema.parse(body).error.code).toBe("invalid_query");
  });
});
