import { seedTraceStore } from "./seed";
import { TraceStore } from "./trace-store";

export * from "./seed";
export * from "./trace-store";

export const traceStore = new TraceStore();

seedTraceStore(traceStore);
