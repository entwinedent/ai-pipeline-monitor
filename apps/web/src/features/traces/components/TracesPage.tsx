import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import type { TraceListQuery } from "@apm/shared";
import { Button } from "../../../components/ui";
import { EmptyState, ErrorState } from "../../../components/feedback";
import { useTraces } from "../hooks/useTraces";
import { FilterBar } from "./FilterBar";
import { TracesTable, TracesTableSkeleton } from "./TracesTable";

const VALID_STATUSES = new Set(["ok", "error", "timeout"]);

export function TracesPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = useMemo<Partial<TraceListQuery>>(() => {
    const statusParam = searchParams.get("status");
    const modelParam = searchParams.get("model");
    const minLatencyParam = searchParams.get("minLatencyMs");
    const minLatency = minLatencyParam ? Number(minLatencyParam) : undefined;

    return {
      ...(statusParam && VALID_STATUSES.has(statusParam)
        ? { status: statusParam as TraceListQuery["status"] }
        : {}),
      ...(modelParam ? { model: modelParam } : {}),
      ...(minLatency !== undefined && Number.isFinite(minLatency) && minLatency >= 0
        ? { minLatencyMs: minLatency }
        : {}),
    };
  }, [searchParams]);

  const query = useTraces(filters);
  const traces = query.data?.pages.flatMap((page) => page.items) ?? [];
  const total = query.data?.pages[0]?.total ?? 0;

  return (
    <section className="page">
      <header className="page-header">
        <h1>Traces</h1>
        <p className="muted">Searchable trace history with filters that live in the URL.</p>
      </header>

      <FilterBar />

      {query.isPending ? (
        <TracesTableSkeleton />
      ) : query.isError ? (
        <ErrorState
          title="Traces failed to load"
          description="The mock API did not return a valid trace list."
          onRetry={() => void query.refetch()}
        />
      ) : traces.length === 0 ? (
        <EmptyState
          title="No traces match these filters"
          description="Try widening the filters or clearing them to see recent traffic."
          action={
            <Button variant="secondary" onClick={() => setSearchParams({}, { replace: true })}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <>
          <div className="row">
            <span className="muted">
              Showing {traces.length} of {total} traces
            </span>
          </div>
          <TracesTable traces={traces} />
          {query.hasNextPage ? (
            <div>
              <Button
                variant="secondary"
                onClick={() => void query.fetchNextPage()}
                disabled={query.isFetchingNextPage}
              >
                {query.isFetchingNextPage ? "Loading…" : "Load more"}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
