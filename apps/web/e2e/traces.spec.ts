import { expect, test } from "@playwright/test";

test("traces filters by status, model, and min latency through the URL", async ({ page }) => {
  await page.goto("/traces");
  await expect(page.locator('.vtable--traces [role="row"][aria-rowindex]').first()).toBeVisible({
    timeout: 15_000,
  });

  // Status filter — every visible status badge must be "error".
  await page.getByLabel("Filter by status").selectOption("error");
  await expect(page).toHaveURL(/status=error/);
  await expect(page.locator(".vtable--traces .badge--success")).toHaveCount(0);
  await expect(page.locator(".vtable--traces .badge--danger").first()).toBeVisible();

  // Model filter — visible rows must all show the chosen model.
  await page.getByLabel("Filter by model").selectOption("apm-large");
  await expect(page).toHaveURL(/model=apm-large/);
  const modelCells = page.locator('.vtable--traces [role="row"][aria-rowindex] [role="cell"]');
  await expect(modelCells.first()).toBeVisible();
  const count = await page.locator('.vtable--traces [role="row"][aria-rowindex]').count();
  for (let i = 0; i < Math.min(count, 5); i++) {
    const row = page.locator('.vtable--traces [role="row"][aria-rowindex]').nth(i);
    await expect(row.locator('[role="cell"]').nth(1)).toHaveText("apm-large");
  }

  // Min latency — debounced input writes the param; reload keeps it.
  await page.getByLabel("Minimum latency in milliseconds").fill("1500");
  await expect(page).toHaveURL(/minLatencyMs=1500/, { timeout: 5_000 });

  await page.reload();
  await expect(page.getByLabel("Filter by status")).toHaveValue("error");
  await expect(page.getByLabel("Filter by model")).toHaveValue("apm-large");
  await expect(page.getByLabel("Minimum latency in milliseconds")).toHaveValue("1500");
  await expect(page).toHaveURL(/status=error/);
});

test("sort state lives in the URL and survives a refresh", async ({ page }) => {
  await page.goto("/traces");
  await expect(page.locator('.vtable--traces [role="row"][aria-rowindex]').first()).toBeVisible({
    timeout: 15_000,
  });

  // Click Cost header: URL gains sortBy=cost&sortDir=asc and aria-sort flips.
  await page.getByRole("button", { name: /Cost/ }).click();
  await expect(page).toHaveURL(/sortBy=cost/);
  await expect(page).toHaveURL(/sortDir=asc/);
  const costHeader = page.getByRole("columnheader").filter({ hasText: "Cost" });
  await expect(costHeader).toHaveAttribute("aria-sort", "ascending");

  // Reload: the sort must come from the URL, not component state.
  await page.reload();
  await expect(page.getByRole("columnheader").filter({ hasText: "Cost" })).toHaveAttribute(
    "aria-sort",
    "ascending",
    { timeout: 15_000 },
  );
  await expect(page).toHaveURL(/sortBy=cost/);
});
