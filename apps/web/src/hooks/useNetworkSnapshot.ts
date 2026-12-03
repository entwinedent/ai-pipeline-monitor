import { useSyncExternalStore } from "react";
import {
  networkMonitor,
  type NetworkSnapshot,
} from "../lib/network-monitor";

export function useNetworkSnapshot(): NetworkSnapshot {
  return useSyncExternalStore(networkMonitor.subscribe, networkMonitor.getState);
}
