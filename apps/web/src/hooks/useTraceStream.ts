import { useEffect, useState, useSyncExternalStore } from "react";
import { createStreamClient, type TraceStreamState } from "../lib/stream";

export type UseTraceStreamResult = {
  state: TraceStreamState;
  pause: () => void;
  resume: () => void;
};

export function useTraceStream(url = "/api/stream"): UseTraceStreamResult {
  const [client] = useState(() => createStreamClient({ url }));

  useEffect(() => {
    client.start();
    return () => client.destroy();
  }, [client]);

  const state = useSyncExternalStore(client.subscribe, client.getState, client.getState);

  return {
    state,
    pause: () => client.pause(),
    resume: () => client.resume(),
  };
}
