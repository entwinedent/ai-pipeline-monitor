import { expect, test } from "@playwright/test";

test("outage scenario surfaces the scenario badge and anomaly banner", async ({ page }) => {
  await page.goto("/settings");
  await page.locator("#scenario-duration").selectOption("120000");
  await page.getByTestId("start-outage").click();
  await expect(page.getByTestId("scenario-outage")).toContainText("active", {
    timeout: 15_000,
  });

  await page.goto("/");
  await expect(page.locator(".banner--warning")).toContainText("outage", {
    timeout: 20_000,
  });
  await expect(page.locator(".banner--danger")).toContainText(/anomaly/i, {
    timeout: 120_000,
  });
});
