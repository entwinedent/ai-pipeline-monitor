import { StreamEventBus } from "./event-bus";
import { StreamHub } from "./stream-hub";

export * from "./event-bus";
export * from "./stream-hub";

export const streamEventBus = new StreamEventBus();
export const streamHub = new StreamHub(streamEventBus);
