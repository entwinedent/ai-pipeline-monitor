import { useQuery } from "@tanstack/react-query";
import { qualityMetricsResponseSchema } from "@apm/shared";
import { request } from "../../../lib/api";

export const QUALITY_WINDOWS = [15, 60, 360] as const;
export type QualityWindowMinutes = (typeof QUALITY_WINDOWS)[number];

export function qualityBucketSeconds(windowMinutes: number): number {
  return Math.max(60, Math.round((windowMinutes * 60) / 30));
}

export function useQualityMetrics(windowMinutes: number) {
  return useQuery({
    queryKey: ["quality", "metrics", windowMinutes],
    queryFn: () =>
      request("/metrics/quality", {
        schema: qualityMetricsResponseSchema,
        query: {
          windowMinutes,
          bucketSeconds: qualityBucketSeconds(windowMinutes),
        },
      }),
    refetchInterval: 12_000,
    refetchIntervalInBackground: false,
    structuralSharing: true,
  });
}
