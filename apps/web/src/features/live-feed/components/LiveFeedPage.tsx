import { useEffect, useRef, useState } from "react";
import { Button } from "../../../components/ui";
import { EmptyState } from "../../../components/feedback";
import { useNetworkSnapshot, useTraceStream } from "../../../hooks";
import { RenderProfiler } from "../../../lib/render-profiler";
import type { TraceStreamStatus } from "../../../lib/stream";
import { ConnectionBadge } from "./ConnectionBadge";
import { LiveFeedTable } from "./LiveFeedTable";

const MAX_ROWS = 200;
const HIGHLIGHT_MS = 700;

function emptyCopy(status: TraceStreamStatus): { title: string; description: string } {
  switch (status) {
    case "connecting":
      return { title: "Connecting to live stream", description: "Opening the trace stream…" };
    case "reconnecting":
      return { title: "Reconnecting", description: "The live stream dropped and is retrying…" };
    case "offline":
      return {
        title: "Stream offline",
        description: "The connection is closed. It will retry automatically.",
      };
    case "live":
      return {
        title: "Waiting for traces",
        description: "Connected. New pipeline traces will appear here.",
      };
  }
}

export function LiveFeedPage() {
  const { state, pause, resume } = useTraceStream();
  const { streams } = useNetworkSnapshot();
  const visibleTraces = state.traces.slice(0, MAX_ROWS);

  const [highlightIds, setHighlightIds] = useState<ReadonlySet<string>>(new Set());
  const previousIdsRef = useRef<Set<string>>(new Set());
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const currentIds = new Set(state.traces.map((trace) => trace.id));
    const addedIds = state.traces
      .filter((trace) => !previousIdsRef.current.has(trace.id))
      .map((trace) => trace.id);
    previousIdsRef.current = currentIds;

    if (addedIds.length === 0) {
      return;
    }

    setHighlightIds(new Set(addedIds));
    if (highlightTimerRef.current !== null) {
      clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = setTimeout(() => {
      setHighlightIds(new Set());
      highlightTimerRef.current = null;
    }, HIGHLIGHT_MS);
  }, [state.traces]);

  useEffect(
    () => () => {
      if (highlightTimerRef.current !== null) {
        clearTimeout(highlightTimerRef.current);
      }
    },
    [],
  );

  const empty = emptyCopy(state.status);
  const notice =
    state.status === "reconnecting"
      ? "Reconnecting… buffered traces will resume shortly."
      : state.status === "offline"
        ? "Connection lost — retrying automatically."
        : state.status === "connecting"
          ? "Opening live stream…"
          : null;

  return (
    <section className="page">
      <header className="page-header">
        <h1>Live Feed</h1>
        <p className="muted">Real-time pipeline traces as they are generated.</p>
      </header>

      <div className="row live-feed-controls">
        <ConnectionBadge status={state.status} />
        <Button
          variant="secondary"
          aria-pressed={state.paused}
          onClick={() => (state.paused ? resume() : pause())}
        >
          {state.paused ? "Resume" : "Pause"}
        </Button>
        {state.paused && state.pendingCount > 0 ? (
          <Button variant="secondary" onClick={resume}>
            {state.pendingCount} new
          </Button>
        ) : null}
        {state.droppedCount > 0 ? (
          <span className="muted">Dropped {state.droppedCount} invalid events</span>
        ) : null}
        <span className="muted" data-testid="stream-count">
          Stream connections: {streams.length}
        </span>
      </div>

      {notice !== null && visibleTraces.length > 0 ? (
        <p className="live-feed-notice muted">{notice}</p>
      ) : null}

      {visibleTraces.length === 0 ? (
        <EmptyState title={empty.title} description={empty.description} />
      ) : (
        <RenderProfiler id="live-feed-table">
          <LiveFeedTable traces={visibleTraces} highlightIds={highlightIds} />
        </RenderProfiler>
      )}
    </section>
  );
}
