import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { QualityMetricsResponse } from "@apm/shared";
import { Button, Card } from "../../../components/ui";
import { formatDateTime } from "../../../lib/format";

type QualityBucket = QualityMetricsResponse["series"][number];

const TABLE_ROWS = 60;

function timeLabel(value: string): string {
  return new Date(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function summarize(series: QualityBucket[], windowMinutes: number): string {
  const flagged = series.reduce((sum, bucket) => sum + bucket.flaggedCount, 0);
  const traces = series.reduce((sum, bucket) => sum + bucket.traceCount, 0);
  if (traces === 0) {
    return `No guardrail triggers in the last ${windowMinutes} minutes.`;
  }
  const rate = flagged / traces;
  const mid = Math.floor(series.length / 2);
  const first = series.slice(0, mid);
  const second = series.slice(mid);
  const rateOf = (buckets: QualityBucket[]) => {
    const t = buckets.reduce((sum, bucket) => sum + bucket.traceCount, 0);
    const f = buckets.reduce((sum, bucket) => sum + bucket.flaggedCount, 0);
    return t === 0 ? 0 : f / t;
  };
  const earlier = rateOf(first);
  const later = rateOf(second);
  const delta = later - earlier;
  const trend =
    Math.abs(delta) < 0.005
      ? "flat"
      : `${delta > 0 ? "up" : "down"} from ${(earlier * 100).toFixed(1)}%`;
  return `Guardrails fired ${flagged} times in the last ${windowMinutes} minutes, ${(rate * 100).toFixed(1)}%, ${trend}.`;
}

export default function QualityCharts({
  series,
  windowMinutes,
}: {
  series: QualityBucket[];
  windowMinutes: number;
}) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const summary = summarize(series, windowMinutes);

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
                <th scope="col">Traces</th>
                <th scope="col">Flagged</th>
                <th scope="col">Flag rate</th>
                <th scope="col">Avg groundedness</th>
                <th scope="col">Avg relevance</th>
              </tr>
            </thead>
            <tbody>
              {series.slice(-TABLE_ROWS).map((bucket) => (
                <tr key={bucket.start}>
                  <td className="mono">{formatDateTime(bucket.start)}</td>
                  <td className="mono">{bucket.traceCount}</td>
                  <td className="mono">{bucket.flaggedCount}</td>
                  <td className="mono">{(bucket.flagRate * 100).toFixed(1)}%</td>
                  <td className="mono">{(bucket.avgGroundedness * 100).toFixed(0)}%</td>
                  <td className="mono">{(bucket.avgRelevance * 100).toFixed(0)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Card>
          <div className="card__title">Guardrail triggers over time</div>
          <div className="overview-chart" role="img" aria-label="Guardrail triggers per bucket">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="start" tickFormatter={timeLabel} minTickGap={24} />
                <YAxis allowDecimals={false} width={40} />
                <Tooltip
                  labelFormatter={(label) => formatDateTime(String(label))}
                  formatter={(value) => Number(value)}
                />
                <Bar dataKey="flaggedCount" fill="var(--color-danger)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}
    </div>
  );
}
