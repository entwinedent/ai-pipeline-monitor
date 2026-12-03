import { Badge, Skeleton } from "../../../components/ui";
import { EmptyState, ErrorState } from "../../../components/feedback";
import { useNow } from "../../../hooks";
import {
  formatCost,
  formatDateTime,
  formatDuration,
  formatPercent,
} from "../../../lib/format";
import type { Anomaly } from "@apm/shared";
import { useAnomalies } from "../hooks/useAnomalies";

function formatMetricValue(metric: Anomaly["metric"], value: number): string {
  switch (metric) {
    case "latency":
      return formatDuration(value);
    case "cost":
      return formatCost(value);
    case "errorRate":
    case "quality":
    case "guardrailRate":
      return formatPercent(value);
  }
}

function durationMs(anomaly: Anomaly, now: number): number {
  const end = anomaly.status === "resolved" && anomaly.resolvedAt
    ? Date.parse(anomaly.resolvedAt)
    : now;
  return Math.max(0, end - Date.parse(anomaly.openedAt));
}

function severityTone(anomaly: Anomaly): "danger" | "warning" | "neutral" {
  if (anomaly.status === "resolved") {
    return "neutral";
  }
  return anomaly.severity === "critical" ? "danger" : "warning";
}

export function AnomaliesPage() {
  const anomalies = useAnomalies(5_000);
  const now = useNow(1_000);

  const list = anomalies.data?.anomalies ?? [];
  const sorted = [...list].sort((a, b) => {
    if (a.status !== b.status) {
      return a.status === "open" ? -1 : 1;
    }
    return Date.parse(b.openedAt) - Date.parse(a.openedAt);
  });

  return (
    <section className="page">
      <header className="page-header">
        <h1>Anomalies</h1>
        <p className="muted">Detected metric deviations with baseline comparisons.</p>
      </header>

      {anomalies.isPending ? (
        <div className="table-wrap" aria-busy="true" aria-label="Loading anomalies">
          <table className="traces-table">
            <thead>
              <tr>
                <th scope="col">Status</th>
                <th scope="col">Severity</th>
                <th scope="col">Metric</th>
                <th scope="col">Observed</th>
                <th scope="col">Baseline</th>
                <th scope="col">Duration</th>
                <th scope="col">Opened</th>
                <th scope="col">Message</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 6 }, (_, index) => (
                <tr key={index}>
                  {Array.from({ length: 8 }, (_, cell) => (
                    <td key={cell}>
                      <Skeleton height="1rem" width="4rem" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : anomalies.isError ? (
        <ErrorState
          title="Anomalies failed to load"
          description="The mock API did not return a valid anomaly list."
          onRetry={() => void anomalies.refetch()}
        />
      ) : sorted.length === 0 ? (
        <EmptyState
          title="No anomalies yet"
          description="Start a scenario from Settings to watch the detector open and resolve alerts."
        />
      ) : (
        <div className="table-wrap">
          <table className="traces-table">
            <thead>
              <tr>
                <th scope="col">Status</th>
                <th scope="col">Severity</th>
                <th scope="col">Metric</th>
                <th scope="col">Observed</th>
                <th scope="col">Baseline</th>
                <th scope="col">Duration</th>
                <th scope="col">Opened</th>
                <th scope="col">Message</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((anomaly) => (
                <tr key={anomaly.id}>
                  <td>
                    <Badge tone={anomaly.status === "open" ? "info" : "neutral"}>
                      {anomaly.status}
                    </Badge>
                  </td>
                  <td>
                    <Badge tone={severityTone(anomaly)}>{anomaly.severity}</Badge>
                  </td>
                  <td className="mono">{anomaly.metric}</td>
                  <td className="mono">{formatMetricValue(anomaly.metric, anomaly.observed)}</td>
                  <td className="mono">{formatMetricValue(anomaly.metric, anomaly.baseline)}</td>
                  <td className="mono">{formatDuration(durationMs(anomaly, now))}</td>
                  <td className="mono">{formatDateTime(anomaly.openedAt)}</td>
                  <td className="muted">{anomaly.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
