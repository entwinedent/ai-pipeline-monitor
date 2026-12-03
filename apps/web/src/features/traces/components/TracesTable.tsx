import { Link } from "react-router-dom";
import type { Trace, TraceSortBy, TraceSortDir } from "@apm/shared";
import { Badge, Skeleton } from "../../../components/ui";
import {
  formatCost,
  formatDateTime,
  formatDuration,
  formatNumber,
  formatPercent,
} from "../../../lib/format";

const STATUS_TONES: Record<Trace["status"], "success" | "danger" | "warning"> = {
  ok: "success",
  error: "danger",
  timeout: "warning",
};

const COLUMNS: { key: TraceSortBy; label: string }[] = [
  { key: "time", label: "Time" },
  { key: "model", label: "Model" },
  { key: "status", label: "Status" },
  { key: "latency", label: "Latency" },
  { key: "tokens", label: "Tokens (in/out)" },
  { key: "cost", label: "Cost" },
  { key: "groundedness", label: "Groundedness" },
  { key: "relevance", label: "Relevance" },
];

type TracesTableProps = {
  traces: Trace[];
  sortBy: TraceSortBy;
  sortDir: TraceSortDir;
  onSort: (sortBy: TraceSortBy) => void;
  returnTo?: string;
};

export function TracesTable({ traces, sortBy, sortDir, onSort, returnTo }: TracesTableProps) {
  return (
    <div className="table-wrap">
      <table className="traces-table">
        <thead>
          <tr>
            {COLUMNS.map((column) => {
              const active = column.key === sortBy;
              const ariaSort = active ? (sortDir === "asc" ? "ascending" : "descending") : "none";
              return (
                <th key={column.key} scope="col" aria-sort={ariaSort}>
                  <button
                    type="button"
                    className="sort-button"
                    onClick={() => onSort(column.key)}
                  >
                    {column.label}
                    <span aria-hidden="true" className="sort-indicator">
                      {active ? (sortDir === "asc" ? "↑" : "↓") : "↕"}
                    </span>
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {traces.map((trace) => (
            <tr key={trace.id}>
              <td>
                <Link
                  className="table-link mono"
                  to={`/traces/${trace.id}`}
                  state={returnTo ? { from: returnTo } : undefined}
                >
                  {formatDateTime(trace.createdAt)}
                </Link>
              </td>
              <td className="mono">{trace.model}</td>
              <td>
                <Badge tone={STATUS_TONES[trace.status]}>{trace.status}</Badge>
              </td>
              <td className="mono">{formatDuration(trace.totalLatencyMs)}</td>
              <td className="mono">
                {formatNumber(trace.inputTokens)} / {formatNumber(trace.outputTokens)}
              </td>
              <td className="mono">{formatCost(trace.costUsd)}</td>
              <td className="mono">{formatPercent(trace.scores.groundedness)}</td>
              <td className="mono">{formatPercent(trace.scores.relevance)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function TracesTableSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="table-wrap" aria-busy="true" aria-label="Loading traces">
      <table className="traces-table">
        <thead>
          <tr>
            {COLUMNS.map((column) => (
              <th key={column.key} scope="col">
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, rowIndex) => (
            <tr key={rowIndex}>
              {COLUMNS.map((column, columnIndex) => (
                <td key={`${rowIndex}-${columnIndex}`}>
                  <Skeleton height="1rem" width={columnIndex === 0 ? "9rem" : "5rem"} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
