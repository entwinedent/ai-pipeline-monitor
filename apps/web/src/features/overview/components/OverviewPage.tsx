import { useQuery } from "@tanstack/react-query";
import { Badge, Card } from "../../../components/ui";
import { ErrorState, LoadingState } from "../../../components/feedback";
import { request } from "../../../lib/api";
import { healthResponseSchema } from "../../../types/health";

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
  });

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
            <div className="card__value">—</div>
          </Card>
          <Card>
            <div className="card__title">Est. cost (24h)</div>
            <div className="card__value">—</div>
          </Card>
          <Card>
            <div className="card__title">Quality score</div>
            <div className="card__value">—</div>
          </Card>
        </div>
      )}
    </section>
  );
}
