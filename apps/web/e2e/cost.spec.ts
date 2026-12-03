import { expect, test } from "@playwright/test";

test("cost page renders KPIs, model breakdown, and error spend", async ({ page }) => {
  await page.goto("/cost");
  await expect(page.getByRole("heading", { name: "Cost" })).toBeVisible();
  await expect(page.getByText("Total spend")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Cost by model", { exact: true })).toBeVisible();
  await expect(page.getByText("Cost of errors")).toBeVisible();
  await expect(page.getByText("Costliest traces")).toBeVisible();
});
