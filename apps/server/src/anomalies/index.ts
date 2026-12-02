import { systemClock } from "../simulator/clock";
import { streamEventBus } from "../stream";
import { AnomalyDetector } from "./detector";

export * from "./detector";

export const anomalyDetector = new AnomalyDetector({
  clock: systemClock,
  bus: streamEventBus,
});

streamEventBus.subscribe((event) => {
  if (event.type === "trace") {
    anomalyDetector.addTrace(event.trace);
  }
});
