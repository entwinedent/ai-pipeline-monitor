# 0003: Validate at the boundary with zod

## Status

Accepted

## Context

The mock server, the React client, and the shared contract all describe the same trace and API shapes. Without runtime validation, a schema change can compile on one side and fail silently on the other until someone notices bad data in the UI.

## Decision

Use the shared zod schemas as the boundary contract. The server validates inbound query params and, outside production, validates outbound responses before sending them. The web client validates every API response through `request()` before it reaches React Query.

## Why

Validation at the edge turns contract drift into a loud, typed failure instead of a subtle UI bug. Zod gives us runtime checks plus inferred TypeScript types from one definition, so the server payload, client parser, and frontend types cannot drift apart.

## Tradeoff

Parsing adds a small runtime cost and means the server validates some responses twice in development. That cost is negligible at mock scale and is worth it because it catches server-side contract bugs during local development and tests.
