import { defineConfig } from "@playwright/test";

// PLAYWRIGHT_BASE_URL points the suite at an already-running deployment
// (e.g. the single-process production server on :8787 in e2e CI). When set,
// Playwright does not spawn the dev servers.
const externalBaseUrl = process.env.PLAYWRIGHT_BASE_URL;

export default defineConfig({
  testDir: "./apps/web/e2e",
  timeout: 150_000,
  retries: 0,
  workers: 1,
  use: {
    baseURL: externalBaseUrl ?? "http://localhost:5173",
  },
  webServer: externalBaseUrl
    ? undefined
    : [
        {
          command: "npm run dev -w @apm/server",
          url: "http://localhost:8787/api/health",
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
          env: { APM_TEST_HOOKS: "1" },
        },
        {
          command: "npm run dev -w @apm/web",
          url: "http://localhost:5173",
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
        },
      ],
});
