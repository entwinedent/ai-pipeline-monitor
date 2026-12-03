import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { TraceDetailPage } from "./TraceDetailPage";

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function renderPage(traceId = "trace_test", state?: unknown) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter
        initialEntries={[{ pathname: `/traces/${traceId}`, state }]}
      >
        <Routes>
          <Route path="/traces/:traceId" element={<TraceDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("TraceDetailPage", () => {
  it("shows a loading skeleton while the trace request is pending", async () => {
    server.use(
      http.get("*/api/traces/:id", async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
        return HttpResponse.json({ error: { code: "x", message: "x" } }, { status: 500 });
      }),
    );

    renderPage();
    expect(screen.getByLabelText("Loading trace")).toBeInTheDocument();
  });

  it("shows a not-found state for a 404 without retrying", async () => {
    server.use(
      http.get("*/api/traces/:id", () =>
        HttpResponse.json(
          { error: { code: "trace_not_found", message: "missing" } },
          { status: 404 },
        ),
      ),
    );

    renderPage("trace_missing");
    expect(await screen.findByText("Trace not found")).toBeInTheDocument();
    expect(
      screen.getByText(/No trace exists with id trace_missing/),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Back to traces/ })).toHaveAttribute(
      "href",
      "/traces",
    );
  });

  it("shows a retryable error state for non-404 failures", async () => {
    server.use(
      http.get("*/api/traces/:id", () =>
        HttpResponse.json(
          { error: { code: "internal", message: "boom" } },
          { status: 500 },
        ),
      ),
    );

    renderPage("trace_broken");
    expect(await screen.findByText("Trace failed to load", {}, { timeout: 8000 })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
  });
});
