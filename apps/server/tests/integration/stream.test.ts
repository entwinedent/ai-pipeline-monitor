import { describe, expect, it } from "vitest";
import { app } from "../../src/app";
import { streamEventBus, streamHub } from "../../src/stream";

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
});
