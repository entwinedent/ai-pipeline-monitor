import { expect, test, type APIRequestContext } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

async function firstTraceId(request: APIRequestContext): Promise<string> {
  const res = await request.get("/api/traces?limit=1&sortBy=time&sortDir=desc");
  const body = await res.json();
  return body.items[0].id as string;
}

test("trace detail page has no serious accessibility violations", async ({
  page,
  request,
}) => {
  const id = await firstTraceId(request);
  await page.goto(`/traces/${id}`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("trace_");

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  const serious = results.violations.filter(
    (violation) => violation.impact === "serious" || violation.impact === "critical",
  );
  expect(serious, JSON.stringify(serious.map((v) => v.id))).toEqual([]);
});

test("quality page has no serious accessibility violations", async ({ page }) => {
  await page.goto("/quality");
  await expect(page.getByRole("heading", { level: 1, name: "Quality" })).toBeVisible();
  await expect(
    page.locator(".card__title", { hasText: "Guardrail triggers" }).first(),
  ).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  const serious = results.violations.filter(
    (violation) => violation.impact === "serious" || violation.impact === "critical",
  );
  expect(serious, JSON.stringify(serious.map((v) => v.id))).toEqual([]);
});
