import { streamEventSchema, type StreamEvent, type Trace } from "@apm/shared";
import { networkMonitor } from "../network-monitor";

export type TraceStreamStatus = "connecting" | "live" | "reconnecting" | "offline";

export type TraceStreamState = {
  status: TraceStreamStatus;
  traces: Trace[];
  events: StreamEvent[];
  pendingCount: number;
  droppedCount: number;
  paused: boolean;
  lastEventId: number;
};

export interface EventSourceLike {
  readyState: number;
  onopen: ((event: unknown) => void) | null;
  onerror: ((event: unknown) => void) | null;
  addEventListener(
    type: string,
    listener: (event: { data: string; lastEventId: string }) => void,
  ): void;
  close(): void;
}

export interface VisibilityLike {
  isHidden(): boolean;
  subscribe(listener: () => void): () => void;
}

export interface StreamClientOptions {
  url: string;
  createEventSource?: (url: string) => EventSourceLike;
  visibility?: VisibilityLike;
  batchMs?: number;
  maxTraces?: number;
  reconnectBaseMs?: number;
  reconnectMaxMs?: number;
  random?: () => number;
}

const EVENT_TYPES = ["trace", "scenario", "anomaly", "heartbeat", "boot"] as const;
const EVENT_SOURCE_CLOSED = 2;
const MAX_EVENTS = 200;

function defaultVisibility(): VisibilityLike {
  if (typeof document === "undefined") {
    return { isHidden: () => false, subscribe: () => () => undefined };
  }
  return {
    isHidden: () => document.visibilityState === "hidden",
    subscribe: (listener) => {
      document.addEventListener("visibilitychange", listener);
      return () => document.removeEventListener("visibilitychange", listener);
    },
  };
}

function subscribeOnlineStatus(handler: (online: boolean) => void): () => void {
  if (typeof window === "undefined") {
    return () => undefined;
  }
  const onOffline = () => handler(false);
  const onOnline = () => handler(true);
  window.addEventListener("offline", onOffline);
  window.addEventListener("online", onOnline);
  return () => {
    window.removeEventListener("offline", onOffline);
    window.removeEventListener("online", onOnline);
  };
}

function defaultCreateEventSource(url: string): EventSourceLike {
  return new EventSource(url) as unknown as EventSourceLike;
}

function isBootPayload(raw: unknown): raw is { bootId: string } {
  return (
    typeof raw === "object" &&
    raw !== null &&
    "bootId" in raw &&
    typeof (raw as { bootId?: unknown }).bootId === "string"
  );
}

export class TraceStreamClient {
  private readonly options: Required<
    Pick<
      StreamClientOptions,
      | "url"
      | "createEventSource"
      | "visibility"
      | "batchMs"
      | "maxTraces"
      | "reconnectBaseMs"
      | "reconnectMaxMs"
      | "random"
    >
  >;
  private state: TraceStreamState;
  private readonly listeners = new Set<() => void>();
  private buffer: Trace[] = [];
  private pendingEvents: StreamEvent[] = [];
  private eventSource: EventSourceLike | null = null;
  private flushTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private unsubscribeVisibility: (() => void) | null = null;
  private unsubscribeOnlineStatus: (() => void) | null = null;
  private attempt = 0;
  private everOpened = false;
  private started = false;
  private destroyed = false;
  private hiddenClosed = false;
  private lastEventId = 0;
  private streamMonitorId: number | null = null;
  private bootId: string | null = null;

  constructor(options: StreamClientOptions) {
    this.options = {
      url: options.url,
      createEventSource: options.createEventSource ?? defaultCreateEventSource,
      visibility: options.visibility ?? defaultVisibility(),
      batchMs: options.batchMs ?? 250,
      maxTraces: options.maxTraces ?? 500,
      reconnectBaseMs: options.reconnectBaseMs ?? 1_000,
      reconnectMaxMs: options.reconnectMaxMs ?? 30_000,
      random: options.random ?? Math.random,
    };
    this.state = {
      status: "offline",
      traces: [],
      events: [],
      pendingCount: 0,
      droppedCount: 0,
      paused: false,
      lastEventId: 0,
    };
  }

  getState = (): TraceStreamState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  start(): void {
    this.destroyed = false;
    if (this.started) {
      return;
    }
    this.started = true;
    this.unsubscribeVisibility = this.options.visibility.subscribe(this.onVisibilityChange);
    this.unsubscribeOnlineStatus = subscribeOnlineStatus(this.handleOnlineStatus);
    this.flushTimer = setInterval(() => this.flush(), this.options.batchMs);
    this.connect();
  }

  destroy(): void {
    this.destroyed = true;
    this.started = false;
    this.unsubscribeVisibility?.();
    this.unsubscribeVisibility = null;
    this.unsubscribeOnlineStatus?.();
    this.unsubscribeOnlineStatus = null;
    if (this.flushTimer !== null) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.closeSource();
  }

  pause(): void {
    this.state = { ...this.state, paused: true };
    this.emit();
  }

  resume(): void {
    this.state = { ...this.state, paused: false };
    this.emit();
    this.flush();
  }

  private connect(): void {
    if (this.destroyed || this.hiddenClosed) {
      return;
    }
    this.closeSource();
    this.setStatus(this.everOpened ? "reconnecting" : "connecting");

    const url = this.streamUrl();
    const source = this.options.createEventSource(url);
    this.eventSource = source;
    this.streamMonitorId = networkMonitor.openStream(url);
    source.onopen = () => {
      if (source !== this.eventSource) {
        return;
      }
      this.everOpened = true;
      this.attempt = 0;
      this.setStatus("live");
    };
    source.onerror = () => this.handleError(source);
    for (const type of EVENT_TYPES) {
      source.addEventListener(type, (event) => this.handleMessage(event));
    }
  }

