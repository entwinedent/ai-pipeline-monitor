import { expect, test } from "@playwright/test";

test("outage scenario surfaces the scenario badge and anomaly banner", async ({
  page,
  request,
}) => {
  const before = await (await request.get("/api/anomalies")).json();
  const beforeIds = new Set(before.anomalies.map((a: { id: string }) => a.id));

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

  await expect
    .poll(
      async () => {
        const res = await request.get("/api/anomalies");
        const body = await res.json();
        return body.anomalies.some(
          (a: { id: string }) => !beforeIds.has(a.id),
        );
      },
      { timeout: 120_000, intervals: [2_000] },
    )
    .toBe(true);

  await expect(page.locator(".banner--danger")).toBeVisible();

  await request.post("/api/scenarios/outage/stop");
});
