import { expect, test } from "@playwright/test";

test("live feed recovers when the server aborts open streams", async ({ page, request }) => {
  await page.goto("/live");
  await expect(page.locator(".live-status")).toContainText("Live", {
    timeout: 15_000,
  });

  const res = await request.post("/api/test/abort-streams");
  test.skip(
    res.status() === 404,
    "server was not started with APM_TEST_HOOKS=1 (reused dev server?)",
  );
  expect(res.ok()).toBeTruthy();

  // The client should notice the dropped stream, reconnect with backoff,
  // and replay missed events via Last-Event-ID.
  await expect(page.locator(".live-status")).toContainText("Live", {
    timeout: 45_000,
  });
  await expect(page.locator('.vtable--live [role="row"][aria-rowindex]').first()).toBeVisible({
    timeout: 15_000,
  });
});

test("live feed reflects browser offline/online transitions", async ({ page, context }) => {
  await page.goto("/live");
  await expect(page.locator(".live-status")).toContainText("Live", {
    timeout: 15_000,
  });

  await context.setOffline(true);
  await expect(page.locator(".live-status")).toContainText(/Offline|Reconnecting/, {
    timeout: 20_000,
  });

  await context.setOffline(false);
  await expect(page.locator(".live-status")).toContainText("Live", {
    timeout: 45_000,
  });
});
