import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { CostPage } from "./CostPage";

const server = setupServer();

const COST_METRICS = {
  windowMinutes: 60,
  bucketSeconds: 120,
  totals: {
    traceCount: 3,
    totalCostUsd: 0.013,
    avgCostUsd: 0.004333,
    p50CostUsd: 0.002,
    p95CostUsd: 0.01,
    flaggedCostUsd: 0.001,
    flaggedCostShare: 0.0769,
  },
  models: [
    {
      model: "apm-large",
      costUsd: 0.01,
      traceCount: 1,
      sharePct: 0.7692,
      avgCostUsd: 0.01,
      inputTokens: 500,
      outputTokens: 200,
    },
    {
      model: "apm-small",
      costUsd: 0.003,
      traceCount: 2,
      sharePct: 0.2308,
      avgCostUsd: 0.0015,
      inputTokens: 200,
      outputTokens: 100,
    },
  ],
  stages: [
    { stage: "generate", costUsd: 0.0118, traceCount: 3, sharePct: 0.9077 },
    { stage: "retrieve", costUsd: 0.00004, traceCount: 2, sharePct: 0.0031 },
  ],
  errors: {
    traceCount: 1,
    costUsd: 0.002,
    sharePct: 0.1538,
    byStatus: [{ status: "timeout", traceCount: 1, costUsd: 0.002 }],
    byFailedStage: [{ stage: "generate", traceCount: 1, costUsd: 0.002 }],
  },
  series: [
    {
      start: "2026-01-01T11:55:00.000Z",
      costUsd: 0.013,
      traceCount: 3,
      models: { "apm-small": 0.003, "apm-large": 0.01 },
    },
  ],
};

const TRACES = {
  items: [
    {
      id: "trace_0001_abc",
      createdAt: "2026-01-01T11:55:00.000Z",
      model: "apm-large",
      inputTokens: 500,
      outputTokens: 200,
      costUsd: 0.01,
      totalLatencyMs: 1200,
      status: "ok",
      stages: [],
      scores: { groundedness: 0.9, relevance: 0.9 },
      guardrailFlagged: false,
    },
  ],
  nextCursor: null,
  total: 1,
};

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/cost"]}>
        <Routes>
          <Route path="/cost" element={<CostPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("CostPage", () => {
  it("renders KPIs, model breakdown, stage allocation, error spend, and outliers", async () => {
    server.use(
      http.get("*/api/metrics/cost", () => HttpResponse.json(COST_METRICS)),
      http.get("*/api/traces", () => HttpResponse.json(TRACES)),
    );

    renderPage();

    expect(await screen.findByText("Total spend")).toBeInTheDocument();
    expect(screen.getByText("Avg cost / trace")).toBeInTheDocument();
    expect(screen.getByText("Error spend")).toBeInTheDocument();
    expect(screen.getByText("Flagged-output spend")).toBeInTheDocument();

    expect(screen.getByText("Cost by model")).toBeInTheDocument();
    expect(screen.getAllByText("apm-large").length).toBeGreaterThan(0);
    expect(screen.getByText("Where the money goes")).toBeInTheDocument();
    expect(screen.getAllByText("Generate").length).toBeGreaterThan(0);

    expect(screen.getByText("Cost of errors")).toBeInTheDocument();
    expect(screen.getByText("timeout traces")).toBeInTheDocument();

    expect(screen.getByText("Costliest traces")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /View all traces by cost/ })).toHaveAttribute(
      "href",
      "/traces?sortBy=cost&sortDir=desc",
    );
    expect(screen.queryByText(/NaN/)).not.toBeInTheDocument();
  });
});
