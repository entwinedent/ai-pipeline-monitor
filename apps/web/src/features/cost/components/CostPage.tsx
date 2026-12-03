import { lazy, Suspense } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Badge, Button, Card } from "../../../components/ui";
import { EmptyState, ErrorState, LoadingState } from "../../../components/feedback";
import {
  formatCost,
  formatDateTime,
  formatDuration,
  formatNumber,
  formatPercent,
} from "../../../lib/format";
import { COST_WINDOWS, useCostMetrics, useCostOutliers } from "../hooks";

const CostCharts = lazy(() => import("./CostCharts"));

const WINDOW_OPTIONS = COST_WINDOWS.map((minutes) => ({
  minutes,
  label: minutes < 60 ? `${minutes} min` : `${minutes / 60} h`,
}));

const STAGE_LABELS: Record<string, string> = {
  retrieve: "Retrieve",
  rerank: "Rerank",
  generate: "Generate",
  guardrail: "Guardrail",
};

function backTarget(windowMinutes: number): string {
  return `/cost${windowMinutes === 60 ? "" : `?window=${windowMinutes}`}`;
}

export function CostPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const windowParam = Number(searchParams.get("window"));
  const windowMinutes = (COST_WINDOWS as readonly number[]).includes(windowParam)
    ? (windowParam as (typeof COST_WINDOWS)[number])
    : 60;

  const metrics = useCostMetrics(windowMinutes);
  const outliers = useCostOutliers();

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
        <LoadingState label="Loading cost metrics" />
      </section>
    );
  }

  if (metrics.isError || !metrics.data) {
    return (
      <section className="page">
        <ErrorState
          title="Cost metrics failed to load"
          description="The mock API did not return cost metrics."
          onRetry={() => void metrics.refetch()}
        />
      </section>
    );
  }

  const { totals, models, stages, errors, series } = metrics.data;
  const maxStageCost = Math.max(1, ...stages.map((entry) => entry.costUsd));
  const outlierTraces = outliers.data?.items ?? [];

  return (
    <section className="page">
      <header className="page-header">
        <h1>Cost</h1>
        <p className="muted">
          Spend per trace, by model, and the cost of failed runs. Rates come from the simulated
          provider rate card (per-token model pricing + per-stage infra fees).
        </p>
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
          <div className="card__title">Total spend</div>
          <div className="card__value">{formatCost(totals.totalCostUsd)}</div>
          <p className="muted">{formatNumber(totals.traceCount)} traces</p>
        </Card>
        <Card>
          <div className="card__title">Avg cost / trace</div>
          <div className="card__value">{formatCost(totals.avgCostUsd)}</div>
          <p className="muted">
            p50 {formatCost(totals.p50CostUsd)} · p95 {formatCost(totals.p95CostUsd)}
          </p>
        </Card>
        <Card>
          <div className="card__title">Error spend</div>
          <div className="card__value">{formatCost(errors.costUsd)}</div>
          <p className="muted">
            {formatNumber(errors.traceCount)} failed traces · {formatPercent(errors.sharePct)} of
            spend
          </p>
        </Card>
        <Card>
          <div className="card__title">Flagged-output spend</div>
          <div className="card__value">{formatCost(totals.flaggedCostUsd)}</div>
          <p className="muted">
            {formatPercent(totals.flaggedCostShare)} of spend on guardrail hits
          </p>
        </Card>
      </div>

      <Suspense fallback={<LoadingState label="Loading charts" />}>
        <CostCharts series={series} windowMinutes={windowMinutes} />
      </Suspense>

      <div className="grid">
        <Card>
          <div className="card__title">Cost by model</div>
          {models.length === 0 ? (
            <p className="muted">No traces in this window.</p>
          ) : (
            <div className="table-wrap">
              <table className="traces-table">
                <thead>
                  <tr>
                    <th scope="col">Model</th>
                    <th scope="col">Traces</th>
                    <th scope="col">Share</th>
                    <th scope="col">Total</th>
                    <th scope="col">Avg / trace</th>
                    <th scope="col">Tokens in / out</th>
                  </tr>
                </thead>
                <tbody>
                  {models.map((model) => (
                    <tr key={model.model}>
                      <td className="mono">{model.model}</td>
                      <td className="mono">{formatNumber(model.traceCount)}</td>
                      <td className="mono">{formatPercent(model.sharePct)}</td>
                      <td className="mono">{formatCost(model.costUsd)}</td>
                      <td className="mono">{formatCost(model.avgCostUsd)}</td>
                      <td className="mono">
                        {formatNumber(model.inputTokens)} / {formatNumber(model.outputTokens)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card>
          <div className="card__title">Where the money goes</div>
          {stages.length === 0 ? (
            <p className="muted">No stage activity in this window.</p>
          ) : (
            <ul className="reason-list">
              {stages.map((entry) => (
                <li key={entry.stage} className="reason-row">
                  <span className="reason-row__label">
                    {STAGE_LABELS[entry.stage] ?? entry.stage}
                  </span>
                  <span className="reason-row__bar" aria-hidden="true">
                    <span
                      className="reason-row__fill"
                      style={{ width: `${(entry.costUsd / maxStageCost) * 100}%` }}
                    />
                  </span>
                  <span className="mono reason-row__value">
                    {formatCost(entry.costUsd)} ({formatPercent(entry.sharePct)})
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="muted">
            Generate owns all token spend; retrieve, rerank, and guardrail bill fixed infra fees per
            invocation.
          </p>
        </Card>
      </div>

      <Card>
        <div className="card__title">Cost of errors</div>
        <p className="muted">
          Every simulated trace is single-attempt, so the full cost of a failed trace is wasted
          spend — no retry or fallback recovery is modeled.
        </p>
        {errors.byStatus.length === 0 ? (
          <p className="muted">No failed traces in this window.</p>
        ) : (
          <>
            <div className="grid">
              {errors.byStatus.map((entry) => (
                <Card key={entry.status}>
                  <div className="card__title" style={{ textTransform: "capitalize" }}>
                    {entry.status} traces
                  </div>
                  <div className="card__value">{formatCost(entry.costUsd)}</div>
                  <p className="muted">{formatNumber(entry.traceCount)} traces wasted</p>
                </Card>
              ))}
            </div>
            {errors.byFailedStage.length > 0 && (
              <div className="table-wrap">
                <table className="traces-table">
                  <thead>
                    <tr>
                      <th scope="col">Failed stage</th>
                      <th scope="col">Traces</th>
                      <th scope="col">Wasted cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {errors.byFailedStage.map((entry) => (
                      <tr key={entry.stage ?? "unknown"}>
                        <td>
                          {entry.stage ? (STAGE_LABELS[entry.stage] ?? entry.stage) : "Unknown"}
                        </td>
                        <td className="mono">{formatNumber(entry.traceCount)}</td>
                        <td className="mono">{formatCost(entry.costUsd)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </Card>

      <Card>
        <div className="card__title">Costliest traces</div>
        {outlierTraces.length === 0 ? (
          <EmptyState
            title="No traces yet"
            description="The costliest traces in the store will appear here."
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="traces-table">
                <thead>
                  <tr>
                    <th scope="col">Time</th>
                    <th scope="col">Model</th>
                    <th scope="col">Tokens in / out</th>
                    <th scope="col">Cost</th>
                    <th scope="col">Latency</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {outlierTraces.map((trace) => (
                    <tr key={trace.id}>
                      <td>
                        <Link
                          className="table-link mono"
                          to={`/traces/${trace.id}`}
                          state={{ from: backTarget(windowMinutes) }}
                        >
                          {formatDateTime(trace.createdAt)}
                        </Link>
                      </td>
                      <td className="mono">{trace.model}</td>
                      <td className="mono">
                        {formatNumber(trace.inputTokens)} / {formatNumber(trace.outputTokens)}
                      </td>
                      <td className="mono">{formatCost(trace.costUsd)}</td>
                      <td className="mono">{formatDuration(trace.totalLatencyMs)}</td>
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
              <Link className="table-link" to="/traces?sortBy=cost&sortDir=desc">
                View all traces by cost →
              </Link>
            </p>
          </>
        )}
      </Card>
    </section>
  );
}
