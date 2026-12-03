import { streamSSE } from "hono/streaming";
import { Hono } from "hono";
import { env } from "../config/env";
import { streamHub, type SequencedStreamEvent, type StreamHub as StreamHubType } from "../stream";
import { clientIp } from "../utils/cors";

const MAX_CLIENT_QUEUE = 500;
const HEARTBEAT_MS = 15_000;
const RETRY_MS = 3_000;
const FRESH_REPLAY_LIMIT = 50;
const STREAM_503_RETRY_AFTER = "30";

function parseLastEventId(value: string | undefined): number {
  const parsed = Number.parseInt(value ?? "0", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function createStreamRoutes(hub: StreamHubType = streamHub) {
  const routes = new Hono();
  const openStreams = new Set<() => void>();
  const connectionsByIp = new Map<string, number>();
  let totalConnections = 0;

  const releaseSlot = (ip: string) => {
    totalConnections -= 1;
    const count = (connectionsByIp.get(ip) ?? 1) - 1;
    if (count <= 0) {
      connectionsByIp.delete(ip);
    } else {
      connectionsByIp.set(ip, count);
    }
  };

  routes.get("/stream", (c) => {
    c.header("Cache-Control", "no-cache");
    // Tell nginx-style proxies not to buffer the event stream.
    c.header("X-Accel-Buffering", "no");

    const ip = clientIp(c);
    const perIp = connectionsByIp.get(ip) ?? 0;
    if (perIp >= env.SSE_MAX_PER_IP || totalConnections >= env.SSE_MAX_TOTAL) {
      c.header("Retry-After", STREAM_503_RETRY_AFTER);
      return c.json(
        { error: { code: "too_many_streams", message: "Too many live connections" } },
        503,
      );
    }
    connectionsByIp.set(ip, perIp + 1);
    totalConnections += 1;

    return streamSSE(c, async (stream) => {
      const lastEventId = parseLastEventId(
        c.req.header("Last-Event-ID") ?? c.req.query("lastEventId"),
      );
      const throughId = hub.latestId();
      const queue: SequencedStreamEvent[] = [];
      let pumping = false;
      let overflow = false;
      let slotReleased = false;
      const release = () => {
        if (!slotReleased) {
          slotReleased = true;
          releaseSlot(ip);
        }
      };

      const isFinished = () => overflow || stream.closed || stream.aborted;
      const closeStream = () => {
        release();
        if (!stream.closed && !stream.aborted) {
          stream.abort();
        }
      };
      openStreams.add(closeStream);

      const writeItem = async (item: SequencedStreamEvent) => {
        await stream.writeSSE({
          event: item.event.type,
          id: String(item.id),
          data: JSON.stringify(item.event),
        });
      };

      const pump = async () => {
        if (pumping) {
          return;
        }
        pumping = true;
        try {
          while (queue.length > 0 && !isFinished()) {
            await writeItem(queue.shift()!);
          }
        } finally {
          pumping = false;
          if (queue.length > 0 && !isFinished()) {
            void pump();
          }
        }
      };

      const unsubscribe = hub.subscribe((item) => {
        if (isFinished()) {
          return;
        }
        queue.push(item);
        if (queue.length > MAX_CLIENT_QUEUE) {
          overflow = true;
          stream.abort();
          return;
        }
        void pump();
      });

      await stream.write(`retry: ${RETRY_MS}\n\n`);
      await stream.writeSSE({
        event: "boot",
        data: JSON.stringify({ bootId: hub.bootId }),
      });

      const missedAll = hub.eventsBetween(lastEventId, throughId);
      const missed = lastEventId === 0 ? missedAll.slice(-FRESH_REPLAY_LIMIT) : missedAll;
      for (const item of missed) {
        if (isFinished()) {
          break;
        }
        await writeItem(item);
      }

      if (!isFinished()) {
        const heartbeat = setInterval(() => {
          if (stream.closed || stream.aborted || overflow) {
            return;
          }
          void stream.writeSSE({
            event: "heartbeat",
            data: JSON.stringify({ type: "heartbeat", at: new Date().toISOString() }),
          });
        }, HEARTBEAT_MS);

        if (!stream.aborted && !stream.closed) {
          await new Promise<void>((resolve) => {
            stream.onAbort(() => resolve());
          });
        }
        clearInterval(heartbeat);
      }

      unsubscribe();
      openStreams.delete(closeStream);
      release();
    });
  });

  // Test-only hook: lets e2e tests force-close every open SSE connection to
  // exercise client reconnect/replay. Never registered outside test mode.
  if (env.NODE_ENV === "test" || process.env.APM_TEST_HOOKS === "1") {
    routes.post("/test/abort-streams", (c) => {
      const count = openStreams.size;
      for (const close of [...openStreams]) {
        close();
      }
      return c.json({ aborted: count });
    });
  }

  return routes;
}

export const streamRoutes = createStreamRoutes(streamHub);
