import { useQuery } from "@tanstack/react-query";
import { traceSchema } from "@apm/shared";
import { ApiError, request } from "../../../lib/api";

export function useTrace(traceId: string | undefined) {
  return useQuery({
    queryKey: ["trace", traceId],
    queryFn: () =>
      request(`/traces/${encodeURIComponent(traceId ?? "")}`, {
        schema: traceSchema,
      }),
    enabled: Boolean(traceId),
    retry: (failureCount, error) =>
      !(error instanceof ApiError && error.status === 404) && failureCount < 2,
  });
}
