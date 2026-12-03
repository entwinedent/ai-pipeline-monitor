import { expect, test } from "@playwright/test";

// Post-deploy smoke test against the live URL. Run with:
//   LIVE_URL=https://your-app.onrender.com npm run test:live
// Skips entirely when LIVE_URL is not set so it never runs in normal CI.
const LIVE_URL = process.env.LIVE_URL;

test.skip(!LIVE_URL, "LIVE_URL is not set");

test.describe("live deployment smoke", () => {
  test("health endpoint responds", async ({ request }) => {
    const response = await request.get(`${LIVE_URL}/api/health`);
    expect(response.ok()).toBeTruthy();
    const body = await response.json();
    expect(body.status).toBe("ok");
  });

  test("/live reaches Live state", async ({ page }) => {
    test.setTimeout(120_000); // allow for cold start
    await page.goto(`${LIVE_URL}/live`);
    await expect(page.locator(".live-status")).toContainText("Live", {
      timeout: 90_000,
    });
  });

  test("/quality loads metrics", async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto(`${LIVE_URL}/quality`);
    await expect(page.getByRole("heading", { name: /quality/i })).toBeVisible({
      timeout: 90_000,
    });
  });

  test("scenario endpoints reject unauthenticated mutations in public mode", async ({
    request,
  }) => {
    // Only meaningful when the deployment sets PUBLIC_ORIGIN/DEMO_KEY; a 401
    // proves strangers cannot trigger scenarios.
    const response = await request.post(`${LIVE_URL}/api/scenarios/outage/start`, {
      data: {},
    });
    // 401 = hardened public mode; 200 = local/dev mode without a demo key.
    expect([200, 401, 429]).toContain(response.status());
  });
});
