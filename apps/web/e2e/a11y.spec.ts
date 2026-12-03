import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

const STATIC_ROUTES = ["/", "/live", "/traces", "/quality", "/anomalies", "/settings", "/cost"];
const THEMES = ["light", "dark"] as const;

async function setTheme(page: Page, theme: "light" | "dark") {
  await page.addInitScript((value) => {
    window.localStorage.setItem("apm-theme", value);
  }, theme);
}

async function expectNoSeriousViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  const serious = results.violations.filter(
    (violation) => violation.impact === "serious" || violation.impact === "critical",
  );
  expect(serious, JSON.stringify(serious.map((v) => v.id))).toEqual([]);
}

async function firstTraceId(request: APIRequestContext): Promise<string> {
  const res = await request.get("/api/traces?limit=1&sortBy=time&sortDir=desc");
  const body = await res.json();
  return body.items[0].id as string;
}

for (const theme of THEMES) {
  for (const route of STATIC_ROUTES) {
    test(`axe: ${route} in ${theme} theme`, async ({ page }) => {
      await setTheme(page, theme);
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      await expectNoSeriousViolations(page);
    });
  }
}

test("axe: trace detail page in both themes", async ({ page, request }) => {
  const id = await firstTraceId(request);
  await page.goto(`/traces/${id}`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("trace_");
  for (const theme of THEMES) {
    await page.evaluate((value) => window.localStorage.setItem("apm-theme", value), theme);
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("trace_");
    await expectNoSeriousViolations(page);
  }
});
