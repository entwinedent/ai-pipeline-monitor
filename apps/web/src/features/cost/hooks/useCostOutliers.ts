import { useQuery } from "@tanstack/react-query";
import { traceListResponseSchema } from "@apm/shared";
import { request } from "../../../lib/api";

const OUTLIER_LIMIT = 8;

export function useCostOutliers(enabled = true) {
  return useQuery({
    queryKey: ["cost", "outliers"],
    queryFn: () =>
      request("/traces", {
        schema: traceListResponseSchema,
        query: { sortBy: "cost", sortDir: "desc", limit: OUTLIER_LIMIT },
      }),
    enabled,
    refetchInterval: 12_000,
    refetchIntervalInBackground: false,
    structuralSharing: true,
  });
}
