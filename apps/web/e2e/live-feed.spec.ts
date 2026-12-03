import { expect, test } from "@playwright/test";

test("live feed streams real-time traces", async ({ page }) => {
  await page.goto("/live");
  await expect(page.locator(".live-status")).toContainText("Live", { timeout: 15_000 });
  await expect(page.locator(".live-feed-table tbody tr").first()).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByTestId("stream-count")).toContainText("Stream connections: 1", {
    timeout: 15_000,
  });
});
