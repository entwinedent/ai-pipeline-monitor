# Data model

All wire types are Zod schemas in `packages/shared/src/schemas/` (`zod/mini`). TypeScript types are `z.infer` of those schemas.

## Trace (`schemas/trace.ts`)

```ts
{
  id: string;                    // trace_<seq>_<rand>
  createdAt: string;             // ISO datetime
  model: string;                 // e.g. "apm-mid"
  inputTokens: number; outputTokens: number;
  costUsd: number;
  totalLatencyMs: number;
  status: "ok" | "error" | "timeout";
  failedStage?: "retrieve" | "rerank" | "generate" | "guardrail";
  stages: Array<{
    name: Stage; startOffsetMs: number; durationMs: number;
    status: "ok" | "error" | "timeout"; costUsd?: number; error?: string;
  }>;   // costUsd = what that stage billed; trace.costUsd = sum (ADR 0009)
  scores: { groundedness: number; relevance: number };  // 0..1
  guardrailFlagged: boolean;
  guardrailReason?: "pii" | "toxicity" | "ungrounded" | "off-topic" | "prompt-injection";
  feedback?: "up" | "down";
}
```

`guardrailReason` is optional for backward compatibility (ADR 0008).

## API surface

| Endpoint                                               | Notes                                                                                                                                    |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/traces`                                      | Filters: status, model, failedStage, minLatencyMs, guardrailFlagged, guardrailReason, from/to. Sort + cursor pagination (`limit` ≤ 200). |
| `GET /api/traces/:id`                                  | Single trace; 404 typed as `trace_not_found`.                                                                                            |
| `GET /api/metrics/summary`                             | Window aggregates: counts, error rate, p50/p95/p99, cost, avg scores.                                                                    |
| `GET /api/metrics/timeseries`                          | `windowMinutes`, `bucketSeconds` → latency/error/cost/quality buckets.                                                                   |
| `GET /api/metrics/quality`                             | Guardrail totals, reason counts, per-model breakdown, bucketed series, 10-bin score histograms.                                          |
| `GET /api/metrics/cost`                                | Cost totals (avg/p50/p95), per-model and per-stage breakdown, error spend by status/failed stage, cost timeseries.                       |
| `GET /api/anomalies`                                   | Detector records (open + resolved).                                                                                                      |
| `GET /api/scenarios`, `POST /api/scenarios/:name/start | stop`                                                                                                                                    | Scenario control. |
| `GET /api/stream`                                      | SSE: `trace`, `scenario`, `anomaly`, `heartbeat` events with monotonic IDs.                                                              |
| `GET /api/health`                                      | Liveness + uptime.                                                                                                                       |

Errors use `{ error: { code, message } }` with typed `ApiError` codes on the client.
