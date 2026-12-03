import type { TraceStreamStatus } from "./stream";

export type ApiCallRecord = {
  id: number;
  at: string;
  method: string;
  path: string;
  status: number | null;
  durationMs: number;
  ok: boolean;
};

export type StreamRecord = {
  id: number;
  url: string;
  status: TraceStreamStatus;
  openedAt: string;
};

export type NetworkSnapshot = {
  calls: ApiCallRecord[];
  streams: StreamRecord[];
};

const MAX_CALLS = 50;
const MAX_STREAMS = 20;

class NetworkMonitor {
  private state: NetworkSnapshot = { calls: [], streams: [] };
  private readonly listeners = new Set<() => void>();
  private seq = 0;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getState = (): NetworkSnapshot => this.state;

  recordCall(record: Omit<ApiCallRecord, "id" | "at">): void {
    this.seq += 1;
    const call: ApiCallRecord = {
      id: this.seq,
      at: new Date().toISOString(),
      ...record,
    };
    this.state = { ...this.state, calls: [call, ...this.state.calls].slice(0, MAX_CALLS) };
    this.emit();
  }

  openStream(url: string): number {
    this.seq += 1;
    const stream: StreamRecord = {
      id: this.seq,
      url,
      status: "connecting",
      openedAt: new Date().toISOString(),
    };
    this.state = {
      ...this.state,
      streams: [...this.state.streams, stream].slice(-MAX_STREAMS),
    };
    this.emit();
    return stream.id;
  }

  setStreamStatus(id: number, status: TraceStreamStatus): void {
    this.state = {
      ...this.state,
      streams: this.state.streams.map((stream) =>
        stream.id === id ? { ...stream, status } : stream,
      ),
    };
    this.emit();
  }

  closeStream(id: number): void {
    this.state = {
      ...this.state,
      streams: this.state.streams.filter((stream) => stream.id !== id),
    };
    this.emit();
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export const networkMonitor = new NetworkMonitor();
