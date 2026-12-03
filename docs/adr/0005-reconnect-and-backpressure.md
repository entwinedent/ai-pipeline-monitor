# 0005: Reconnect, resume, and backpressure for the SSE stream

## Status

Accepted

## Context

The live feed must survive network drops, laptop sleep, server restarts, and slow clients. `EventSource` reconnects on its own, but it cannot send a `Last-Event-ID` header, does not back off intelligently, and will happily overwhelm a client that falls behind. The server also cannot trust that a client will keep up.

## Decision

The server assigns every stream event a monotonic id and keeps a bounded replay buffer of the last 1,000 events. Each hub has a random `bootId` emitted as an id-less `boot` frame on connect, so a client can detect a server restart (ids restart at 1) and reset its cursor instead of resuming against a dead sequence. `/api/stream` accepts resume state via `Last-Event-ID` or a `lastEventId` query parameter (the query fallback exists because browser `EventSource` cannot set headers). A resume replays every missed event; a fresh connection with no cursor replays only the last 50, because replaying the whole 1,000-event buffer on every page load cost ~650 KiB and forced a single huge React flush (measured on `/live`). The server sends `retry: 3000` and emits id-less heartbeats every 15 seconds. Each client gets a bounded queue of 500 events; overflow aborts the stream so the client reconnects and resumes from its last id. The web client uses exponential backoff with jitter, closes the stream while the tab is hidden, and reopens it on return with the last received id. Trace rows are deduplicated by trace id on flush as a second guard against replay overlaps.

## Why

Id-based replay turns reconnect into "give me everything after N" instead of "hope the socket stayed up," which is what makes the live feed feel continuous across drops. Bounding both the server buffer and the per-client queue keeps memory flat and turns overload into a reconnect rather than an unbounded queue.

## Tradeoff

The query-parameter resume leaks the cursor into URLs and logs, which is acceptable here because the stream is unauthenticated mock data. If the client falls more than 1,000 events behind, the replay buffer no longer covers the gap and the client silently misses the oldest events; a production version would surface that gap explicitly or persist a durable log.
