import { useState } from "react";
import { MODEL_IDS, type CostMetricsResponse } from "@apm/shared";
import { MiniChart } from "../../../components/charts";
import { Button, Card } from "../../../components/ui";
import { formatCost, formatDateTime } from "../../../lib/format";

type CostBucket = CostMetricsResponse["series"][number];

const TABLE_ROWS = 60;

const MODEL_COLORS: Record<string, string> = {
  "apm-small": "#4f46e5",
  "apm-mid": "#0891b2",
  "apm-large": "#d97706",
};

const MODEL_LABELS: Record<string, string> = {
  "apm-small": "Small",
  "apm-mid": "Mid",
  "apm-large": "Large",
};

function timeLabel(value: string): string {
  return new Date(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function summarize(series: CostBucket[], windowMinutes: number): string {
  const total = series.reduce((sum, bucket) => sum + bucket.costUsd, 0);
  if (series.length === 0 || total === 0) {
    return `No cost recorded in the last ${windowMinutes} minutes.`;
  }
  const mid = Math.floor(series.length / 2);
  const rateOf = (buckets: CostBucket[]) =>
    buckets.reduce((sum, bucket) => sum + bucket.costUsd, 0) / Math.max(1, buckets.length);
  const earlier = rateOf(series.slice(0, mid));
  const later = rateOf(series.slice(mid));
  const delta = later - earlier;
  const trend =
    Math.abs(delta) < earlier * 0.05
      ? "roughly flat"
      : `${delta > 0 ? "up" : "down"} ${Math.abs(Math.round((delta / Math.max(earlier, 1e-9)) * 100))}%`;
  return `Spend was ${formatCost(total)} over the last ${windowMinutes} minutes, ${trend} across the window.`;
}

export default function CostCharts({
  series,
  windowMinutes,
}: {
  series: CostBucket[];
  windowMinutes: number;
}) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const summary = summarize(series, windowMinutes);

  const chartRows = series.map((bucket) => {
    const row: Record<string, string | number> = { start: bucket.start };
    for (const model of MODEL_IDS) {
      row[model] = bucket.models[model] ?? 0;
    }
    return row;
  });

  const modelSeries = MODEL_IDS.map((model) => ({
    key: model,
    label: MODEL_LABELS[model] ?? model,
    color: MODEL_COLORS[model] ?? "#4f46e5",
  }));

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
                <th scope="col">Total cost</th>
                {MODEL_IDS.map((model) => (
                  <th key={model} scope="col">
                    {MODEL_LABELS[model] ?? model}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {series.slice(-TABLE_ROWS).map((bucket) => (
                <tr key={bucket.start}>
                  <td className="mono">{formatDateTime(bucket.start)}</td>
                  <td className="mono">{bucket.traceCount}</td>
                  <td className="mono">{formatCost(bucket.costUsd)}</td>
                  {MODEL_IDS.map((model) => (
                    <td key={model} className="mono">
                      {formatCost(bucket.models[model] ?? 0)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Card>
          <div className="card__title">Cost by model over time</div>
          <MiniChart
            data={chartRows}
            xKey="start"
            type="bar"
            series={modelSeries}
            formatX={timeLabel}
            formatY={(value) => formatCost(value)}
            ariaLabel="Cost per bucket grouped by model"
          />
        </Card>
      )}
    </div>
  );
}
