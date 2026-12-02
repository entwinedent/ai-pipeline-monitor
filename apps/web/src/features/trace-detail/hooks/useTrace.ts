import { useQuery } from "@tanstack/react-query";
import { traceSchema } from "@apm/shared";
import { request } from "../../../lib/api";

export function useTrace(id: string) {
  return useQuery({
    queryKey: ["trace", id],
    enabled: Boolean(id),
    queryFn: () => request(`/traces/${encodeURIComponent(id)}`, { schema: traceSchema }),
  });
}
