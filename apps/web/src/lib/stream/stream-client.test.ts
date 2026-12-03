import type { Trace } from "@apm/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createStreamClient,
  type EventSourceLike,
  type VisibilityLike,
} from "./stream-client";

class FakeEventSource implements EventSourceLike {
  static instances: FakeEventSource[] = [];

  readyState = 0;
  onopen: ((event: unknown) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  private readonly listeners = new Map<
    string,
    ((event: { data: string; lastEventId: string }) => void)[]
  >();

  constructor(readonly url: string) {
    FakeEventSource.instances.push(this);
  }

  addEventListener(
    type: string,
    listener: (event: { data: string; lastEventId: string }) => void,
  ): void {
    const list = this.listeners.get(type) ?? [];
    list.push(listener);
    this.listeners.set(type, list);
  }

  emit(type: string, data: string, lastEventId = ""): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener({ data, lastEventId });
    }
  }

  open(): void {
    this.readyState = 1;
    this.onopen?.({});
  }

  close(): void {
    this.readyState = 2;
  }

  failClosed(): void {
    this.readyState = 2;
    this.onerror?.({});
  }
}

class FakeVisibility implements VisibilityLike {
  hidden = false;
  private readonly listeners = new Set<() => void>();

  isHidden(): boolean {
    return this.hidden;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    for (const listener of this.listeners) {
      listener();
    }
  }
}

function trace(id: string): Trace {
  return {
    id,
    createdAt: "2026-01-01T00:00:00.000Z",
    model: "apm-small",
    inputTokens: 100,
    outputTokens: 50,
    costUsd: 0.001,
    totalLatencyMs: 100,
    status: "ok",
    stages: [{ name: "retrieve", startOffsetMs: 0, durationMs: 10, status: "ok" }],
    scores: { groundedness: 0.8, relevance: 0.8 },
    guardrailFlagged: false,
    feedback: "up",
  };
}

function traceEvent(id: string): string {
  return JSON.stringify({ type: "trace", trace: trace(id) });
}

function makeClient() {
  const visibility = new FakeVisibility();
  const client = createStreamClient({
    url: "/api/stream",
    createEventSource: (url) => new FakeEventSource(url),
    visibility,
    random: () => 0.5,
  });
  return { client, visibility };
}

function latestSource(): FakeEventSource {
  return FakeEventSource.instances[FakeEventSource.instances.length - 1]!;
}

describe("createStreamClient", () => {
  beforeEach(() => {
    FakeEventSource.instances = [];
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("validates messages, batches flushes, and drops invalid events", () => {
    const { client } = makeClient();
    client.start();
    const source = latestSource();
    source.open();

    source.emit("trace", traceEvent("trace-1"), "1");
    source.emit("trace", "{not json", "2");
    source.emit("trace", JSON.stringify({ type: "trace", trace: { bad: true } }), "3");

    expect(client.getState().status).toBe("live");
    expect(client.getState().droppedCount).toBe(2);
    expect(client.getState().traces).toHaveLength(0);
    expect(client.getState().pendingCount).toBe(1);

    vi.advanceTimersByTime(250);

    expect(client.getState().traces.map((item) => item.id)).toEqual(["trace-1"]);
    expect(client.getState().pendingCount).toBe(0);
    expect(client.getState().lastEventId).toBe(3);

    client.destroy();
  });

  it("buffers while paused and flushes on resume", () => {
    const { client } = makeClient();
    client.start();
    const source = latestSource();
    source.open();

    client.pause();
    source.emit("trace", traceEvent("trace-1"), "1");
    source.emit("trace", traceEvent("trace-2"), "2");
    vi.advanceTimersByTime(500);

    expect(client.getState().paused).toBe(true);
    expect(client.getState().traces).toHaveLength(0);
    expect(client.getState().pendingCount).toBe(2);

    client.resume();

    expect(client.getState().traces.map((item) => item.id)).toEqual(["trace-2", "trace-1"]);
    expect(client.getState().pendingCount).toBe(0);

    client.destroy();
  });

  it("rebuilds a closed stream with backoff", () => {
    const { client } = makeClient();
    client.start();
    latestSource().open();
    expect(client.getState().status).toBe("live");

    latestSource().failClosed();

    expect(client.getState().status).toBe("reconnecting");
    expect(FakeEventSource.instances).toHaveLength(1);

    vi.advanceTimersByTime(999);
    expect(FakeEventSource.instances).toHaveLength(1);

    vi.advanceTimersByTime(1);
    expect(FakeEventSource.instances).toHaveLength(2);
    expect(client.getState().status).toBe("reconnecting");

    latestSource().open();
    expect(client.getState().status).toBe("live");

    client.destroy();
  });

  it("restarts after destroy, as StrictMode remounts require", () => {
    const { client } = makeClient();
    client.start();
    latestSource().open();
    client.destroy();

    client.start();
    const second = latestSource();
    expect(FakeEventSource.instances.length).toBeGreaterThanOrEqual(2);
    second.open();
    expect(client.getState().status).toBe("live");

    client.destroy();
  });

  it("resets cursor and buffer when a new boot id arrives", () => {
    const { client } = makeClient();
    client.start();
    const source = latestSource();
    source.open();

    source.emit("boot", JSON.stringify({ bootId: "boot-1" }), "");
    source.emit("trace", traceEvent("trace-1"), "1");
    vi.advanceTimersByTime(250);
    expect(client.getState().traces.map((t) => t.id)).toEqual(["trace-1"]);
    expect(client.getState().lastEventId).toBe(1);

    source.emit("boot", JSON.stringify({ bootId: "boot-2" }), "");
    expect(client.getState().traces).toEqual([]);
    expect(client.getState().lastEventId).toBe(0);

    source.emit("trace", traceEvent("trace-1"), "1");
    source.emit("trace", traceEvent("trace-2"), "2");
    vi.advanceTimersByTime(250);
    expect(client.getState().traces.map((t) => t.id)).toEqual(["trace-2", "trace-1"]);

    client.destroy();
  });

  it("dedupes traces by trace id across flushes", () => {
    const { client } = makeClient();
    client.start();
    const source = latestSource();
    source.open();
    source.emit("boot", JSON.stringify({ bootId: "boot-1" }), "");

    source.emit("trace", traceEvent("trace-1"), "1");
    vi.advanceTimersByTime(250);
    source.emit("trace", traceEvent("trace-1"), "2");
    vi.advanceTimersByTime(250);

    expect(client.getState().traces.map((t) => t.id)).toEqual(["trace-1"]);
    client.destroy();
  });

  it("closes when hidden and resumes with lastEventId", () => {
    const { client, visibility } = makeClient();
    client.start();
    const first = latestSource();
    first.open();
    first.emit("trace", traceEvent("trace-1"), "7");
    vi.advanceTimersByTime(250);
    expect(client.getState().lastEventId).toBe(7);

    visibility.setHidden(true);

    expect(first.readyState).toBe(2);
    expect(client.getState().status).toBe("offline");

    visibility.setHidden(false);

    const second = latestSource();
    expect(second).not.toBe(first);
    expect(second.url).toContain("lastEventId=7");

    client.destroy();
  });
});
