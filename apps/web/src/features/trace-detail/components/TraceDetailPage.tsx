import { useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import type { Trace } from "@apm/shared";
import { Badge, Button, Card, Skeleton } from "../../../components/ui";
import { EmptyState, ErrorState } from "../../../components/feedback";
import { ApiError } from "../../../lib/api";
import { GUARDRAIL_REASON_LABELS } from "../../../lib/labels";
import {
  formatCost,
  formatDateTime,
  formatDuration,
  formatNumber,
  formatPercent,
} from "../../../lib/format";
import { useTrace } from "../hooks/useTrace";
import { computeWaterfall } from "../utils/waterfall";

const SCORE_THRESHOLD = 0.6;

const STATUS_TONES: Record<Trace["status"], "success" | "danger" | "warning"> = {
  ok: "success",
  error: "danger",
  timeout: "warning",
};

const STAGE_STATUS_TONES: Record<string, "success" | "danger" | "warning" | "neutral"> = {
  ok: "success",
  error: "danger",
  timeout: "warning",
  "not-run": "neutral",
};

const REASON_LABELS = GUARDRAIL_REASON_LABELS;

function backLabel(backTo: string): string {
  if (backTo.startsWith("/live")) return "Back to live feed";
  if (backTo.startsWith("/quality")) return "Back to quality";
  return "Back to traces";
}

function slowestStage(trace: Trace): { name: string; durationMs: number; sharePct: number } | null {
  let best: { name: string; durationMs: number } | null = null;
  for (const stage of trace.stages) {
    if (!best || stage.durationMs > best.durationMs) {
      best = { name: stage.name, durationMs: stage.durationMs };
    }
  }
  if (!best) return null;
  return {
    ...best,
    sharePct: trace.totalLatencyMs > 0 ? best.durationMs / trace.totalLatencyMs : 0,
  };
}

function ScoreBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="score-row">
      <span className="score-row__label">{label}</span>
      <div
        className="score-bar"
        role="img"
        aria-label={`${label} ${formatPercent(value)}, threshold ${formatPercent(SCORE_THRESHOLD)}`}
      >
        <div
          className={`score-bar__fill ${value < SCORE_THRESHOLD ? "score-bar__fill--low" : ""}`}
          style={{ width: `${Math.min(100, value * 100)}%` }}
        />
        <div
          className="score-bar__threshold"
          style={{ left: `${SCORE_THRESHOLD * 100}%` }}
          aria-hidden="true"
        />
      </div>
      <span className="mono score-row__value">{formatPercent(value)}</span>
    </div>
  );
}

