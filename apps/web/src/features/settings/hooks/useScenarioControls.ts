import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  activeScenariosResponseSchema,
  scenarioStateSchema,
  type ScenarioName,
} from "@apm/shared";
import { request } from "../../../lib/api";

export function useActiveScenarios(refetchInterval = 2_000) {
  return useQuery({
    queryKey: ["scenarios", "active"],
    queryFn: () => request("/scenarios/active", { schema: activeScenariosResponseSchema }),
    refetchInterval,
    refetchIntervalInBackground: false,
    structuralSharing: true,
  });
}

export function useScenarioControls() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["scenarios"] });

  const start = useMutation({
    mutationFn: ({ name, durationMs }: { name: ScenarioName; durationMs: number }) =>
      request(`/scenarios/${name}/start`, {
        schema: scenarioStateSchema,
        method: "POST",
        body: { durationMs },
      }),
    onSuccess: invalidate,
  });

  const stop = useMutation({
    mutationFn: (name: ScenarioName) =>
      request(`/scenarios/${name}/stop`, { schema: scenarioStateSchema, method: "POST" }),
    onSuccess: invalidate,
  });

  return { start, stop };
}
