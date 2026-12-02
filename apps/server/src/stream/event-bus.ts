import type { StreamEvent } from "@apm/shared";

export type StreamListener = (event: StreamEvent) => void;

export class StreamEventBus {
  private readonly listeners = new Set<StreamListener>();

  publish(event: StreamEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  subscribe(listener: StreamListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}