function CopyIdButton({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="ghost"
      onClick={() => {
        void navigator.clipboard?.writeText(id).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
    >
      {copied ? "Copied" : "Copy ID"}
    </Button>
  );
}

function Waterfall({ trace }: { trace: Trace }) {
  const stages = computeWaterfall(trace);
  const failed = trace.failedStage;
  const failedStage = failed ? trace.stages.find((stage) => stage.name === failed) : undefined;

  return (
    <Card>
      <div className="card__title">Stage waterfall</div>
      <div className="waterfall" aria-hidden="true">
        {stages.map((stage) =>
          stage.ran ? (
            <div
              key={stage.name}
              className={`waterfall__bar waterfall__bar--${stage.status ?? "ok"}`}
              style={{ left: `${stage.leftPct}%`, width: `${stage.widthPct}%` }}
              title={`${stage.name}: ${formatDuration(stage.durationMs ?? 0)}`}
            />
          ) : null,
        )}
      </div>
      <div className="waterfall__axis" aria-hidden="true">
        {[0, 25, 50, 75, 100].map((tick) => (
          <span key={tick} style={{ left: `${tick}%` }}>
            {tick}%
          </span>
        ))}
      </div>
      <div className="table-wrap">
        <table className="traces-table">
          <thead>
            <tr>
              <th scope="col">Stage</th>
              <th scope="col">Start</th>
              <th scope="col">Duration</th>
              <th scope="col">% of total</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {stages.map((stage) => (
              <tr key={stage.name}>
                <td>{stage.name}</td>
                <td className="mono">
                  {stage.ran ? formatDuration(stage.startOffsetMs ?? 0) : "—"}
                </td>
                <td className="mono">
                  {stage.ran ? formatDuration(stage.durationMs ?? 0) : "—"}
                </td>
                <td className="mono">
                  {stage.ran ? formatPercent((stage.sharePct ?? 0) / 100) : "—"}
                </td>
                <td>
                  <Badge tone={STAGE_STATUS_TONES[stage.status ?? "not-run"] ?? "neutral"}>
                    {stage.ran ? stage.status : "Not run"}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {failedStage?.error ? (
        <p className="muted">
          <strong>{failed}</strong> failed: {failedStage.error}
        </p>
      ) : null}
    </Card>
  );
}

export function TraceDetailPage() {
  const { traceId } = useParams();
  const location = useLocation();
  const backTo =
    (location.state as { from?: string } | null)?.from?.startsWith("/") === true
      ? (location.state as { from: string }).from
      : "/traces";
  const query = useTrace(traceId);

  if (query.isPending) {
    return (
      <section className="page">
        <div className="stack" aria-busy="true" aria-label="Loading trace">
          <Skeleton height="1.5rem" width="30%" />
          <Skeleton height="4rem" />
          <Skeleton height="12rem" />
        </div>
      </section>
    );
  }

  if (query.isError) {
    const notFound =
      query.error instanceof ApiError &&
      (query.error.status === 404 || query.error.code === "trace_not_found");
    if (notFound) {
      return (
        <section className="page">
          <Link className="table-link" to={backTo}>
            {backLabel(backTo)}
          </Link>
          <EmptyState
            title="Trace not found"
            description={`No trace exists with id ${traceId ?? ""}. It may have aged out of the store.`}
          />
        </section>
      );
    }
    return (
      <section className="page">
        <ErrorState
          title="Trace failed to load"
          description="The mock API did not return this trace."
          onRetry={() => void query.refetch()}
        />
      </section>
    );
  }

  const trace = query.data;
  const slowest = slowestStage(trace);
  const failedStage = trace.failedStage
    ? trace.stages.find((stage) => stage.name === trace.failedStage)
    : undefined;

  return (
    <section className="page">
      <p>
        <Link className="table-link" to={backTo}>
          ← {backLabel(backTo)}
        </Link>
      </p>
      <header className="page-header">
        <h1 className="mono">{trace.id}</h1>
        <div className="row">
          <CopyIdButton id={trace.id} />
          <Badge tone={STATUS_TONES[trace.status]}>{trace.status}</Badge>
        </div>
        <p className="muted">
          {formatDateTime(trace.createdAt)} · {trace.model}
        </p>
      </header>

      <div className="grid grid--kpis">
        <Card>
          <div className="card__title">Total latency</div>
          <div className="card__value">{formatDuration(trace.totalLatencyMs)}</div>
        </Card>
        <Card>
          <div className="card__title">Input tokens</div>
          <div className="card__value">{formatNumber(trace.inputTokens)}</div>
        </Card>
        <Card>
          <div className="card__title">Output tokens</div>
          <div className="card__value">{formatNumber(trace.outputTokens)}</div>
        </Card>
        <Card>
          <div className="card__title">Cost</div>
          <div className="card__value">{formatCost(trace.costUsd)}</div>
        </Card>
        <Card>
          <div className="card__title">Slowest stage</div>
          <div className="card__value">
            {slowest ? `${slowest.name} · ${formatDuration(slowest.durationMs)}` : "—"}
          </div>
          {slowest ? (
            <p className="muted">{formatPercent(slowest.sharePct)} of total time</p>
          ) : null}
        </Card>
      </div>

      <Waterfall trace={trace} />

      <div className="grid">
        <Card>
          <div className="card__title">Scores</div>
          <div className="stack">
            <ScoreBar label="Groundedness" value={trace.scores.groundedness} />
            <ScoreBar label="Relevance" value={trace.scores.relevance} />
            <p className="muted">Threshold line at {formatPercent(SCORE_THRESHOLD)}</p>
          </div>
        </Card>
        <Card>
          <div className="card__title">Guardrail</div>
          <div className="stack">
            {trace.guardrailFlagged ? (
              <>
                <Badge tone="danger">Flagged</Badge>
                <p>
                  {trace.guardrailReason
                    ? REASON_LABELS[trace.guardrailReason]
                    : "Reason unavailable"}
                </p>
              </>
            ) : (
              <>
                <Badge tone="success">Not flagged</Badge>
                <p className="muted">No guardrail triggered for this trace.</p>
              </>
            )}
          </div>
        </Card>
      </div>

      {trace.status !== "ok" && failedStage ? (
        <Card>
          <div className="card__title">Failure</div>
          <p>
            Stage <strong>{trace.failedStage}</strong> returned{" "}
            <Badge tone={STATUS_TONES[trace.status]}>{trace.status}</Badge>
            {failedStage.error ? ` — ${failedStage.error}` : ""}
          </p>
        </Card>
      ) : null}

      <Card>
        <details>
          <summary className="card__title" style={{ cursor: "pointer" }}>
            Raw JSON
          </summary>
          <pre className="mono" style={{ overflowX: "auto", fontSize: "var(--font-size-sm)" }}>
            {JSON.stringify(trace, null, 2)}
          </pre>
        </details>
      </Card>
    </section>
  );
}
