import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { ComingSoonPage } from "../../components/feedback";
import { AppLayout } from "../layout";
import { routeLoaders } from "./routeChunks";

const OverviewPage = lazy(routeLoaders["/"]);
const LiveFeedPage = lazy(routeLoaders["/live"]);
const TracesPage = lazy(routeLoaders["/traces"]);
const AnomaliesPage = lazy(routeLoaders["/anomalies"]);
const QualityPage = lazy(routeLoaders["/quality"]);
const SettingsPage = lazy(routeLoaders["/settings"]);
const TraceDetailPage = lazy(() =>
  import("../../features/trace-detail").then((m) => ({ default: m.TraceDetailPage })),
);

function RouteFallback() {
  return (
    <section className="page">
      <p className="muted">Loading…</p>
    </section>
  );
}

export function AppRouter() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<OverviewPage />} />
          <Route path="live" element={<LiveFeedPage />} />
          <Route path="traces" element={<TracesPage />} />
          <Route path="traces/:traceId" element={<TraceDetailPage />} />
          <Route
            path="cost"
            element={
              <ComingSoonPage
                title="Cost"
                description="Token and dollar breakdown by model."
              />
            }
          />
          <Route path="quality" element={<QualityPage />} />
          <Route path="anomalies" element={<AnomaliesPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route
            path="*"
            element={
              <ComingSoonPage
                title="Not Found"
                description="That route does not exist yet."
              />
            }
          />
        </Route>
      </Routes>
    </Suspense>
  );
}
