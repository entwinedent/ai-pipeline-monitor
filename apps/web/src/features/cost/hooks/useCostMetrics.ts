import { useQuery } from "@tanstack/react-query";
import { costMetricsResponseSchema } from "@apm/shared";
import { request } from "../../../lib/api";

export const COST_WINDOWS = [15, 60, 360] as const;
export type CostWindowMinutes = (typeof COST_WINDOWS)[number];

export function costBucketSeconds(windowMinutes: number): number {
  return Math.max(60, Math.round((windowMinutes * 60) / 30));
}

export function useCostMetrics(windowMinutes: number) {
  return useQuery({
    queryKey: ["cost", "metrics", windowMinutes],
    queryFn: () =>
      request("/metrics/cost", {
        schema: costMetricsResponseSchema,
        query: {
          windowMinutes,
          bucketSeconds: costBucketSeconds(windowMinutes),
        },
      }),
    refetchInterval: 12_000,
    refetchIntervalInBackground: false,
    structuralSharing: true,
  });
}
