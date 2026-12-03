import type { ComponentType } from "react";

type RouteLoader = () => Promise<{ default: ComponentType }>;

export const routeLoaders = {
  "/": () => import("../../features/overview").then((m) => ({ default: m.OverviewPage })),
  "/live": () => import("../../features/live-feed").then((m) => ({ default: m.LiveFeedPage })),
  "/traces": () => import("../../features/traces").then((m) => ({ default: m.TracesPage })),
  "/quality": () => import("../../features/quality").then((m) => ({ default: m.QualityPage })),
  "/cost": () => import("../../features/cost").then((m) => ({ default: m.CostPage })),
  "/anomalies": () =>
    import("../../features/anomalies").then((m) => ({ default: m.AnomaliesPage })),
  "/settings": () => import("../../features/settings").then((m) => ({ default: m.SettingsPage })),
} satisfies Record<string, RouteLoader>;

const prefetched = new Set<string>();

export function prefetchRoute(path: string): void {
  const loader = (routeLoaders as Record<string, RouteLoader | undefined>)[path];
  if (!loader || prefetched.has(path)) {
    return;
  }
  prefetched.add(path);
  void loader().catch(() => {
    prefetched.delete(path);
  });
}

export function prefetchAllRoutes(): void {
  for (const path of Object.keys(routeLoaders)) {
    prefetchRoute(path);
  }
}

export function scheduleIdlePrefetch(): () => void {
  const ric =
    typeof window !== "undefined"
      ? (window as { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback
      : undefined;
  if (ric) {
    const id = ric(() => prefetchAllRoutes());
    return () => {
      (window as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback?.(id);
    };
  }
  const id = setTimeout(prefetchAllRoutes, 200);
  return () => clearTimeout(id);
}
