import { useQuery } from "@tanstack/react-query";
import { Badge, Button, Card, Skeleton } from "../../../components/ui";
import { ErrorState, LoadingState } from "../../../components/feedback";
import { useNow } from "../../../hooks";
import { request } from "../../../lib/api";
import { formatCost, formatNumber, formatPercent } from "../../../lib/format";
import { healthResponseSchema } from "../../../types/health";
import { useMetricsSummary } from "../hooks/useMetricsSummary";

function formatUptime(uptimeMs: number): string {
  const seconds = Math.floor(uptimeMs / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

export function OverviewPage() {
  const health = useQuery({
    queryKey: ["health"],
    queryFn: () => request("/health", { schema: healthResponseSchema }),
    retry: 1,
    refetchInterval: 10_000,
    refetchIntervalInBackground: false,
    structuralSharing: true,
  });
  const metrics = useMetricsSummary(24 * 60, 10_000);
  const now = useNow(1000);

  const qualityScore = metrics.data
    ? (metrics.data.avgGroundedness + metrics.data.avgRelevance) / 2
    : null;
  const updatedSeconds = metrics.dataUpdatedAt
    ? Math.max(0, Math.round((now - metrics.dataUpdatedAt) / 1000))
    : null;
  const refreshing = metrics.isFetching || health.isFetching;

  const refresh = () => {
    void metrics.refetch();
    void health.refetch();
  };

  return (
    <section className="page">
      <header className="page-header">
        <h1>Overview</h1>
        <p className="muted">Pipeline health, cost, and quality at a glance.</p>
      </header>

      {health.isPending ? (
        <LoadingState label="Loading pipeline health" />
      ) : health.isError || !health.data ? (
        <ErrorState
          title="Pipeline health unavailable"
          description="The mock API did not respond. Start the server with `npm run dev -w @apm/server`."
          onRetry={() => void health.refetch()}
        />
      ) : (
        <>
          <div className="row overview-meta">
            <span className="muted">
              {updatedSeconds === null ? "Updated —" : `Updated ${updatedSeconds}s ago`}
            </span>
            <Button variant="ghost" onClick={refresh} disabled={refreshing}>
              {refreshing ? "Refreshing…" : "Refresh"}
            </Button>
          </div>
          <div className="grid grid--kpis">
            <Card>
              <div className="card__title">API status</div>
              <div className="card__value">
                <Badge tone={health.data.status === "ok" ? "success" : "warning"}>
                  {health.data.status}
                </Badge>
              </div>
            </Card>
            <Card>
              <div className="card__title">Uptime</div>
              <div className="card__value">{formatUptime(health.data.uptimeMs)}</div>
            </Card>
            <Card>
              <div className="card__title">Last heartbeat</div>
              <div className="card__value mono" style={{ fontSize: "var(--font-size-md)" }}>
                {new Date(health.data.timestamp).toLocaleTimeString()}
              </div>
            </Card>
            <Card>
              <div className="card__title">Traces (24h)</div>
              <div className="card__value">
                {metrics.isPending ? (
                  <Skeleton height="1.25rem" width="4rem" />
                ) : metrics.data ? (
                  formatNumber(metrics.data.traceCount)
                ) : (
                  "—"
                )}
              </div>
            </Card>
            <Card>
              <div className="card__title">Est. cost (24h)</div>
              <div className="card__value">
                {metrics.isPending ? (
                  <Skeleton height="1.25rem" width="4rem" />
                ) : metrics.data ? (
                  formatCost(metrics.data.totalCostUsd)
                ) : (
                  "—"
                )}
              </div>
            </Card>
            <Card>
              <div className="card__title">Quality score</div>
              <div className="card__value">
                {metrics.isPending ? (
                  <Skeleton height="1.25rem" width="4rem" />
                ) : qualityScore !== null ? (
                  formatPercent(qualityScore)
                ) : (
                  "—"
                )}
              </div>
            </Card>
          </div>
        </>
      )}
    </section>
  );
}
