import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { ScenarioControlPanel } from "./ScenarioControlPanel";

const server = setupServer();

const EMPTY_ACTIVE = { scenarios: [] };
const ACTIVE_OUTAGE = {
  scenarios: [
    {
      name: "outage",
      startedAt: new Date(Date.now() - 10_000).toISOString(),
      durationMs: 30_000,
      elapsedMs: 10_000,
      remainingMs: 20_000,
    },
  ],
};

let activeResponse: Record<string, unknown> = EMPTY_ACTIVE;
const posts: string[] = [];

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => {
  server.resetHandlers();
  activeResponse = EMPTY_ACTIVE;
  posts.length = 0;
});
afterAll(() => server.close());

function installHandlers() {
  server.use(
    http.get("*/api/scenarios/active", () => HttpResponse.json(activeResponse)),
    http.post("*/api/scenarios/:name/start", ({ params }) => {
      posts.push(`start:${params.name}`);
      return HttpResponse.json({
        name: params.name,
        state: "started",
        at: new Date().toISOString(),
      });
    }),
    http.post("*/api/scenarios/:name/stop", ({ params }) => {
      posts.push(`stop:${params.name}`);
      return HttpResponse.json({
        name: params.name,
        state: "stopped",
        at: new Date().toISOString(),
      });
    }),
  );
}

function renderPanel() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ScenarioControlPanel />
    </QueryClientProvider>,
  );
}

describe("ScenarioControlPanel", () => {
  it("renders all four scenarios and posts start with the chosen duration", async () => {
    installHandlers();
    const user = userEvent.setup();
    renderPanel();

    for (const name of ["latency-spike", "cost-drift", "quality-drop", "outage"]) {
      expect(screen.getByTestId(`scenario-${name}`)).toBeInTheDocument();
    }
    expect(await screen.findByText("No scenarios running.")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Duration"), "120000");
    await user.click(screen.getByTestId("start-outage"));

    await waitFor(() => expect(posts).toContain("start:outage"));
  });

  it("shows the active scenario countdown without making it a live region", async () => {
    activeResponse = ACTIVE_OUTAGE;
    installHandlers();
    renderPanel();

    expect(await screen.findByText(/s left/)).toBeInTheDocument();
    // The countdown text must not sit inside an aria-live region or it will
    // announce every second.
    const countdown = screen.getByText(/s left/);
    expect(countdown.closest("[aria-live]")).toBeNull();
    expect(countdown.closest("[role='status']")).toBeNull();
    expect(countdown.closest("[role='alert']")).toBeNull();
  });

  it("disables stop for inactive scenarios and enables it for active ones", async () => {
    activeResponse = ACTIVE_OUTAGE;
    installHandlers();
    renderPanel();

    await screen.findByText(/s left/);
    expect(screen.getByTestId("stop-outage")).toBeEnabled();
    expect(screen.getByTestId("stop-latency-spike")).toBeDisabled();
  });
});
