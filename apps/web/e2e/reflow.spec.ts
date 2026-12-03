import { expect, test } from "@playwright/test";

// 400% zoom on a 1280px viewport ≈ 320 CSS px — content must reflow, not scroll
// horizontally at the page level (inner table regions may scroll themselves).
const NARROW = { width: 320, height: 568 };

test("pages reflow at 320 CSS px without horizontal page scroll", async ({ page }) => {
  await page.setViewportSize(NARROW);
  for (const route of ["/", "/traces", "/quality"]) {
    await page.goto(route);
    await page.waitForLoadState("networkidle");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `${route} overflows horizontally by ${overflow}px`).toBeLessThanOrEqual(1);
  }
});

test("forced-colors mode keeps badges and controls visible", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/traces");
  await expect(page.locator('.vtable--traces [role="row"][aria-rowindex]').first()).toBeVisible({
    timeout: 15_000,
  });
  // Badges must still render (they get a CanvasText border in forced-colors).
  await expect(page.locator(".badge").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Toggle color theme/ })).toBeVisible();
});

test("prefers-reduced-motion disables animations", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/live");
  await expect(page.locator(".live-status")).toContainText("Live", {
    timeout: 15_000,
  });
  // New-row flash animation must be neutralized.
  const flash = await page.evaluate(() => {
    const cell = document.querySelector(".vtable__row.live-row--new .vtable__cell");
    if (!cell) return null;
    return getComputedStyle(cell).animationName;
  });
  expect(flash === null || flash === "none" || flash === "").toBeTruthy();
});
