import { memo, useRef } from "react";
import { Link } from "react-router-dom";
import { useVirtualizer } from "@tanstack/react-virtual";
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

const ROW_HEIGHT = 45;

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
  onEndReached?: () => void;
};

type MeasureRef = (node: HTMLDivElement | null) => void;

const TraceRow = memo(function TraceRow({
  trace,
  rowIndex,
  measureRef,
  offset,
  returnTo,
}: {
  trace: Trace;
  rowIndex: number;
  measureRef: MeasureRef;
  offset: number;
  returnTo: string | undefined;
}) {
  return (
    <div
      role="row"
      aria-rowindex={rowIndex + 2}
      data-index={rowIndex}
      ref={measureRef}
      className="vtable__row"
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        transform: `translateY(${offset}px)`,
      }}
    >
      <div role="cell" className="vtable__cell">
        <Link
          className="table-link mono"
          to={`/traces/${trace.id}`}
          state={returnTo ? { from: returnTo } : undefined}
        >
          {formatDateTime(trace.createdAt)}
        </Link>
      </div>
      <div role="cell" className="vtable__cell mono">
        {trace.model}
      </div>
      <div role="cell" className="vtable__cell">
        <Badge tone={STATUS_TONES[trace.status]}>{trace.status}</Badge>
      </div>
      <div role="cell" className="vtable__cell mono">
        {formatDuration(trace.totalLatencyMs)}
      </div>
      <div role="cell" className="vtable__cell mono">
        {formatNumber(trace.inputTokens)} / {formatNumber(trace.outputTokens)}
      </div>
      <div role="cell" className="vtable__cell mono">
        {formatCost(trace.costUsd)}
      </div>
      <div role="cell" className="vtable__cell mono">
        {formatPercent(trace.scores.groundedness)}
      </div>
      <div role="cell" className="vtable__cell mono">
        {formatPercent(trace.scores.relevance)}
      </div>
    </div>
  );
});

export function TracesTable({
  traces,
  sortBy,
  sortDir,
  onSort,
  returnTo,
  onEndReached,
}: TracesTableProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: traces.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 10,
  });

  const virtualRows = virtualizer.getVirtualItems();

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el || !onEndReached) {
      return;
    }
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 240) {
      onEndReached();
    }
  };

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      className="table-wrap vtable-scroll"
      role="region"
      aria-label="Pipeline traces"
    >
      <div role="table" aria-rowcount={traces.length + 1} className="vtable vtable--traces">
        <div role="row" className="vtable__head">
          {COLUMNS.map((column) => {
            const active = column.key === sortBy;
            const ariaSort = active
              ? sortDir === "asc"
                ? "ascending"
                : "descending"
              : "none";
            return (
              <div
                key={column.key}
                role="columnheader"
                aria-sort={ariaSort}
                className="vtable__cell vtable__cell--head"
              >
                <button
                  type="button"
                  className="sort-button"
                  onClick={() => onSort(column.key)}
                >
                  {column.label}
                  <span aria-hidden="true" className="sort-indicator">
                    {active ? (sortDir === "asc" ? "↑" : "↓") : "⇅"}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
        <div style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
          {virtualRows.map((virtualRow) => {
            const trace = traces[virtualRow.index];
            if (!trace) {
              return null;
            }
            return (
              <TraceRow
                key={trace.id}
                trace={trace}
                rowIndex={virtualRow.index}
                measureRef={virtualizer.measureElement}
                offset={virtualRow.start}
                returnTo={returnTo}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function TracesTableSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="table-wrap vtable-scroll" aria-busy="true" aria-label="Loading traces">
      <div className="vtable vtable--traces">
        <div className="vtable__head" role="row">
          {COLUMNS.map((column) => (
            <div key={column.key} className="vtable__cell vtable__cell--head">
              {column.label}
            </div>
          ))}
        </div>
        {Array.from({ length: rows }, (_, rowIndex) => (
          <div key={rowIndex} className="vtable__row vtable__row--static">
            {COLUMNS.map((column, columnIndex) => (
              <div key={`${rowIndex}-${columnIndex}`} className="vtable__cell">
                <Skeleton height="1rem" width={columnIndex === 0 ? "9rem" : "5rem"} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
