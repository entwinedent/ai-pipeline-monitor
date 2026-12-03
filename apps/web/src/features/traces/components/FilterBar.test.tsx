import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { FilterBar } from "./FilterBar";

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.search}</output>;
}

function renderBar(initialEntry = "/traces") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <FilterBar />
      <LocationProbe />
    </MemoryRouter>,
  );
}

const search = () => screen.getByTestId("location").textContent ?? "";

describe("FilterBar", () => {
  it("reflects URL params in the controls and updates them on change", async () => {
    const user = userEvent.setup();
    renderBar("/traces?status=error&model=apm-small&minLatencyMs=500");

    expect(screen.getByLabelText("Filter by status")).toHaveValue("error");
    expect(screen.getByLabelText("Filter by model")).toHaveValue("apm-small");
    expect(screen.getByLabelText("Minimum latency in milliseconds")).toHaveValue(500);

    await user.selectOptions(screen.getByLabelText("Filter by status"), "timeout");
    await waitFor(() => expect(search()).toContain("status=timeout"));
    expect(search()).toContain("model=apm-small");

    await user.click(screen.getByRole("button", { name: "Clear" }));
    await waitFor(() => expect(search()).toBe(""));
  });

  it("debounces the min-latency input into the URL", async () => {
    const user = userEvent.setup();
    renderBar("/traces");

    const input = screen.getByLabelText("Minimum latency in milliseconds");
    await user.type(input, "750");
    await waitFor(() => expect(search()).toContain("minLatencyMs=750"), {
      timeout: 2000,
    });
  });

  it("ignores non-numeric and negative latency input", async () => {
    const user = userEvent.setup();
    renderBar("/traces");

    const input = screen.getByLabelText("Minimum latency in milliseconds");
    await user.type(input, "-50");
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(search()).not.toContain("minLatencyMs");
  });
});
