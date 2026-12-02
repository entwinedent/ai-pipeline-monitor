import { Route, Routes } from "react-router-dom";
import { ComingSoonPage } from "../../components/feedback";
import { OverviewPage } from "../../features/overview";
import { AppLayout } from "../layout";

export function AppRouter() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<OverviewPage />} />
        <Route
          path="live"
          element={<ComingSoonPage title="Live Feed" description="Real-time trace stream with pause/resume controls." />}
        />
        <Route
          path="traces"
          element={<ComingSoonPage title="Traces" description="Searchable, filterable trace history." />}
        />
        <Route
          path="traces/:traceId"
          element={<ComingSoonPage title="Trace Detail" description="Stage waterfall, scores, and guardrail flags for one trace." />}
        />
        <Route
          path="cost"
          element={<ComingSoonPage title="Cost" description="Token and dollar breakdown by model." />}
        />
        <Route
          path="quality"
          element={<ComingSoonPage title="Quality" description="Groundedness, relevance, and guardrail signals." />}
        />
        <Route
          path="anomalies"
          element={<ComingSoonPage title="Anomalies" description="Spike and drift detection with alerts." />}
        />
        <Route
          path="settings"
          element={<ComingSoonPage title="Settings" description="Thresholds, theme, and data source configuration." />}
        />
        <Route path="*" element={<ComingSoonPage title="Not Found" description="That route does not exist yet." />} />
      </Route>
    </Routes>
  );
}
