import { describe, expect, it } from "vitest";
import { createManualClock } from "../../src/simulator/clock";
import { createTraceGenerator } from "../../src/simulator/generator";
import { TraceStore } from "../../src/store/trace-store";

describe("TraceStore", () => {
  it("evicts the oldest traces beyond capacity", () => {
    const store = new TraceStore(3);
    const generator = createTraceGenerator({
      clock: createManualClock(0),
      seed: 1,
      modelId: "apm-mid",
    });
    const traces = Array.from({ length: 5 }, () => generator.nextTrace());

    for (const trace of traces) {
      store.add(trace);
    }

    expect(store.count()).toBe(3);
    expect(store.get(traces[0]!.id)).toBeUndefined();
    expect(store.get(traces[1]!.id)).toBeUndefined();
    expect(store.get(traces[2]!.id)).toBeDefined();
    expect(store.all().map((trace) => trace.id)).toEqual(
      traces.slice(2).map((trace) => trace.id),
    );
  });
});
