import { lazy, Suspense, useEffect, useMemo, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import type { QualityMetricsResponse } from "@apm/shared";
import { Badge, Button, Card, Skeleton } from "../../../components/ui";
import { EmptyState, ErrorState, LoadingState } from "../../../components/feedback";
import { useTraceStream } from "../../../hooks";
import { GUARDRAIL_REASON_LABELS } from "../../../lib/labels";
import {
  formatDateTime,
  formatDuration,
  formatNumber,
  formatPercent,
} from "../../../lib/format";
import { QUALITY_WINDOWS, useFlaggedTraces, useQualityMetrics } from "../hooks";

const QualityCharts = lazy(() => import("./QualityCharts"));

const NUDGE_INTERVAL_MS = 2_000;
const LOW_QUALITY_THRESHOLD = 0.6;

const WINDOW_OPTIONS = QUALITY_WINDOWS.map((minutes) => ({
  minutes,
  label: minutes < 60 ? `${minutes} min` : `${minutes / 60} h`,
}));

function Histogram({
  title,
  bins,
  thresholdBin,
}: {
  title: string;
  bins: number[];
  thresholdBin: number;
}) {
  const max = Math.max(1, ...bins);
  return (
    <Card>
      <div className="card__title">{title}</div>
      <div className="histogram" role="img" aria-label={`${title} distribution`}>
        {bins.map((count, index) => (
          <div key={index} className="histogram__col">
            <div
              className="histogram__bar"
              style={{ height: `${(count / max) * 100}%` }}
              title={`${(index / 10).toFixed(1)}–${((index + 1) / 10).toFixed(1)}: ${count}`}
            />
            <span className="histogram__count">{count > 0 ? count : ""}</span>
          </div>
        ))}
        <div
          className="histogram__threshold"
          style={{ left: `${(thresholdBin / 10) * 100}%` }}
          aria-hidden="true"
        />
      </div>
      <div className="histogram__axis" aria-hidden="true">
        {[0, 0.2, 0.4, 0.6, 0.8, 1].map((tick) => (
          <span key={tick}>{tick.toFixed(1)}</span>
        ))}
      </div>
      <p className="muted">Threshold at {formatPercent(LOW_QUALITY_THRESHOLD)}</p>
    </Card>
  );
}

export function QualityPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const windowParam = Number(searchParams.get("window"));
  const windowMinutes = (QUALITY_WINDOWS as readonly number[]).includes(windowParam)
    ? (windowParam as (typeof QUALITY_WINDOWS)[number])
    : 60;

  const metrics = useQualityMetrics(windowMinutes);
  const flaggedTraces = useFlaggedTraces();
  const stream = useTraceStream();
  const queryClient = useQueryClient();
  const lastNudgeRef = useRef(0);

  useEffect(() => {
    const timestamp = Date.now();
    if (timestamp - lastNudgeRef.current < NUDGE_INTERVAL_MS) {
      return;
    }
    lastNudgeRef.current = timestamp;
    void queryClient.invalidateQueries({ queryKey: ["quality"] });
  }, [stream.state.traces, stream.state.events, queryClient]);

  const data = metrics.data;
  const avgScores = useMemo(() => {
    if (!data || data.series.length === 0) {
      return { groundedness: null, relevance: null };
    }
    let groundedness = 0;
    let relevance = 0;
    let traces = 0;
    for (const bucket of data.series) {
      groundedness += bucket.avgGroundedness * bucket.traceCount;
      relevance += bucket.avgRelevance * bucket.traceCount;
      traces += bucket.traceCount;
    }
    return {
      groundedness: traces === 0 ? null : groundedness / traces,
      relevance: traces === 0 ? null : relevance / traces,
    };
  }, [data]);

  const setWindow = (minutes: number) => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (minutes === 60) {
          next.delete("window");
        } else {
          next.set("window", String(minutes));
        }
        return next;
      },
      { replace: true },
    );
  };

  if (metrics.isPending) {
    return (
      <section className="page">
        <LoadingState label="Loading quality metrics" />
      </section>
    );
  }

  if (metrics.isError || !data) {
    return (
      <section className="page">
        <ErrorState
          title="Quality metrics failed to load"
          description="The mock API did not return quality metrics."
          onRetry={() => void metrics.refetch()}
        />
      </section>
    );
  }

  const { totals, reasons, models, histogram } = data;
  const maxReason = Math.max(1, ...reasons.map((entry) => entry.count));
  const latestFlagged = flaggedTraces.data?.items ?? [];

  return (
    <section className="page">
      <header className="page-header">
        <h1>Quality</h1>
        <p className="muted">Guardrail triggers and answer-quality signals.</p>
      </header>

      <div className="row">
        <div className="filter-bar" role="group" aria-label="Time window">
          {WINDOW_OPTIONS.map((option) => (
            <Button
              key={option.minutes}
              variant={option.minutes === windowMinutes ? "secondary" : "ghost"}
              aria-pressed={option.minutes === windowMinutes}
              onClick={() => setWindow(option.minutes)}
            >
              {option.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid grid--kpis">
        <Card>
          <div className="card__title">Guardrail triggers</div>
          <div className="card__value">
            {formatNumber(totals.flaggedCount)}{" "}
            <span className="muted" style={{ fontSize: "var(--font-size-md)" }}>
              ({formatPercent(totals.flagRate)})
            </span>
          </div>
        </Card>
        <Card>
          <div className="card__title">Avg groundedness</div>
          <div className="card__value">
            {avgScores.groundedness === null ? "—" : formatPercent(avgScores.groundedness)}
          </div>
        </Card>
        <Card>
          <div className="card__title">Avg relevance</div>
          <div className="card__value">
            {avgScores.relevance === null ? "—" : formatPercent(avgScores.relevance)}
          </div>
        </Card>
        <Card>
          <div className="card__title">Low quality</div>
          <div className="card__value">{formatNumber(totals.lowQualityCount)}</div>
          <p className="muted">groundedness &lt; {formatPercent(LOW_QUALITY_THRESHOLD)}</p>
        </Card>
        <Card>
          <div className="card__title">Thumbs down</div>
          <div className="card__value">{formatNumber(totals.thumbsDownCount)}</div>
        </Card>
      </div>

      <Suspense fallback={<LoadingState label="Loading charts" />}>
        <QualityCharts series={data.series} windowMinutes={windowMinutes} />
      </Suspense>

      <div className="grid">
        <Card>
          <div className="card__title">Triggers by reason</div>
          {reasons.length === 0 ? (
            <p className="muted">No guardrail triggers in this window.</p>
          ) : (
            <ul className="reason-list">
              {reasons.map((entry) => (
                <li key={entry.reason} className="reason-row">
                  <span className="reason-row__label">
                    {GUARDRAIL_REASON_LABELS[entry.reason]}
                  </span>
                  <span className="reason-row__bar" aria-hidden="true">
                    <span
                      className="reason-row__fill"
                      style={{ width: `${(entry.count / maxReason) * 100}%` }}
                    />
                  </span>
                  <span className="mono reason-row__value">
                    {formatNumber(entry.count)} ({formatPercent(entry.count / Math.max(1, totals.flaggedCount))})
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <div className="card__title">By model</div>
          {models.length === 0 ? (
            <p className="muted">No traces in this window.</p>
          ) : (
            <div className="table-wrap">
              <table className="traces-table">
                <thead>
                  <tr>
                    <th scope="col">Model</th>
                    <th scope="col">Traces</th>
                    <th scope="col">Flag rate</th>
                    <th scope="col">Avg groundedness</th>
                    <th scope="col">Avg relevance</th>
                  </tr>
                </thead>
                <tbody>
                  {models.map((model) => (
                    <tr key={model.model}>
                      <td className="mono">{model.model}</td>
                      <td className="mono">{formatNumber(model.traces)}</td>
                      <td className="mono">{formatPercent(model.flagRate)}</td>
                      <td className="mono">{formatPercent(model.avgGroundedness)}</td>
                      <td className="mono">{formatPercent(model.avgRelevance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <div className="grid">
        <Histogram
          title="Groundedness distribution"
          bins={histogram.groundedness}
          thresholdBin={Math.round(LOW_QUALITY_THRESHOLD * 10)}
        />
        <Histogram
          title="Relevance distribution"
          bins={histogram.relevance}
          thresholdBin={Math.round(LOW_QUALITY_THRESHOLD * 10)}
        />
      </div>

      <Card>
        <div className="card__title">Latest flagged traces</div>
        {latestFlagged.length === 0 ? (
          <EmptyState
            title="No flagged traces"
            description="Guardrail triggers will appear here as traffic flows."
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="traces-table">
                <thead>
                  <tr>
                    <th scope="col">Time</th>
                    <th scope="col">Model</th>
                    <th scope="col">Reason</th>
                    <th scope="col">Groundedness</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {latestFlagged.map((trace) => (
                    <tr key={trace.id}>
                      <td>
                        <Link
                          className="table-link mono"
                          to={`/traces/${trace.id}`}
                          state={{ from: `/quality${windowMinutes === 60 ? "" : `?window=${windowMinutes}`}` }}
                        >
                          {formatDateTime(trace.createdAt)}
                        </Link>
                      </td>
                      <td className="mono">{trace.model}</td>
                      <td>
                        {trace.guardrailReason ? (
                          <Badge tone="danger">
                            {GUARDRAIL_REASON_LABELS[trace.guardrailReason]}
                          </Badge>
                        ) : (
                          <Badge tone="warning">Flagged</Badge>
                        )}
                      </td>
                      <td className="mono">{formatPercent(trace.scores.groundedness)}</td>
                      <td>
                        <Badge
                          tone={
                            trace.status === "ok"
                              ? "success"
                              : trace.status === "error"
                                ? "danger"
                                : "warning"
                          }
                        >
                          {trace.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              <Link className="table-link" to="/traces?guardrailFlagged=true">
                View all flagged →
              </Link>
            </p>
          </>
        )}
      </Card>
    </section>
  );
}
