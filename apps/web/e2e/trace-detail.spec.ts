import { expect, test } from "@playwright/test";

test("trace detail renders waterfall, scores, and returns to traces", async ({
  page,
}) => {
  await page.goto("/traces");
  await page.waitForSelector('[role="row"][aria-rowindex]', { timeout: 15_000 });

  const firstLink = page
    .locator('.vtable--traces [role="row"][aria-rowindex] a.table-link')
    .first();
  await firstLink.click();
  await expect(page).toHaveURL(/\/traces\/.+/);

  await expect(page.getByRole("heading", { level: 1 })).toContainText("trace_");
  await expect(page.getByText("Stage waterfall")).toBeVisible();
  await expect(page.locator(".score-row__label", { hasText: "Groundedness" })).toBeVisible();
  await expect(page.locator(".score-row__label", { hasText: "Relevance" })).toBeVisible();
  await expect(page.locator(".card__title", { hasText: "Guardrail" })).toBeVisible();

  // The real content is the row list; bars are decorative.
  await expect(page.locator(".waterfall")).toHaveAttribute("aria-hidden", "true");
  await expect(page.locator(".traces-table tbody tr").first()).toBeVisible();

  await page.getByRole("link", { name: /Back to traces/ }).click();
  await expect(page).toHaveURL(/\/traces/);
});

test("unknown trace id shows a not-found state", async ({ page }) => {
  await page.goto("/traces/trace_does_not_exist");
  await expect(page.getByText("Trace not found")).toBeVisible({ timeout: 15_000 });
});
