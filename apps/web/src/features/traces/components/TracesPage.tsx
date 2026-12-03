import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import {
  guardrailReasonSchema,
  traceSortBySchema,
  traceSortDirSchema,
  type TraceListQuery,
  type TraceSortBy,
} from "@apm/shared";
import { Button } from "../../../components/ui";
import { EmptyState, ErrorState } from "../../../components/feedback";
import { useTraces } from "../hooks/useTraces";
import { RenderProfiler } from "../../../lib/render-profiler";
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
    const flaggedParam = searchParams.get("guardrailFlagged");
    const reasonParam = searchParams.get("guardrailReason");
    const reasonParsed = guardrailReasonSchema.safeParse(reasonParam);

    return {
      ...(statusParam && VALID_STATUSES.has(statusParam)
        ? { status: statusParam as TraceListQuery["status"] }
        : {}),
      ...(modelParam ? { model: modelParam } : {}),
      ...(minLatency !== undefined && Number.isFinite(minLatency) && minLatency >= 0
        ? { minLatencyMs: minLatency }
        : {}),
      ...(flaggedParam === "true" || flaggedParam === "false"
        ? { guardrailFlagged: flaggedParam === "true" }
        : {}),
      ...(reasonParsed.success ? { guardrailReason: reasonParsed.data } : {}),
    };
  }, [searchParams]);

  const sortByParam = searchParams.get("sortBy");
  const sortDirParam = searchParams.get("sortDir");
  const sortByParsed = traceSortBySchema.safeParse(sortByParam ?? "time");
  const sortDirParsed = traceSortDirSchema.safeParse(sortDirParam ?? "desc");
  const sortBy = sortByParsed.success ? sortByParsed.data : "time";
  const sortDir = sortDirParsed.success ? sortDirParsed.data : "desc";

  const query = useTraces({ ...filters, sortBy, sortDir });
  const traces = query.data?.pages.flatMap((page) => page.items) ?? [];
  const total = query.data?.pages[0]?.total ?? 0;

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;

  const handleSort = useCallback(
    (key: TraceSortBy) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          if (key === sortBy) {
            next.set("sortDir", sortDir === "asc" ? "desc" : "asc");
          } else {
            next.set("sortBy", key);
            next.set("sortDir", key === "time" ? "desc" : "asc");
          }
          if (next.get("sortBy") === "time" && next.get("sortDir") === "desc") {
            next.delete("sortBy");
            next.delete("sortDir");
          }
          return next;
        },
        { replace: true },
      );
    },
    [sortBy, sortDir, setSearchParams],
  );

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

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
          <RenderProfiler id="traces-table">
            <TracesTable
              traces={traces}
              sortBy={sortBy}
              sortDir={sortDir}
              onSort={handleSort}
              returnTo={`/traces${searchParams.size > 0 ? `?${searchParams.toString()}` : ""}`}
              onEndReached={handleEndReached}
            />
          </RenderProfiler>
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
