import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Trace } from "@apm/shared";
import { describe, expect, it, vi } from "vitest";
import { TracesTable } from "./TracesTable";

function trace(id: string): Trace {
  return {
    id,
    createdAt: "2026-01-01T00:00:00.000Z",
    model: "apm-small",
    inputTokens: 100,
    outputTokens: 50,
    costUsd: 0.001,
    totalLatencyMs: 100,
    status: "ok",
    stages: [{ name: "retrieve", startOffsetMs: 0, durationMs: 10, status: "ok" }],
    scores: { groundedness: 0.8, relevance: 0.8 },
    guardrailFlagged: false,
  };
}

function renderTable(overrides: Partial<Parameters<typeof TracesTable>[0]> = {}) {
  return render(
    <TracesTable
      traces={[trace("trace_a"), trace("trace_b")]}
      sortBy="time"
      sortDir="desc"
      onSort={vi.fn()}
      {...overrides}
    />,
  );
}

describe("TracesTable sort headers", () => {
  it("marks the active column with aria-sort and others as none", () => {
    renderTable({ sortBy: "latency", sortDir: "asc" });

    const headers = screen.getAllByRole("columnheader");
    const latencyHeader = headers.find((h) => h.textContent?.includes("Latency"));
    const costHeader = headers.find((h) => h.textContent?.includes("Cost"));

    expect(latencyHeader).toHaveAttribute("aria-sort", "ascending");
    expect(costHeader).toHaveAttribute("aria-sort", "none");
  });

  it("calls onSort with the column key when a header button is clicked", async () => {
    const user = userEvent.setup();
    const onSort = vi.fn();
    renderTable({ onSort });

    await user.click(screen.getByRole("button", { name: /Latency/ }));
    expect(onSort).toHaveBeenCalledWith("latency");

    await user.click(screen.getByRole("button", { name: /Cost/ }));
    expect(onSort).toHaveBeenCalledWith("cost");
  });

  it("announces descending state for the active desc sort", () => {
    renderTable({ sortBy: "cost", sortDir: "desc" });
    const costHeader = screen
      .getAllByRole("columnheader")
      .find((h) => h.textContent?.includes("Cost"));
    expect(costHeader).toHaveAttribute("aria-sort", "descending");
  });
});
