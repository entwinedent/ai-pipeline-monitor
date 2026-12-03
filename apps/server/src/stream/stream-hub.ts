import { randomUUID } from "node:crypto";
import type { StreamEvent } from "@apm/shared";
import type { StreamEventBus } from "./event-bus";

export const STREAM_BUFFER_SIZE = 1_000;

export type SequencedStreamEvent = {
  id: number;
  event: StreamEvent;
};

export class StreamHub {
  readonly bootId = randomUUID();
  private sequence = 0;
  private readonly buffer: SequencedStreamEvent[] = [];
  private readonly listeners = new Set<(item: SequencedStreamEvent) => void>();

  constructor(bus: StreamEventBus) {
    bus.subscribe((event) => this.ingest(event));
  }

  latestId(): number {
    return this.sequence;
  }

  subscribe(listener: (item: SequencedStreamEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  eventsBetween(afterId: number, throughId: number): SequencedStreamEvent[] {
    return this.buffer.filter((item) => item.id > afterId && item.id <= throughId);
  }

  private ingest(event: StreamEvent): void {
    this.sequence += 1;
    const item: SequencedStreamEvent = { id: this.sequence, event };
    this.buffer.push(item);
    if (this.buffer.length > STREAM_BUFFER_SIZE) {
      this.buffer.splice(0, this.buffer.length - STREAM_BUFFER_SIZE);
    }
    for (const listener of this.listeners) {
      listener(item);
    }
  }
}
