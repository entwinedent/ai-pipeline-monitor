import type { StreamEvent } from "@apm/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createManualClock } from "../../src/simulator/clock";
import { createTraceGenerator } from "../../src/simulator/generator";
import { createRng } from "../../src/simulator/random";
import type { SimulatorConditions } from "../../src/simulator/types";
import { TraceStore } from "../../src/store/trace-store";
import { StreamEventBus } from "../../src/stream/event-bus";
import { TrafficEngine } from "../../src/traffic/engine";

function makeEngine(ratePerSec = 1000) {
  const clock = createManualClock(0);
  let conditions: SimulatorConditions | undefined;
  const generator = createTraceGenerator({
    clock,
    seed: 1,
    conditions: () => conditions,
  });
  const store = new TraceStore(100);
  const bus = new StreamEventBus();
  const events: StreamEvent[] = [];
  bus.subscribe((event) => events.push(event));
  const engine = new TrafficEngine({
    generator,
    store,
    bus,
    rng: createRng(1),
    ratePerSec,
  });

  return {
    engine,
    store,
    events,
    setConditions: (next: SimulatorConditions | undefined) => {
      conditions = next;
    },
  };
}

describe("TrafficEngine", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("adds generated traces to the store and publishes trace events", () => {
    const { engine, store, events } = makeEngine();
    engine.start();
    vi.advanceTimersByTime(50);

    expect(store.count()).toBeGreaterThan(0);
    expect(events).toHaveLength(store.count());
    expect(events[0]).toMatchObject({ type: "trace" });

    engine.stop();
    const count = store.count();
    vi.advanceTimersByTime(50);
    expect(store.count()).toBe(count);
  });

  it("uses the current merged conditions for each trace", () => {
    const { engine, store, setConditions } = makeEngine();
    setConditions({ errorRateBoost: 10 });
    engine.start();
    vi.advanceTimersByTime(20);

    const traces = store.all();
    expect(traces.length).toBeGreaterThan(0);
    expect(traces.every((trace) => trace.status === "timeout")).toBe(true);
    engine.stop();
  });
});
