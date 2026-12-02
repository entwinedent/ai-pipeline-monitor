import { createManualClock } from "../simulator/clock";
import { createTraceGenerator } from "../simulator/generator";
import { createRng } from "../simulator/random";
import type { TraceStore } from "./trace-store";

export type SeedTraceStoreOptions = {
  count?: number;
  hours?: number;
  seed?: number;
};

export function seedTraceStore(store: TraceStore, options: SeedTraceStoreOptions = {}): number {
  const count = options.count ?? 3000;
  const hours = options.hours ?? 6;
  const seed = options.seed ?? 1234;
  const now = Date.now();
  const start = now - hours * 60 * 60 * 1000;
  const end = now;
  const span = end - start;
  const clock = createManualClock(start);
  const generator = createTraceGenerator({ clock, seed });
  const jitter = createRng(seed + 1);
  const baseGap = span / Math.max(1, count);

  for (let index = 0; index < count; index += 1) {
    const base = start + (index / Math.max(1, count - 1)) * span;
    const jitterMs = (jitter() * 2 - 1) * baseGap * 0.25;
    clock.set(Math.min(end, Math.max(start, base + jitterMs)));
    store.add(generator.nextTrace());
  }

  return count;
}
