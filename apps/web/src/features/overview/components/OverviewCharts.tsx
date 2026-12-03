import { useState } from "react";
import type { TimeseriesBucket } from "@apm/shared";
import { MiniChart } from "../../../components/charts";
import { Button, Card } from "../../../components/ui";
import {
  formatCost,
  formatDateTime,
  formatDuration,
  formatPercent,
} from "../../../lib/format";

const P95_THRESHOLD_MS = 2_000;
const ERROR_THRESHOLD = 0.05;
const TWO_MINUTE_BUCKETS = 24;
const TABLE_ROWS = 60;
const ACCENT = "#4f46e5";
const DANGER = "#b91c1c";

function timeLabel(value: string): string {
  return new Date(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function percentChange(current: number, previous: number): number | null {
  if (previous <= 0) {
    return null;
  }
  return (current - previous) / previous;
}

export default function OverviewCharts({ series }: { series: TimeseriesBucket[] }) {
  const [view, setView] = useState<"chart" | "table">("chart");

  const latest = series[series.length - 1];
  const previous = series[series.length - 1 - TWO_MINUTE_BUCKETS];
  const p95Delta = latest && previous ? percentChange(latest.p95LatencyMs, previous.p95LatencyMs) : null;
  const errorDelta =
    latest && previous ? percentChange(latest.errorRate, previous.errorRate) : null;

  const summary = latest
    ? [
        `p95 latency ${formatDuration(latest.p95LatencyMs)}`,
        p95Delta === null
          ? null
          : `${p95Delta >= 0 ? "up" : "down"} ${formatPercent(Math.abs(p95Delta))} in the last 2 minutes`,
        `error rate ${formatPercent(latest.errorRate)}`,
        errorDelta === null
          ? null
          : `${errorDelta >= 0 ? "up" : "down"} ${formatPercent(Math.abs(errorDelta))}`,
      ]
        .filter(Boolean)
        .join(" · ")
    : "No timeseries data yet.";

  return (
    <div className="stack">
      <div className="row">
        <p className="muted overview-chart-summary">{summary}</p>
        <Button
          variant="ghost"
          aria-pressed={view === "table"}
          onClick={() => setView((current) => (current === "chart" ? "table" : "chart"))}
        >
          {view === "chart" ? "View as table" : "View as chart"}
        </Button>
      </div>

      {series.length === 0 ? (
        <Card>
          <p className="muted">No buckets in this window yet.</p>
        </Card>
      ) : view === "table" ? (
        <div className="table-wrap">
          <table className="traces-table">
            <thead>
              <tr>
                <th scope="col">Time</th>
                <th scope="col">p95 latency</th>
                <th scope="col">Error rate</th>
                <th scope="col">Avg cost</th>
                <th scope="col">Avg quality</th>
              </tr>
            </thead>
            <tbody>
              {series.slice(-TABLE_ROWS).map((bucket) => (
                <tr key={bucket.start}>
                  <td className="mono">{formatDateTime(bucket.start)}</td>
                  <td className="mono">{formatDuration(bucket.p95LatencyMs)}</td>
                  <td className="mono">{formatPercent(bucket.errorRate)}</td>
                  <td className="mono">{formatCost(bucket.avgCostUsd)}</td>
                  <td className="mono">{formatPercent(bucket.avgQuality)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid overview-charts">
          <Card>
            <div className="card__title">p95 latency</div>
            <MiniChart
              data={series}
              xKey="start"
              type="line"
              series={[{ key: "p95LatencyMs", label: "p95 latency", color: ACCENT }]}
              thresholds={[
                {
                  value: P95_THRESHOLD_MS,
                  label: "p95 threshold",
                  color: DANGER,
                },
              ]}
              formatX={timeLabel}
              formatY={formatDuration}
              ariaLabel="p95 latency over time"
            />
          </Card>
          <Card>
            <div className="card__title">Error rate</div>
            <MiniChart
              data={series}
              xKey="start"
              type="line"
              series={[{ key: "errorRate", label: "Error rate", color: DANGER }]}
              yDomain={[0, 1]}
              thresholds={[
                {
                  value: ERROR_THRESHOLD,
                  label: "5% threshold",
                  color: DANGER,
                },
              ]}
              formatX={timeLabel}
              formatY={formatPercent}
              ariaLabel="error rate over time"
            />
          </Card>
        </div>
      )}
    </div>
  );
}
