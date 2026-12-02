import { useQuery } from "@tanstack/react-query";
import { metricsSummarySchema } from "@apm/shared";
import { request } from "../../../lib/api";

export function useMetricsSummary(windowMinutes = 60, refetchInterval?: number) {
  return useQuery({
    queryKey: ["metrics", "summary", windowMinutes],
    queryFn: () =>
      request("/metrics/summary", {
        schema: metricsSummarySchema,
        query: { windowMinutes },
      }),
    refetchInterval: refetchInterval ?? false,
    refetchIntervalInBackground: false,
    structuralSharing: true,
  });
}
