#!/usr/bin/env node
// Runtime baseline capture for the virtualization before/after comparison.
// Requires the dev servers: @apm/server on :8787 and @apm/web on :5173.
// Usage: node scripts/capture-runtime-baseline.mjs [--web=http://localhost:5173]

import { chromium } from "@playwright/test";

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, value = "true"] = arg.replace(/^--/, "").split("=");
    return [key, value];
  }),
);
const WEB = args.web ?? "http://localhost:5173";
const LIVE_WAIT_MS = Number(args["live-wait-ms"] ?? 300_000);

function log(...parts) {
  console.log(`[${new Date().toISOString().slice(11, 19)}]`, ...parts);
}

async function domStats(page) {
  return page.evaluate(() => ({
    domNodes: document.querySelectorAll("*").length,
    usedJSHeapSize: performance.memory?.usedJSHeapSize ?? null,
    rows: document.querySelectorAll("tbody tr").length,
  }));
}

async function installLongTaskObserver(page) {
  await page.evaluate(() => {
    window.__longTasks = [];
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          window.__longTasks.push({ start: entry.startTime, duration: entry.duration });
        }
      }).observe({ entryTypes: ["longtask"] });
    } catch {
      // longtask unsupported
    }
  });
}

async function longTaskStats(page) {
  return page.evaluate(() => {
    const tasks = window.__longTasks ?? [];
    return {
      count: tasks.length,
      totalMs: Math.round(tasks.reduce((s, t) => s + t.duration, 0)),
      maxMs: tasks.length ? Math.round(Math.max(...tasks.map((t) => t.duration))) : 0,
    };
  });
}

async function scrollFor(page, ms) {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(300);
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const baseline = {};

// --- Traces page: load everything, then measure -----------------------------
await page.goto(`${WEB}/traces`, { waitUntil: "networkidle" });
await page.waitForSelector("tbody tr", { timeout: 15_000 });

let clicks = 0;
for (;;) {
  const button = page.getByRole("button", { name: /load more/i });
  if ((await button.count()) === 0) break;
  const before = await page.locator("tbody tr").count();
  await button.click();
  clicks += 1;
  await page
    .waitForFunction(
      (prev) => document.querySelectorAll("tbody tr").length > prev,
      before,
      { timeout: 10_000 },
    )
    .catch(() => {});
  if (clicks > 80) break;
}
log(`traces: loaded all rows after ${clicks} "Load more" clicks`);

baseline.tracesLoaded = await domStats(page);
await installLongTaskObserver(page);
await scrollFor(page, 10_000);
baseline.tracesScroll = {
  ...(await longTaskStats(page)),
  ...(await domStats(page)),
};
log("traces baseline:", JSON.stringify(baseline.tracesLoaded), JSON.stringify(baseline.tracesScroll));

// --- Live feed: soak for traffic, then measure ------------------------------
await page.goto(`${WEB}/live`, { waitUntil: "networkidle" });
await page.waitForSelector(".live-status", { timeout: 15_000 });
await installLongTaskObserver(page);
log(`live feed soaking for ${LIVE_WAIT_MS / 1000}s...`);
await page.waitForTimeout(LIVE_WAIT_MS);
baseline.liveFeed = await domStats(page);
baseline.liveFeedLongTasks = await longTaskStats(page);
log("live baseline:", JSON.stringify(baseline.liveFeed), JSON.stringify(baseline.liveFeedLongTasks));

await browser.close();
console.log("\nBASELINE_JSON=" + JSON.stringify(baseline, null, 2));
