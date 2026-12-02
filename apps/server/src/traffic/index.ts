import { env } from "../config/env";
import { createTraceGenerator } from "../simulator/generator";
import { systemClock } from "../simulator/clock";
import { createRng } from "../simulator/random";
import { scenarioManager } from "../simulator/scenarios";
import { traceStore } from "../store";
import { streamEventBus } from "../stream";
import { TrafficEngine } from "./engine";

export * from "./engine";

export const trafficEngine = new TrafficEngine({
  generator: createTraceGenerator({
    clock: systemClock,
    seed: Date.now(),
    conditions: () => scenarioManager.conditionsAt(),
  }),
  store: traceStore,
  bus: streamEventBus,
  rng: createRng(Date.now()),
  ratePerSec: env.TRAFFIC_RATE_PER_SEC,
});
