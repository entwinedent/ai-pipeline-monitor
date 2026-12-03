import { expect, test } from "@playwright/test";

test("live feed streams real-time traces", async ({ page }) => {
  await page.goto("/live");
  await expect(page.locator(".live-status")).toContainText("Live", { timeout: 15_000 });
  await expect(
    page.locator('.vtable--live [role="row"][aria-rowindex]').first(),
  ).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId("stream-count")).toContainText("Stream connections: 1", {
    timeout: 15_000,
  });
});

test("live feed row opens trace detail and back returns to the feed", async ({ page }) => {
  await page.goto("/live");
  await expect(page.locator(".live-status")).toContainText("Live", { timeout: 15_000 });

  const firstLink = page
    .locator('.vtable--live [role="row"][aria-rowindex] a.table-link')
    .first();
  await expect(firstLink).toBeVisible({ timeout: 15_000 });
  await firstLink.click();

  await expect(page).toHaveURL(/\/traces\/.+/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("trace_");

  await page.getByRole("link", { name: /Back to live feed/ }).click();
  await expect(page).toHaveURL(/\/live$/);
  await expect(
    page.locator('.vtable--live [role="row"][aria-rowindex]').first(),
  ).toBeVisible({ timeout: 15_000 });
});
