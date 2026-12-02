import { describe, expect, it } from "vitest";
import { StreamEventBus } from "../../src/stream/event-bus";
import { STREAM_BUFFER_SIZE, StreamHub } from "../../src/stream/stream-hub";

const heartbeat = { type: "heartbeat", at: "2024-01-01T00:00:00.000Z" } as const;

describe("StreamHub", () => {
  it("assigns monotonically increasing ids and replays buffered events", () => {
    const bus = new StreamEventBus();
    const hub = new StreamHub(bus);

    bus.publish(heartbeat);
    bus.publish(heartbeat);

    expect(hub.latestId()).toBe(2);
    expect(hub.eventsBetween(0, 2).map((item) => item.id)).toEqual([1, 2]);
    expect(hub.eventsBetween(1, 2).map((item) => item.id)).toEqual([2]);
  });

  it("keeps only the latest buffered events", () => {
    const bus = new StreamEventBus();
    const hub = new StreamHub(bus);

    for (let index = 0; index < STREAM_BUFFER_SIZE + 5; index += 1) {
      bus.publish(heartbeat);
    }

    expect(hub.latestId()).toBe(STREAM_BUFFER_SIZE + 5);
    const buffered = hub.eventsBetween(0, hub.latestId());
    expect(buffered).toHaveLength(STREAM_BUFFER_SIZE);
    expect(buffered[0]?.id).toBe(6);
  });
});
