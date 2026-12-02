import type { Trace } from "@apm/shared";

export const TRACE_STORE_CAPACITY = 50_000;

export class TraceStore {
  private readonly capacity: number;
  private readonly items: Trace[];
  private readonly byId = new Map<string, Trace>();
  private head = 0;
  private size = 0;

  constructor(capacity = TRACE_STORE_CAPACITY) {
    this.capacity = capacity;
    this.items = new Array<Trace>(capacity);
  }

  add(trace: Trace) {
    if (this.size < this.capacity) {
      this.items[(this.head + this.size) % this.capacity] = trace;
      this.size += 1;
    } else {
      const evicted = this.items[this.head];
      if (evicted) {
        this.byId.delete(evicted.id);
      }
      this.items[this.head] = trace;
      this.head = (this.head + 1) % this.capacity;
    }

    this.byId.set(trace.id, trace);
  }

  get(id: string): Trace | undefined {
    return this.byId.get(id);
  }

  all(): Trace[] {
    const out = new Array<Trace>(this.size);
    for (let index = 0; index < this.size; index += 1) {
      out[index] = this.items[(this.head + index) % this.capacity]!;
    }
    return out;
  }

  count(): number {
    return this.size;
  }
}
