import { describe, expect, it } from "vitest";
import { app } from "../../src/app";

describe("scenario routes", () => {
  it("rejects an unknown scenario name", async () => {
    const response = await app.request("/api/scenarios/not-a-scenario/start", { method: "POST" });
    expect(response.status).toBe(400);

    const body = await response.json();
    expect(body.error.code).toBe("invalid_scenario");
  });

  it("starts, lists, and stops a scenario", async () => {
    const start = await app.request("/api/scenarios/latency-spike/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ durationMs: 1000 }),
    });
    expect(start.status).toBe(200);
    const started = await start.json();
    expect(started.state).toBe("started");
    expect(started.name).toBe("latency-spike");

    const active = await app.request("/api/scenarios/active");
    expect(active.status).toBe(200);
    const activeBody = await active.json();
    expect(
      activeBody.scenarios.some((scenario: { name: string }) => scenario.name === "latency-spike"),
    ).toBe(true);

    const stop = await app.request("/api/scenarios/latency-spike/stop", { method: "POST" });
    expect(stop.status).toBe(200);
    const stopped = await stop.json();
    expect(stopped.state).toBe("stopped");

    const after = await app.request("/api/scenarios/active");
    const afterBody = await after.json();
    expect(
      afterBody.scenarios.some((scenario: { name: string }) => scenario.name === "latency-spike"),
    ).toBe(false);
  });
});
