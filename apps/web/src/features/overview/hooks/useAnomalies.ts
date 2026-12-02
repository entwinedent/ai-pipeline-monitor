import { useQuery } from "@tanstack/react-query";
import { anomalyListResponseSchema } from "@apm/shared";
import { request } from "../../../lib/api";

export function useAnomalies(refetchInterval = 5_000) {
  return useQuery({
    queryKey: ["anomalies"],
    queryFn: () => request("/anomalies", { schema: anomalyListResponseSchema }),
    refetchInterval,
    refetchIntervalInBackground: false,
    structuralSharing: true,
  });
}
