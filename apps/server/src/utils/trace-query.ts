import type { Trace, TraceListQuery, TraceListResponse } from "@apm/shared";
import { encodeCursor, type TraceCursor } from "./cursor";
import { compareTraceToCursor, compareTraces, traceSortValue } from "./sort";

function matchesQuery(trace: Trace, query: TraceListQuery): boolean {
  if (query.status && trace.status !== query.status) return false;
  if (query.model && trace.model !== query.model) return false;
  if (query.failedStage && trace.failedStage !== query.failedStage) return false;
  if (query.minLatencyMs !== undefined && trace.totalLatencyMs < query.minLatencyMs) return false;
  if (query.guardrailFlagged !== undefined && trace.guardrailFlagged !== query.guardrailFlagged)
    return false;
  if (query.guardrailReason && trace.guardrailReason !== query.guardrailReason) return false;
  if (query.from && trace.createdAt < query.from) return false;
  if (query.to && trace.createdAt > query.to) return false;
  return true;
}

export function queryTraces(
  traces: Trace[],
  query: TraceListQuery,
  cursor: TraceCursor | null,
): TraceListResponse {
  const filtered = traces.filter((trace) => matchesQuery(trace, query));
  const { sortBy, sortDir, limit } = query;
  const sorted = [...filtered].sort((a, b) => compareTraces(a, b, sortBy, sortDir));

  let startIndex = 0;
  if (cursor) {
    const index = sorted.findIndex(
      (item) => compareTraceToCursor(item, cursor, sortBy, sortDir) > 0,
    );
    startIndex = index === -1 ? sorted.length : index;
  }

  const page = sorted.slice(startIndex, startIndex + limit);
  const hasMore = startIndex + limit < sorted.length;
  const last = page[page.length - 1];
  const nextCursor =
    hasMore && last
      ? encodeCursor({ sortBy, sortDir, v: traceSortValue(last, sortBy), id: last.id })
      : null;

  return { items: page, nextCursor, total: sorted.length };
}
