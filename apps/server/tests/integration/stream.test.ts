import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { app } from "../../src/app";
import { createStreamRoutes } from "../../src/routes/stream";
import { StreamEventBus, StreamHub, streamEventBus, streamHub } from "../../src/stream";

type SseFrame = {
  id?: string;
  event?: string;
  data?: string;
};

function parseFrame(raw: string): SseFrame | null {
  const frame: SseFrame = {};
  for (const line of raw.split("\n")) {
    if (line.startsWith("id:")) {
      frame.id = line.slice(3).trim();
    } else if (line.startsWith("event:")) {
      frame.event = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      frame.data = line.slice(5).trim();
    }
  }
  return frame.id || frame.event || frame.data ? frame : null;
}

async function readUntil(
  response: Response,
  predicate: (frames: SseFrame[]) => boolean,
  timeoutMs = 5_000,
): Promise<SseFrame[]> {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  const frames: SseFrame[] = [];
  let buffer = "";
  const deadline = Date.now() + timeoutMs;

  try {
    while (Date.now() < deadline) {
      const result = await Promise.race([
        reader.read(),
        new Promise<{ done: true; value: undefined }>((resolve) =>
          setTimeout(() => resolve({ done: true, value: undefined }), deadline - Date.now()),
        ),
      ]);
      if (result.done || !result.value) {
        break;
      }
      buffer += decoder.decode(result.value, { stream: true });
      let index = buffer.indexOf("\n\n");
      while (index >= 0) {
        const raw = buffer.slice(0, index);
        buffer = buffer.slice(index + 2);
        const frame = parseFrame(raw);
        if (frame) {
          frames.push(frame);
        }
        if (predicate(frames)) {
          return frames;
        }
        index = buffer.indexOf("\n\n");
      }
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  return frames;
}

function ids(frames: SseFrame[]): string[] {
  return frames.map((frame) => frame.id).filter((id): id is string => id !== undefined);
}

describe("SSE stream replay", () => {
  it("replays missed events after Last-Event-ID without gaps or duplicates", async () => {
    const base = streamHub.latestId();
    const id = (offset: number) => String(base + offset);

    for (let index = 1; index <= 3; index += 1) {
      streamEventBus.publish({ type: "heartbeat", at: new Date().toISOString() });
    }

    const first = await app.request("/api/stream");
    expect(first.status).toBe(200);
    const firstFrames = await readUntil(first, (frames) => ids(frames).includes(id(2)));
    expect(ids(firstFrames).slice(0, 2)).toEqual([id(1), id(2)]);

    const second = await app.request("/api/stream", {
      headers: { "Last-Event-ID": id(2) },
    });
    streamEventBus.publish({ type: "heartbeat", at: new Date().toISOString() });
    const liveFrames = await readUntil(
      second,
      (frames) => ids(frames).includes(id(3)) && ids(frames).includes(id(4)),
    );
    expect([...ids(liveFrames)].sort()).toEqual([id(3), id(4)]);

    const combined = [...ids(firstFrames), ...ids(liveFrames)];
    expect([...new Set(combined)].sort()).toEqual([id(1), id(2), id(3), id(4)]);
  });

  it("signals a server restart with a new boot id and restarts the id sequence", async () => {
    const bootIdOf = (frames: SseFrame[]) => {
      const boot = frames.find((frame) => frame.event === "boot");
      return boot?.data ? (JSON.parse(boot.data) as { bootId: string }).bootId : null;
    };

    // "Server A": its own bus + hub, mounted on a fresh Hono app.
    const busA = new StreamEventBus();
    const hubA = new StreamHub(busA);
    const appA = new Hono().route("/api", createStreamRoutes(hubA));
    busA.publish({ type: "heartbeat", at: new Date().toISOString() });
    busA.publish({ type: "heartbeat", at: new Date().toISOString() });

    const first = await appA.request("/api/stream");
    const firstFrames = await readUntil(first, (frames) =>
      frames.some((frame) => frame.event === "boot"),
    );
    const bootA = bootIdOf(firstFrames);
    expect(bootA).toBeTruthy();
    expect(hubA.latestId()).toBe(2);

    // "Server B" (the restart): new bus + hub => new bootId and ids restart at 1.
    const busB = new StreamEventBus();
    const hubB = new StreamHub(busB);
    const appB = new Hono().route("/api", createStreamRoutes(hubB));

    // The client reconnects with its stale cursor from before the restart.
    const second = await appB.request("/api/stream", {
      headers: { "Last-Event-ID": "2" },
    });
    busB.publish({ type: "heartbeat", at: new Date().toISOString() });
    busB.publish({ type: "heartbeat", at: new Date().toISOString() });

    const secondFrames = await readUntil(
      second,
      (frames) => ids(frames).length >= 2,
      5_000,
    );

    const bootB = bootIdOf(secondFrames);
    expect(bootB).toBeTruthy();
    expect(bootB).not.toBe(bootA);

    // Fresh boot: ids restart at 1 with no replay of the old sequence and no gaps.
    expect(ids(secondFrames)).toEqual(["1", "2"]);
    expect(new Set(ids(secondFrames)).size).toBe(ids(secondFrames).length);
  });

  it("replays only the most recent events to a fresh connection", async () => {
    const bus = new StreamEventBus();
    const hub = new StreamHub(bus);
    const freshApp = new Hono().route("/api", createStreamRoutes(hub));

    const base = hub.latestId();
    for (let index = 1; index <= 80; index += 1) {
      bus.publish({ type: "heartbeat", at: new Date().toISOString() });
    }
    const expectedTail = Array.from(
      { length: 50 },
      (_, index) => String(base + 31 + index),
    );

    const fresh = await freshApp.request("/api/stream");
    const freshFrames = await readUntil(
      fresh,
      (frames) => ids(frames).length >= 50,
    );
    expect(ids(freshFrames)).toEqual(expectedTail);

    const resumed = await freshApp.request("/api/stream", {
      headers: { "Last-Event-ID": String(base + 10) },
    });
    bus.publish({ type: "heartbeat", at: new Date().toISOString() });
    const resumedFrames = await readUntil(
      resumed,
      (frames) => ids(frames).includes(String(base + 80)) &&
        ids(frames).includes(String(base + 81)),
    );
    const resumedIds = [...ids(resumedFrames)].sort(
      (a, b) => Number(a) - Number(b),
    );
    expect(resumedIds).toEqual(
      Array.from({ length: 71 }, (_, index) => String(base + 11 + index)),
    );
  });
});
