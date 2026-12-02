import {
  apiErrorSchema,
  traceListQuerySchema,
  traceListResponseSchema,
  traceSchema,
  type Trace,
  type TraceListQuery,
} from "@apm/shared";
import { Hono } from "hono";
import { traceStore } from "../store";
import { decodeCursor, encodeCursor, type TraceCursor } from "../utils/cursor";
import { apiError } from "../utils/errors";
import { validateResponse } from "../utils/validate";

export const traceRoutes = new Hono();

type SortableTrace = Pick<Trace, "createdAt" | "id">;

function compareDesc(a: SortableTrace, b: SortableTrace): number {
  if (a.createdAt !== b.createdAt) {
    return b.createdAt.localeCompare(a.createdAt);
  }
  return b.id.localeCompare(a.id);
}

function matchesQuery(trace: Trace, query: TraceListQuery): boolean {
  if (query.status && trace.status !== query.status) return false;
  if (query.model && trace.model !== query.model) return false;
  if (query.failedStage && trace.failedStage !== query.failedStage) return false;
  if (query.minLatencyMs !== undefined && trace.totalLatencyMs < query.minLatencyMs) return false;
  if (query.from && trace.createdAt < query.from) return false;
  if (query.to && trace.createdAt > query.to) return false;
  return true;
}

function toCursor(trace: Trace): TraceCursor {
  return { createdAt: trace.createdAt, id: trace.id };
}

traceRoutes.get("/", (c) => {
  const parsed = traceListQuerySchema.safeParse(c.req.query());
  if (!parsed.success) {
    return c.json(
      validateResponse(apiErrorSchema, apiError("invalid_query", parsed.error.message)),
      400,
    );
  }

  const query = parsed.data;
  const items = traceStore.all().filter((trace) => matchesQuery(trace, query));
  items.sort(compareDesc);

  let startIndex = 0;
  if (query.cursor) {
    const cursor = decodeCursor(query.cursor);
    if (!cursor) {
      return c.json(
        validateResponse(apiErrorSchema, apiError("invalid_cursor", "Cursor is invalid")),
        400,
      );
    }
    const index = items.findIndex((item) => compareDesc(item, cursor) > 0);
    startIndex = index === -1 ? items.length : index;
  }

  const page = items.slice(startIndex, startIndex + query.limit);
  const hasMore = startIndex + query.limit < items.length;
  const last = page[page.length - 1];
  const nextCursor = hasMore && last ? encodeCursor(toCursor(last)) : null;
  const response = { items: page, nextCursor, total: items.length };

  return c.json(validateResponse(traceListResponseSchema, response));
});

traceRoutes.get("/:id", (c) => {
  const id = c.req.param("id");
  const trace = traceStore.get(id);

  if (!trace) {
    return c.json(
      validateResponse(
        apiErrorSchema,
        apiError("trace_not_found", `Trace ${id} was not found`),
      ),
      404,
    );
  }

  return c.json(validateResponse(traceSchema, trace));
});
