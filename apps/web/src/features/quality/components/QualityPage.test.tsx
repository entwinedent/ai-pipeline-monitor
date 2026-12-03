import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { QualityPage } from "./QualityPage";

vi.mock("../../../hooks", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../hooks")>();
  return {
    ...actual,
    useTraceStream: () => ({
      state: {
        traces: [],
        events: [],
        paused: false,
        pendingCount: 0,
        droppedCount: 0,
        status: "live",
      },
      pause: vi.fn(),
      resume: vi.fn(),
    }),
  };
});

const server = setupServer();

const ZERO_QUALITY = {
  windowMinutes: 60,
  bucketSeconds: 120,
  totals: {
    traceCount: 0,
    flaggedCount: 0,
    flagRate: 0,
    thumbsDownCount: 0,
    lowQualityCount: 0,
  },
  reasons: [],
  models: [],
  series: [],
  histogram: {
    groundedness: Array(10).fill(0),
    relevance: Array(10).fill(0),
  },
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
      <MemoryRouter initialEntries={["/quality"]}>
        <Routes>
          <Route path="/quality" element={<QualityPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("QualityPage", () => {
  it("renders zero-state KPIs and empty sections when nothing is flagged", async () => {
    server.use(
      http.get("*/api/metrics/quality", () => HttpResponse.json(ZERO_QUALITY)),
      http.get("*/api/traces", () =>
        HttpResponse.json({ items: [], nextCursor: null, total: 0 }),
      ),
    );

    renderPage();

    expect(await screen.findByText("Guardrail triggers")).toBeInTheDocument();
    expect(screen.getByText("Avg groundedness")).toBeInTheDocument();
    expect(screen.getByText("Avg relevance")).toBeInTheDocument();
    expect(screen.getByText("Thumbs down")).toBeInTheDocument();

    // All KPI values are zero / em-dash, never NaN.
    expect(screen.queryByText(/NaN/)).not.toBeInTheDocument();
    expect(screen.getAllByText("—").length).toBeGreaterThan(0);

    expect(
      await screen.findByText("No guardrail triggers in this window."),
    ).toBeInTheDocument();
    expect(await screen.findByText("No flagged traces")).toBeInTheDocument();
  });
});
