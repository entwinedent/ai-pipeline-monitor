import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { ComingSoonPage } from "../../components/feedback";
import { AppLayout } from "../layout";

const OverviewPage = lazy(() =>
  import("../../features/overview").then((m) => ({ default: m.OverviewPage })),
);
const LiveFeedPage = lazy(() =>
  import("../../features/live-feed").then((m) => ({ default: m.LiveFeedPage })),
);
const TracesPage = lazy(() =>
  import("../../features/traces").then((m) => ({ default: m.TracesPage })),
);
const AnomaliesPage = lazy(() =>
  import("../../features/anomalies").then((m) => ({ default: m.AnomaliesPage })),
);
const SettingsPage = lazy(() =>
  import("../../features/settings").then((m) => ({ default: m.SettingsPage })),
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
          <Route
            path="traces/:traceId"
            element={
              <ComingSoonPage
                title="Trace Detail"
                description="Stage waterfall, scores, and guardrail flags for one trace."
              />
            }
          />
          <Route
            path="cost"
            element={
              <ComingSoonPage
                title="Cost"
                description="Token and dollar breakdown by model."
              />
            }
          />
          <Route
            path="quality"
            element={
              <ComingSoonPage
                title="Quality"
                description="Groundedness, relevance, and guardrail signals."
              />
            }
          />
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
