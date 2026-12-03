import type { StreamEvent, Trace } from "@apm/shared";
import { describe, expect, it } from "vitest";
import { AnomalyDetector, type DetectorBucket } from "../../src/anomalies/detector";
import { createManualClock } from "../../src/simulator/clock";
import { StreamEventBus } from "../../src/stream/event-bus";

function makeDetector(options: { critZ?: number } = {}) {
  const bus = new StreamEventBus();
  const events: StreamEvent[] = [];
  bus.subscribe((event) => events.push(event));
  const detector = new AnomalyDetector({ clock: createManualClock(0), bus, ...options });
  let now = 0;
  return {
    detector,
    events,
    ingest: (bucket: DetectorBucket) => {
      now += 5_000;
      detector.ingestBucket(bucket, now);
    },
  };
}

function bucket(partial: Partial<DetectorBucket> = {}): DetectorBucket {
  return {
    p95LatencyMs: 100,
    errorRate: 0,
    avgCostUsd: 0.001,
    avgGroundedness: 0.8,
    ...partial,
  };
}

function makeTrace(index: number): Trace {
  return {
    id: `trace-${index}`,
    createdAt: new Date(index * 500).toISOString(),
    model: "apm-mid",
    inputTokens: 100,
    outputTokens: 50,
    costUsd: 0.001,
    totalLatencyMs: 100,
    status: "ok",
    stages: [],
    scores: { groundedness: 0.8, relevance: 0.8 },
    guardrailFlagged: false,
  };
}

describe("AnomalyDetector", () => {
  it("does not alert on a flat series", () => {
    const { detector, ingest } = makeDetector();
    for (let index = 0; index < 10; index += 1) {
      ingest(bucket());
    }
    expect(detector.list()).toEqual([]);
  });

  it("opens critical on a sustained step and resolves after hysteresis", () => {
    const { detector, events, ingest } = makeDetector();

    for (let index = 0; index < 45; index += 1) {
      ingest(bucket({ p95LatencyMs: 100 }));
    }
    for (let index = 0; index < 3; index += 1) {
      ingest(bucket({ p95LatencyMs: 400 }));
    }

    const open = detector.list().find((anomaly) => anomaly.status === "open");
    expect(open?.metric).toBe("latency");
    expect(open?.severity).toBe("critical");

    for (let index = 0; index < 3; index += 1) {
      ingest(bucket({ p95LatencyMs: 100 }));
    }

    const resolved = detector.list().find((anomaly) => anomaly.status === "resolved");
    expect(resolved?.id).toBe(open?.id);
    expect(resolved?.resolvedAt).toBeDefined();
    expect(
      events.filter((event) => event.type === "anomaly" && event.anomaly.metric === "latency")
        .length,
    ).toBeGreaterThanOrEqual(2);
  });

  it("opens warning for a moderate sustained shift", () => {
    const { detector, ingest } = makeDetector({ critZ: 1_000_000_000 });

    for (let index = 0; index < 45; index += 1) {
      ingest(bucket({ p95LatencyMs: index % 2 === 0 ? 100 : 120 }));
    }
    for (let index = 0; index < 3; index += 1) {
      ingest(bucket({ p95LatencyMs: 180 }));
    }

    const open = detector.list().find((anomaly) => anomaly.status === "open");
    expect(open?.metric).toBe("latency");
    expect(open?.severity).toBe("warning");
  });

  it("detects a slow cost ramp without firing immediately", () => {
    const { detector, ingest } = makeDetector();

    for (let index = 0; index < 45; index += 1) {
      ingest(
        bucket({
          p95LatencyMs: 100,
          avgCostUsd: index % 2 === 0 ? 0.0005 : 0.0015,
        }),
      );
    }

    let rampCost = 0.001;
    let firstAlertIndex = -1;
    for (let index = 0; index < 60; index += 1) {
      rampCost += 0.0003;
      ingest(bucket({ p95LatencyMs: 100, avgCostUsd: rampCost }));
      if (firstAlertIndex === -1 && detector.list().some((a) => a.status === "open")) {
        firstAlertIndex = index;
      }
    }

    expect(firstAlertIndex).toBeGreaterThan(4);
    expect(firstAlertIndex).toBeLessThan(60);
    expect(detector.list().some((a) => a.metric === "cost" && a.status === "open")).toBe(true);
  });

  it("primes the baseline from history without emitting anomalies", () => {
    const { detector, ingest } = makeDetector();
    detector.prime(Array.from({ length: 450 }, (_, index) => makeTrace(index)));

    expect(detector.list()).toEqual([]);

    for (let index = 0; index < 3; index += 1) {
      ingest(bucket({ p95LatencyMs: 400 }));
    }
    expect(detector.list().some((anomaly) => anomaly.status === "open")).toBe(true);
  });

  it("does not alert on a small error-rate drift over a zero baseline", () => {
    const { detector, ingest } = makeDetector();

    for (let index = 0; index < 45; index += 1) {
      ingest(bucket({ errorRate: 0 }));
    }
    for (let index = 0; index < 3; index += 1) {
      ingest(bucket({ errorRate: 0.04 }));
    }

    expect(detector.list()).toEqual([]);
  });

  it("alerts on a real error-rate jump over a zero baseline", () => {
    const { detector, ingest } = makeDetector();

    for (let index = 0; index < 45; index += 1) {
      ingest(bucket({ errorRate: 0 }));
    }
    for (let index = 0; index < 3; index += 1) {
      ingest(bucket({ errorRate: 0.2 }));
    }

    const open = detector.list().find((anomaly) => anomaly.status === "open");
    expect(open?.metric).toBe("errorRate");
    expect(open?.severity).toBe("critical");
  });

  it("skips buckets with too few traces", () => {
    const { detector, ingest } = makeDetector();

    for (let index = 0; index < 45; index += 1) {
      ingest(bucket({ errorRate: 0 }));
    }
    for (let index = 0; index < 3; index += 1) {
      ingest(bucket({ errorRate: 1, count: 5 }));
    }

    expect(detector.list()).toEqual([]);

    for (let index = 0; index < 3; index += 1) {
      ingest(bucket({ errorRate: 0.2, count: 15 }));
    }
    expect(detector.list().some((anomaly) => anomaly.status === "open")).toBe(true);
  });

  it("ignores a single outlier", () => {
    const { detector, ingest } = makeDetector();

    for (let index = 0; index < 45; index += 1) {
      ingest(bucket({ p95LatencyMs: 100 }));
    }
    ingest(bucket({ p95LatencyMs: 1000 }));
    for (let index = 0; index < 5; index += 1) {
      ingest(bucket({ p95LatencyMs: 100 }));
    }

    expect(detector.list()).toEqual([]);
  });
});
