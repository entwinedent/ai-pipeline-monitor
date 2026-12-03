import { Link } from "react-router-dom";
import type { Trace } from "@apm/shared";
import { Badge } from "../../../components/ui";
import {
  formatCost,
  formatDateTime,
  formatDuration,
  formatPercent,
} from "../../../lib/format";

const STATUS_TONES: Record<Trace["status"], "success" | "danger" | "warning"> = {
  ok: "success",
  error: "danger",
  timeout: "warning",
};

type LiveFeedTableProps = {
  traces: Trace[];
  highlightIds: ReadonlySet<string>;
};

export function LiveFeedTable({ traces, highlightIds }: LiveFeedTableProps) {
  return (
    <div className="table-wrap table-wrap--live">
      <table className="traces-table live-feed-table">
        <thead>
          <tr>
            <th scope="col">Time</th>
            <th scope="col">Model</th>
            <th scope="col">Status</th>
            <th scope="col">Latency</th>
            <th scope="col">Cost</th>
            <th scope="col">Groundedness</th>
          </tr>
        </thead>
        <tbody>
          {traces.map((trace) => (
            <tr
              key={trace.id}
              className={highlightIds.has(trace.id) ? "live-row--new" : undefined}
            >
              <td>
                <Link
                  className="table-link mono"
                  to={`/traces/${trace.id}`}
                  state={{ from: "/live" }}
                >
                  {formatDateTime(trace.createdAt)}
                </Link>
              </td>
              <td className="mono">{trace.model}</td>
              <td>
                <Badge tone={STATUS_TONES[trace.status]}>{trace.status}</Badge>
              </td>
              <td className="mono">{formatDuration(trace.totalLatencyMs)}</td>
              <td className="mono">{formatCost(trace.costUsd)}</td>
              <td className="mono">{formatPercent(trace.scores.groundedness)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
