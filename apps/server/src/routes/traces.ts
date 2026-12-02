import {
  apiErrorSchema,
  traceListQuerySchema,
  traceListResponseSchema,
  traceSchema,
} from "@apm/shared";
import { Hono } from "hono";
import { traceStore } from "../store";
import { decodeCursor } from "../utils/cursor";
import { apiError } from "../utils/errors";
import { queryTraces } from "../utils/trace-query";
import { validateResponse } from "../utils/validate";

export const traceRoutes = new Hono();

traceRoutes.get("/", (c) => {
  const parsed = traceListQuerySchema.safeParse(c.req.query());
  if (!parsed.success) {
    return c.json(
      validateResponse(apiErrorSchema, apiError("invalid_query", parsed.error.message)),
      400,
    );
  }

  const query = parsed.data;
  let cursor = null;
  if (query.cursor) {
    const decoded = decodeCursor(query.cursor);
    if (!decoded || decoded.sortBy !== query.sortBy || decoded.sortDir !== query.sortDir) {
      return c.json(
        validateResponse(apiErrorSchema, apiError("invalid_cursor", "Cursor is invalid")),
        400,
      );
    }
    cursor = decoded;
  }

  const response = queryTraces(traceStore.all(), query, cursor);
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
