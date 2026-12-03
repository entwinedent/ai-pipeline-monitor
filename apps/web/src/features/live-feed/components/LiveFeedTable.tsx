import { memo, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useVirtualizer } from "@tanstack/react-virtual";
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

const ROW_HEIGHT = 45;
const COLUMNS = ["Time", "Model", "Status", "Latency", "Cost", "Groundedness"] as const;

type LiveFeedTableProps = {
  traces: Trace[];
  highlightIds: ReadonlySet<string>;
};

type MeasureRef = (node: HTMLDivElement | null) => void;

const LiveFeedRow = memo(function LiveFeedRow({
  trace,
  rowIndex,
  highlighted,
  measureRef,
  offset,
}: {
  trace: Trace;
  rowIndex: number;
  highlighted: boolean;
  measureRef: MeasureRef;
  offset: number;
}) {
  return (
    <div
      role="row"
      aria-rowindex={rowIndex + 2}
      data-index={rowIndex}
      ref={measureRef}
      className={`vtable__row${highlighted ? " live-row--new" : ""}`}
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
          state={{ from: "/live" }}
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
        {formatCost(trace.costUsd)}
      </div>
      <div role="cell" className="vtable__cell mono">
        {formatPercent(trace.scores.groundedness)}
      </div>
    </div>
  );
});

export function LiveFeedTable({ traces, highlightIds }: LiveFeedTableProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const firstIdRef = useRef<string | undefined>(traces[0]?.id);
  const [newAbove, setNewAbove] = useState(0);

  const virtualizer = useVirtualizer({
    count: traces.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 8,
  });

  // New traces prepend at index 0. If the user is at the top they should see
  // them; if they've scrolled down, shift the scroll offset by the inserted
  // height so their position is preserved and count the arrivals instead.
  useEffect(() => {
    const el = scrollRef.current;
    const previousFirst = firstIdRef.current;
    firstIdRef.current = traces[0]?.id;
    if (!el || !previousFirst || previousFirst === traces[0]?.id) {
      return;
    }
    const inserted = traces.findIndex((trace) => trace.id === previousFirst);
    if (inserted <= 0) {
      return;
    }
    const unit =
      el.querySelector<HTMLElement>(".vtable__row")?.offsetHeight || ROW_HEIGHT;
    if (el.scrollTop <= unit) {
      el.scrollTop = 0;
      setNewAbove(0);
      return;
    }
    el.scrollTop += inserted * unit;
    setNewAbove((count) => count + inserted);
  }, [traces]);

  const jumpToLatest = () => {
    scrollRef.current?.scrollTo({ top: 0 });
    setNewAbove(0);
  };

  const virtualRows = virtualizer.getVirtualItems();

  return (
    <div className="vtable-live">
      <div
        ref={scrollRef}
        className="table-wrap table-wrap--live vtable-scroll"
        role="region"
        aria-label="Live pipeline traces"
      >
        <div role="table" aria-rowcount={traces.length + 1} className="vtable vtable--live">
          <div role="row" className="vtable__head">
            {COLUMNS.map((column) => (
              <div key={column} role="columnheader" className="vtable__cell vtable__cell--head">
                {column}
              </div>
            ))}
          </div>
          <div style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
            {virtualRows.map((virtualRow) => {
              const trace = traces[virtualRow.index];
              if (!trace) {
                return null;
              }
              return (
                <LiveFeedRow
                  key={trace.id}
                  trace={trace}
                  rowIndex={virtualRow.index}
                  highlighted={highlightIds.has(trace.id)}
                  measureRef={virtualizer.measureElement}
                  offset={virtualRow.start}
                />
              );
            })}
          </div>
        </div>
      </div>
      {newAbove > 0 ? (
        <button type="button" className="live-new-badge" onClick={jumpToLatest}>
          {newAbove} new — jump to latest
        </button>
      ) : null}
    </div>
  );
}