  // An open SSE socket produces no error event when the OS drops connectivity,
  // so the browser's online/offline events drive the "offline" status. On
  // "online" we reconnect immediately instead of waiting out backoff.
  private handleOnlineStatus = (online: boolean): void => {
    if (this.destroyed || this.hiddenClosed) {
      return;
    }
    if (!online) {
      this.closeSource();
      if (this.reconnectTimer !== null) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
      this.setStatus("offline");
      return;
    }
    if (this.state.status === "offline") {
      this.connect();
    }
  };

  private handleError(source: EventSourceLike): void {
    if (source !== this.eventSource || this.destroyed || this.hiddenClosed) {
      return;
    }
    if (source.readyState === EVENT_SOURCE_CLOSED) {
      this.closeSource();
      this.setStatus("offline");
      this.scheduleReconnect();
      return;
    }
    this.setStatus("reconnecting");
  }

  private scheduleReconnect(): void {
    if (this.destroyed || this.hiddenClosed || this.reconnectTimer !== null) {
      return;
    }
    this.attempt += 1;
    const exponential = this.options.reconnectBaseMs * 2 ** Math.min(this.attempt - 1, 30);
    const delay = Math.min(
      this.options.reconnectMaxMs,
      exponential * (0.5 + this.options.random()),
    );
    this.setStatus("reconnecting");
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  private handleMessage(event: { data: string; lastEventId: string }): void {
    if (event.lastEventId) {
      const parsed = Number(event.lastEventId);
      if (Number.isFinite(parsed)) {
        this.lastEventId = parsed;
        this.state = { ...this.state, lastEventId: parsed };
      }
    }

    let raw: unknown;
    try {
      raw = JSON.parse(event.data);
    } catch {
      this.recordDrop();
      return;
    }

    if (isBootPayload(raw)) {
      this.handleBoot(raw.bootId);
      return;
    }

    const result = streamEventSchema.safeParse(raw);
    if (!result.success) {
      this.recordDrop();
      return;
    }

    const parsedEvent = result.data;
    if (parsedEvent.type === "trace") {
      this.buffer.unshift(parsedEvent.trace);
      if (this.buffer.length > this.options.maxTraces) {
        this.buffer.length = this.options.maxTraces;
      }
      if (this.state.pendingCount !== this.buffer.length) {
        this.state = { ...this.state, pendingCount: this.buffer.length };
        this.emit();
      }
      return;
    }

    if (parsedEvent.type === "scenario" || parsedEvent.type === "anomaly") {
      this.pendingEvents.unshift(parsedEvent);
      if (this.pendingEvents.length > MAX_EVENTS) {
        this.pendingEvents.length = MAX_EVENTS;
      }
    }
  }

  private handleBoot(bootId: string): void {
    if (this.bootId === bootId) {
      return;
    }
    const isNewBoot = this.bootId !== null;
    this.bootId = bootId;
    if (!isNewBoot) {
      return;
    }
    this.lastEventId = 0;
    this.buffer = [];
    this.pendingEvents = [];
    this.state = {
      ...this.state,
      traces: [],
      events: [],
      pendingCount: 0,
      lastEventId: 0,
    };
    this.emit();
  }

  private recordDrop(): void {
    this.state = { ...this.state, droppedCount: this.state.droppedCount + 1 };
    this.emit();
  }

  private flush(): void {
    if (this.state.paused) {
      return;
    }
    if (this.buffer.length === 0 && this.pendingEvents.length === 0) {
      if (this.state.pendingCount !== 0) {
        this.state = { ...this.state, pendingCount: 0 };
        this.emit();
      }
      return;
    }
    const incoming = this.buffer;
    this.buffer = [];
    const events = [...this.pendingEvents, ...this.state.events].slice(0, MAX_EVENTS);
    this.pendingEvents = [];
    const existingIds = new Set(this.state.traces.map((trace) => trace.id));
    const fresh: Trace[] = [];
    for (const trace of incoming) {
      if (!existingIds.has(trace.id)) {
        existingIds.add(trace.id);
        fresh.push(trace);
      }
    }
    const traces =
      fresh.length > 0
        ? [...fresh, ...this.state.traces].slice(0, this.options.maxTraces)
        : this.state.traces;
    this.state = { ...this.state, traces, events, pendingCount: 0 };
    this.emit();
  }

  private onVisibilityChange = (): void => {
    const hidden = this.options.visibility.isHidden();
    if (hidden && !this.hiddenClosed) {
      this.hiddenClosed = true;
      if (this.reconnectTimer !== null) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
      this.closeSource();
      this.setStatus("offline");
      return;
    }
    if (!hidden && this.hiddenClosed) {
      this.hiddenClosed = false;
      this.connect();
    }
  };

  private closeSource(): void {
    const source = this.eventSource;
    this.eventSource = null;
    source?.close();
    if (this.streamMonitorId !== null) {
      networkMonitor.closeStream(this.streamMonitorId);
      this.streamMonitorId = null;
    }
  }

  private setStatus(status: TraceStreamStatus): void {
    if (this.streamMonitorId !== null) {
      networkMonitor.setStreamStatus(this.streamMonitorId, status);
    }
    if (this.state.status === status) {
      return;
    }
    this.state = { ...this.state, status };
    this.emit();
  }

  private streamUrl(): string {
    if (this.lastEventId <= 0) {
      return this.options.url;
    }
    const separator = this.options.url.includes("?") ? "&" : "?";
    return `${this.options.url}${separator}lastEventId=${this.lastEventId}`;
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export function createStreamClient(options: StreamClientOptions): TraceStreamClient {
  return new TraceStreamClient(options);
}
