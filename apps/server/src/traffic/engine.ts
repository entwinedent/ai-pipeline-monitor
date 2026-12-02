import type { TraceGenerator } from "../simulator/generator";
import type { Rng } from "../simulator/random";
import type { TraceStore } from "../store/trace-store";
import type { StreamEventBus } from "../stream";

export type TrafficEngineOptions = {
  generator: TraceGenerator;
  store: TraceStore;
  bus: StreamEventBus;
  rng: Rng;
  ratePerSec: number;
};

export class TrafficEngine {
  private readonly generator: TraceGenerator;
  private readonly store: TraceStore;
  private readonly bus: StreamEventBus;
  private readonly rng: Rng;
  private readonly ratePerSec: number;
  private running = false;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(options: TrafficEngineOptions) {
    this.generator = options.generator;
    this.store = options.store;
    this.bus = options.bus;
    this.rng = options.rng;
    this.ratePerSec = Math.max(0.001, options.ratePerSec);
  }

  get isRunning(): boolean {
    return this.running;
  }

  start(): void {
    if (this.running) {
      return;
    }
    this.running = true;
    this.scheduleNext();
  }

  stop(): void {
    this.running = false;
    if (this.timer !== undefined) {
      clearTimeout(this.timer);
      this.timer = undefined;
    }
  }

  private nextDelayMs(): number {
    const meanMs = 1000 / this.ratePerSec;
    return Math.max(1, -Math.log(1 - this.rng()) * meanMs);
  }

  private scheduleNext(): void {
    if (!this.running) {
      return;
    }
    const delay = this.nextDelayMs();
    this.timer = setTimeout(() => {
      this.timer = undefined;
      try {
        this.tick();
      } catch (error) {
        console.error("Traffic tick failed", error);
      }
      this.scheduleNext();
    }, delay);
  }

  private tick(): void {
    const trace = this.generator.nextTrace();
    this.store.add(trace);
    this.bus.publish({ type: "trace", trace });
  }
}
