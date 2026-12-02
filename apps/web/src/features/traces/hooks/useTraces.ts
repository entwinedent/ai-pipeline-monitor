import { useQuery } from "@tanstack/react-query";
import { traceListResponseSchema, type TraceListQuery } from "@apm/shared";
import { request } from "../../../lib/api";

export function useTraces(filters: Partial<TraceListQuery> = {}) {
  return useQuery({
    queryKey: ["traces", filters],
    queryFn: () => request("/traces", { schema: traceListResponseSchema, query: filters }),
  });
}
