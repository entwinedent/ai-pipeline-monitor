import type { Trace, TraceSortBy, TraceSortDir } from "@apm/shared";
import { describe, expect, it } from "vitest";
import { decodeCursor, type TraceCursor } from "../../src/utils/cursor";
import { compareTraces } from "../../src/utils/sort";
import { queryTraces } from "../../src/utils/trace-query";

const SORT_KEYS: TraceSortBy[] = [
  "time",
  "model",
  "status",
  "latency",
  "tokens",
  "cost",
  "groundedness",
  "relevance",
];
const SORT_DIRS: TraceSortDir[] = ["asc", "desc"];
const STATUSES: Trace["status"][] = ["ok", "error", "timeout"];
const MODELS = ["apm-small", "apm-mid", "apm-large"] as const;

function makeTrace(index: number): Trace {
  const createdAt = new Date(1_700_000_000_000 + Math.floor(index / 4) * 1000).toISOString();
  return {
    id: `trace_${String(index).padStart(4, "0")}`,
    createdAt,
    model: MODELS[index % MODELS.length]!,
    inputTokens: 100 + (index % 4) * 10,
    outputTokens: 50 + (index % 3) * 5,
    costUsd: Number((0.001 + (index % 4) * 0.0001).toFixed(6)),
    totalLatencyMs: 100 + (index % 5) * 50,
    status: STATUSES[index % STATUSES.length]!,
    stages: [],
    scores: {
      groundedness: Number((0.5 + (index % 4) * 0.1).toFixed(2)),
      relevance: Number((0.6 + (index % 3) * 0.1).toFixed(2)),
    },
    guardrailFlagged: index % 7 === 0,
  };
}

describe("queryTraces", () => {
  const traces = Array.from({ length: 24 }, (_, index) => makeTrace(index));

  for (const sortBy of SORT_KEYS) {
    for (const sortDir of SORT_DIRS) {
      it(`paginates ${sortBy} ${sortDir} without duplicates or gaps`, () => {
        const seen = new Set<string>();
        const all: Trace[] = [];
        let cursor: TraceCursor | null = null;
        let total = 0;
        let pages = 0;

        while (true) {
          const page = queryTraces(traces, { sortBy, sortDir, limit: 7 }, cursor);
          total = page.total;
          for (const item of page.items) {
            expect(seen.has(item.id)).toBe(false);
            seen.add(item.id);
            all.push(item);
          }
          pages += 1;
          if (!page.nextCursor) break;
          const decoded = decodeCursor(page.nextCursor);
          expect(decoded).not.toBeNull();
          cursor = decoded;
          expect(pages).toBeLessThan(10);
        }

        expect(all).toHaveLength(traces.length);
        expect(seen.size).toBe(total);
        expect(total).toBe(traces.length);
        for (let index = 1; index < all.length; index += 1) {
          expect(compareTraces(all[index - 1]!, all[index]!, sortBy, sortDir)).toBeLessThan(0);
        }
      });
    }
  }
});
