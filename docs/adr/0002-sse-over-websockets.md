# 0002: Server-Sent Events over WebSockets for the live feed

## Status

Accepted

## Context

The live feed only needs the server to push new traces and metric ticks to the browser. The client does not need to stream data back to the server for that feature, and the payloads are small JSON objects that already match the shared zod contract.

## Decision

Use Server-Sent Events for the live feed when streaming lands in Module 3. Keep WebSockets in reserve for a future bidirectional control channel, but do not add them for telemetry.

## Why

SSE is one-directional, which matches the data flow exactly. It reconnects automatically through `EventSource`, supports `Last-Event-ID` resume semantics, and runs over plain HTTP so it works through the same dev proxy and hosting path as the REST API. Hono can emit an SSE stream without extra protocol plumbing.

## Tradeoff

SSE cannot carry client-to-server messages and is less flexible than WebSockets for multiplexed binary protocols. That is acceptable here because the dashboard only consumes events; if we later need interactive commands or presence, WebSockets remain the fallback.
