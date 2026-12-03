import { useQuery } from "@tanstack/react-query";
import { traceListResponseSchema } from "@apm/shared";
import { request } from "../../../lib/api";

const FLAGGED_LIMIT = 8;

export function useFlaggedTraces(enabled = true) {
  return useQuery({
    queryKey: ["quality", "flagged-traces"],
    queryFn: () =>
      request("/traces", {
        schema: traceListResponseSchema,
        query: { guardrailFlagged: true, limit: FLAGGED_LIMIT, sortBy: "time", sortDir: "desc" },
      }),
    enabled,
    refetchInterval: 12_000,
    refetchIntervalInBackground: false,
    structuralSharing: true,
  });
}
