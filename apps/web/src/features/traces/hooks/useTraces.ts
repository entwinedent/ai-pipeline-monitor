import { useInfiniteQuery } from "@tanstack/react-query";
import { traceListResponseSchema, type TraceListQuery } from "@apm/shared";
import { request } from "../../../lib/api";

export function useTraces(filters: Partial<TraceListQuery> = {}) {
  return useInfiniteQuery({
    queryKey: ["traces", filters],
    queryFn: ({ pageParam }) =>
      request("/traces", {
        schema: traceListResponseSchema,
        query: { ...filters, cursor: pageParam },
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}
