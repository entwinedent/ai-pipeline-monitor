import { expect, test } from "@playwright/test";

test("quality page shows KPIs, reason breakdown, and reacts to quality-drop", async ({
  page,
  request,
}) => {
  // Other specs may leave scenarios running; an active outage suppresses the
  // guardrail stage, so stop everything before measuring flag rates.
  for (const name of ["latency-spike", "cost-drift", "quality-drop", "outage"]) {
    await request.post(`/api/scenarios/${name}/stop`);
  }

  // Per-bucket flag rate is the clean signal: the 5-minute window aggregate is
  // diluted by pre-scenario traffic and contaminated by earlier runs.
  const recentFlagRate = async () => {
    const res = await request.get("/api/metrics/quality?windowMinutes=5&bucketSeconds=15");
    const body = await res.json();
    const bucket = [...body.series].reverse().find((b: { traceCount: number }) => b.traceCount >= 10);
    return (bucket?.flagRate as number | undefined) ?? 0;
  };

  await page.goto("/quality");
  await expect(page.getByRole("heading", { name: "Quality" })).toBeVisible();
  await expect(
    page.getByText("Guardrail triggers", { exact: true }).first(),
  ).toBeVisible();
  await expect(page.getByText("Triggers by reason")).toBeVisible();
  await expect(page.getByText("By model")).toBeVisible();
  await expect(page.getByText("Latest flagged traces")).toBeVisible();

  // Window selector is URL-backed.
  await page.getByRole("button", { name: "15 min" }).click();
  await expect(page).toHaveURL(/window=15/);

  // quality-drop raises the guardrail flag rate; poll the API for the shift.
  await request.post("/api/scenarios/quality-drop/start", {
    data: { durationMs: 120_000 },
  });

  try {
    await expect
      .poll(async () => recentFlagRate(), { timeout: 110_000, intervals: [5_000] })
      .toBeGreaterThan(0.2);
  } finally {
    await request.post("/api/scenarios/quality-drop/stop");
  }

  await expect(
    page.getByRole("link", { name: /View all flagged/ }),
  ).toBeVisible();
});
