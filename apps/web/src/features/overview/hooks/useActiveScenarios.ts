import { useQuery } from "@tanstack/react-query";
import { activeScenariosResponseSchema } from "@apm/shared";
import { request } from "../../../lib/api";

export function useActiveScenarios(refetchInterval = 5_000) {
  return useQuery({
    queryKey: ["scenarios", "active"],
    queryFn: () => request("/scenarios/active", { schema: activeScenariosResponseSchema }),
    refetchInterval,
    refetchIntervalInBackground: false,
    structuralSharing: true,
  });
}
