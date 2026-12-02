import { traceListResponseSchema } from "@apm/shared";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { ApiError, request } from "./client";

const server = setupServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

describe("request", () => {
  it("returns schema-validated data on success", async () => {
    server.use(
      http.get("*/api/traces", () =>
        HttpResponse.json({ items: [], nextCursor: null, total: 0 }),
      ),
    );

    const data = await request("/traces", { schema: traceListResponseSchema });

    expect(data).toEqual({ items: [], nextCursor: null, total: 0 });
  });

  it("throws a typed ApiError when the response fails schema validation", async () => {
    server.use(
      http.get("*/api/traces", () => HttpResponse.json({ items: "not-an-array" })),
    );

    await expect(request("/traces", { schema: traceListResponseSchema })).rejects.toMatchObject({
      name: "ApiError",
      status: 200,
      code: "invalid_response",
    });
  });

  it("throws a typed ApiError on 500 and retries GET requests", async () => {
    let calls = 0;
    server.use(
      http.get("*/api/traces", () => {
        calls += 1;
        return HttpResponse.json(
          { error: { code: "boom", message: "Server exploded" } },
          { status: 500 },
        );
      }),
    );

    await expect(request("/traces", { schema: traceListResponseSchema })).rejects.toMatchObject({
      status: 500,
      code: "boom",
      message: "Server exploded",
    });
    expect(calls).toBe(3);
  });

  it("does not retry request timeouts", async () => {
    let calls = 0;
    server.use(
      http.get("*/api/traces", async () => {
        calls += 1;
        await new Promise((resolve) => setTimeout(resolve, 200));
        return HttpResponse.json({ items: [], nextCursor: null, total: 0 });
      }),
    );

    let caught: unknown;
    try {
      await request("/traces", { schema: traceListResponseSchema, timeoutMs: 20 });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeTruthy();
    expect(["TimeoutError", "AbortError"]).toContain((caught as { name?: string }).name);
    expect(caught).not.toBeInstanceOf(ApiError);
    expect(calls).toBe(1);
  });
});
