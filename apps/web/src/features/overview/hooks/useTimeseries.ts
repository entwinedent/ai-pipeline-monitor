import { timeseriesResponseSchema } from "@apm/shared";
import { request } from "../../../lib/api";
import { useQuery } from "@tanstack/react-query";

export function useTimeseries(
  windowMinutes = 15,
  bucketSeconds = 5,
  refetchInterval = 10_000,
) {
  return useQuery({
    queryKey: ["timeseries", windowMinutes, bucketSeconds],
    queryFn: () =>
      request("/metrics/timeseries", {
        schema: timeseriesResponseSchema,
        query: { windowMinutes, bucketSeconds },
      }),
    refetchInterval,
    refetchIntervalInBackground: false,
    structuralSharing: true,
  });
}
