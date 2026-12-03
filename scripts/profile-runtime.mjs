// Runtime profiling: React commit durations (via window.__reactCommits, fed by
// <RenderProfiler>) + longtask counts, on /live under traffic and /traces while
// sorting. Usage: node scripts/profile-runtime.mjs [--web=http://localhost:4173] [--live-ms=45000]
import { chromium } from "@playwright/test";

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, value] = arg.replace(/^--/, "").split("=");
    return [key, value ?? "true"];
  }),
);
const WEB = args.web ?? "http://localhost:4173";
const LIVE_MS = Number(args["live-ms"] ?? 45_000);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

async function installObservers() {
  await page.evaluate(() => {
    window.__longTasks = [];
    window.__reactCommits = [];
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

async function collect(label) {
  const stats = await page.evaluate(() => {
    const commits = (window.__reactCommits ?? []).filter((c) => c.actualDuration > 0);
    const durations = commits.map((c) => c.actualDuration).sort((a, b) => a - b);
    const tasks = window.__longTasks ?? [];
    const pick = (arr, q) =>
      arr.length === 0 ? 0 : arr[Math.min(arr.length - 1, Math.floor(arr.length * q))];
    return {
      commits: commits.length,
      commitAvgMs: durations.length
        ? Number((durations.reduce((s, d) => s + d, 0) / durations.length).toFixed(2))
        : 0,
      commitP95Ms: Number(pick(durations, 0.95).toFixed(2)),
      commitMaxMs: durations.length ? Number(durations[durations.length - 1].toFixed(2)) : 0,
      longTasks: tasks.length,
      longTaskMaxMs: tasks.length
        ? Number(Math.max(...tasks.map((t) => t.duration)).toFixed(1))
        : 0,
    };
  });
  console.log(label, JSON.stringify(stats));
  return stats;
}

// --- Live feed under traffic -----------------------------------------------
await page.goto(`${WEB}/live`, { waitUntil: "networkidle" });
await page.waitForSelector('.vtable--live [role="row"][aria-rowindex]', { timeout: 20_000 });
await installObservers();
console.log(`live feed soaking for ${LIVE_MS / 1000}s under traffic...`);
await page.waitForTimeout(LIVE_MS);
const live = await collect("live:");

// --- Traces while sorting ---------------------------------------------------
await page.goto(`${WEB}/traces`, { waitUntil: "networkidle" });
await page.waitForSelector('.vtable--traces [role="row"][aria-rowindex]', { timeout: 20_000 });
await installObservers();
for (const column of ["Latency", "Cost", "Groundedness", "Time"]) {
  await page
    .getByRole("button", { name: new RegExp(column, "i") })
    .first()
    .click();
  await page.waitForTimeout(1_200);
}
await page.waitForTimeout(2_000);
const traces = await collect("traces-sort:");

console.log("PROFILE_JSON=" + JSON.stringify({ live, traces }));
await browser.close();
