# 0004: Batch stream events before rendering

## Status

Accepted

## Context

The simulator emits roughly three traces per second, plus scenario and anomaly events. If every SSE message triggered a React state update, the live feed would re-render several times a second, the table would churn under the pointer, and screen readers would be tempted to announce each row. Rendering per event also makes pause/resume semantics awkward because "new since you paused" has no clean boundary.

## Decision

The stream client buffers incoming trace events and flushes them into state on a fixed 250 ms interval. Scenario and anomaly events ride the same flush. While paused, events keep buffering (bounded) and `pendingCount` reports how many are waiting; resume flushes immediately. The UI renders at most 200 rows even though the client retains up to 500 traces.

## Why

Coalescing turns a burst of messages into one render per interval, which keeps the feed smooth at mock traffic rates and gives pause a meaningful "N new" count. Batching also bounds how often `useSyncExternalStore` notifies subscribers, so unrelated components do not re-render on every event.

## Tradeoff

A trace can be up to 250 ms stale when it appears, which is invisible at monitoring scale but would matter for a sub-second alerting UI. The interval and row caps are constants today; if traffic grows, the batch window or caps need to become configurable rather than tuned by editing the client.
