import type { Trace, TraceSortBy, TraceSortDir } from "@apm/shared";

export function traceSortValue(trace: Trace, sortBy: TraceSortBy): string | number {
  switch (sortBy) {
    case "time":
      return trace.createdAt;
    case "model":
      return trace.model;
    case "status":
      return trace.status;
    case "latency":
      return trace.totalLatencyMs;
    case "tokens":
      return trace.inputTokens + trace.outputTokens;
    case "cost":
      return trace.costUsd;
    case "groundedness":
      return trace.scores.groundedness;
    case "relevance":
      return trace.scores.relevance;
  }
}

function compareValues(a: string | number, b: string | number): number {
  if (typeof a === "number" && typeof b === "number") {
    return a - b;
  }
  if (typeof a === "string" && typeof b === "string") {
    return a < b ? -1 : a > b ? 1 : 0;
  }
  return String(a).localeCompare(String(b));
}

function compareId(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function compareTraces(
  a: Trace,
  b: Trace,
  sortBy: TraceSortBy,
  sortDir: TraceSortDir,
): number {
  const direction = sortDir === "asc" ? 1 : -1;
  const primary = compareValues(traceSortValue(a, sortBy), traceSortValue(b, sortBy)) * direction;
  if (primary !== 0) {
    return primary;
  }
  return compareId(a.id, b.id) * direction;
}

export function compareTraceToCursor(
  trace: Trace,
  cursor: { v: string | number; id: string },
  sortBy: TraceSortBy,
  sortDir: TraceSortDir,
): number {
  const direction = sortDir === "asc" ? 1 : -1;
  const primary = compareValues(traceSortValue(trace, sortBy), cursor.v) * direction;
  if (primary !== 0) {
    return primary;
  }
  return compareId(trace.id, cursor.id) * direction;
}
