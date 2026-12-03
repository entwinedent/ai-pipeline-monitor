import { expect, test } from "@playwright/test";

test("skip link moves focus to main content", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();

  await page.keyboard.press("Tab");
  const skipLink = page.getByRole("link", { name: /skip to content/i });
  await expect(skipLink).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();
});

test("route changes update the title and move focus to the page heading", async ({ page }) => {
  await page.goto("/live");
  await expect(page).toHaveTitle(/Live Feed/);
  await expect(page.locator(".live-status")).toContainText("Live", {
    timeout: 15_000,
  });

  // Keyboard-open the first trace from the live feed.
  const firstLink = page.locator('.vtable--live [role="row"][aria-rowindex] a.table-link').first();
  await firstLink.focus();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\/traces\/.+/);
  await expect(page).toHaveTitle(/Trace detail/);
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();

  // Back link returns to the feed.
  const back = page.getByRole("link", { name: /Back to live feed/ });
  await back.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/live$/);
  await expect(page).toHaveTitle(/Live Feed/);
});
