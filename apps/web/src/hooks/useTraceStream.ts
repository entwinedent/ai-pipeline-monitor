import { useEffect, useRef, useSyncExternalStore } from "react";
import {
  createStreamClient,
  type TraceStreamClient,
  type TraceStreamState,
} from "../lib/stream";

export type UseTraceStreamResult = {
  state: TraceStreamState;
  pause: () => void;
  resume: () => void;
};

export function useTraceStream(url = "/api/stream"): UseTraceStreamResult {
  const ref = useRef<TraceStreamClient | null>(null);
  if (ref.current === null) {
    ref.current = createStreamClient({ url });
  }
  const client = ref.current;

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
