#!/usr/bin/env node
// Live scenario verification: boots the mock server, runs each scenario for a
// fixed window, waits for every anomaly to resolve plus a cool-down, then
// scores the run against expected metrics. Exits nonzero on a missing expected
// anomaly, an unexpected anomaly metric, or anomalies that never settle.
// Usage:
//   node scripts/verify-scenarios.mjs [--scenario=outage] [--duration-ms=120000]
//     [--settle-ms=120000] [--cooldown-ms=10000] [--api=http://localhost:8787]
//     [--no-server] [--out=path.json]

import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, value = "true"] = arg.replace(/^--/, "").split("=");
    return [key, value];
  }),
);

const API = args.api ?? "http://localhost:8787";
const DURATION_MS = Number(args["duration-ms"] ?? 120_000);
const SETTLE_MS = Number(args["settle-ms"] ?? 120_000);
const COOLDOWN_MS = Number(args["cooldown-ms"] ?? 10_000);
const POLL_MS = 2_000;
const SCENARIOS = ["latency-spike", "quality-drop", "outage", "cost-drift"];
const only = args.scenario ? [args.scenario] : SCENARIOS;

// Expected primary metrics per scenario, plus secondary effects that are
// legitimate but not required (e.g. an outage can also move latency).
const EXPECTED = {
  "latency-spike": { expected: ["latency"], allowed: ["errorRate"] },
  "quality-drop": { expected: ["quality"], allowed: ["guardrailRate"] },
  outage: { expected: ["errorRate"], allowed: ["latency", "quality"] },
  "cost-drift": { expected: ["cost"], allowed: [] },
};

function log(...parts) {
  console.log(`[${new Date().toISOString().slice(11, 19)}]`, ...parts);
}

async function api(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers ?? {}) },
    ...options,
  });
  if (!response.ok) {
    throw new Error(`${options.method ?? "GET"} ${path} -> ${response.status}`);
  }
  return response.json();
}

async function waitForHealth(timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const health = await api("/api/health");
      if (health.status === "ok") return;
    } catch {
      // server not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("server did not become healthy in time");
}

function startServer() {
  const child = spawn("npm run dev -w @apm/server", {
    shell: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (chunk) => process.stdout.write(chunk));
  child.stderr.on("data", (chunk) => process.stderr.write(chunk));
  return child;
}

function stopServer(child) {
  if (!child || child.killed) return;
  if (process.platform === "win32") {
    spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    child.kill("SIGTERM");
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function pollAnomalies(seen) {
  const { anomalies } = await api("/api/anomalies");
  for (const anomaly of anomalies) {
    seen.set(anomaly.id, anomaly);
  }
  return anomalies;
}

function collectWindow(windowAnomalies, anomalies, startedAt, now) {
  for (const anomaly of anomalies) {
    const openedMs = Date.parse(anomaly.openedAt);
    if (openedMs >= startedAt - 1_000 && openedMs <= now) {
      const key = anomaly.id;
      const existing = windowAnomalies.get(key) ?? { anomaly, openedAt: openedMs };
      existing.latest = anomaly;
      windowAnomalies.set(key, existing);
    }
  }
}

async function runScenario(name, seen) {
  const startedAt = Date.now();
  const scenarioEnd = startedAt + DURATION_MS;
  const settleDeadline = scenarioEnd + SETTLE_MS;
  const windowAnomalies = new Map();
  const expectation = EXPECTED[name] ?? { expected: [], allowed: [] };

  await api(`/api/scenarios/${name}/start`, {
    method: "POST",
    body: JSON.stringify({ durationMs: DURATION_MS }),
  });
  log(`started ${name} for ${DURATION_MS / 1000}s`);

  let settled = false;
  let lastStatusLog = 0;
  while (Date.now() < settleDeadline) {
    const anomalies = await pollAnomalies(seen);
    const now = Date.now();
    collectWindow(windowAnomalies, anomalies, startedAt, now);

    if (now - lastStatusLog > 15_000) {
      const open = anomalies.filter((a) => a.status === "open");
      log(
        `${name}: ${Math.round((now - startedAt) / 1000)}s elapsed, ` +
          `${open.length} open anomaly(ies)`,
      );
      lastStatusLog = now;
    }

    if (now >= scenarioEnd) {
      const openCount = anomalies.filter((a) => a.status === "open").length;
      if (openCount === 0) {
        settled = true;
        log(
          `${name}: all anomalies resolved ${Math.round((now - scenarioEnd) / 1000)}s after scenario end`,
        );
        break;
      }
    }
    await sleep(POLL_MS);
  }

  if (!settled) {
    log(`${name}: WARNING anomalies still open after ${SETTLE_MS / 1000}s settle window`);
  }

  await api(`/api/scenarios/${name}/stop`, { method: "POST" }).catch(() => {});

  // Cool-down so a straggler alert is still attributed to this scenario and the
  // next scenario starts from a clean detector state.
  await sleep(COOLDOWN_MS);
  collectWindow(windowAnomalies, await pollAnomalies(seen), startedAt, Date.now());

  const rows = [...windowAnomalies.values()].map(({ anomaly, openedAt, latest }) => {
    const resolved = latest?.status === "resolved";
    const resolvedAt = latest?.resolvedAt ? Date.parse(latest.resolvedAt) : null;
    return {
      metric: anomaly.metric,
      severity: anomaly.severity,
      openDelaySec: Math.round((openedAt - startedAt) / 1000),
      resolved,
      resolveDelaySec: resolvedAt ? Math.round((resolvedAt - openedAt) / 1000) : null,
      resolvedAfterScenarioEnd: resolvedAt !== null ? resolvedAt > scenarioEnd : null,
      baseline: anomaly.baseline,
      observed: latest?.observed ?? anomaly.observed,
      message: anomaly.message,
    };
  });

  rows.sort((a, b) => a.openDelaySec - b.openDelaySec);

  const observedMetrics = new Set(rows.map((row) => row.metric));
  const allowed = new Set([...expectation.expected, ...expectation.allowed]);
  const missing = expectation.expected.filter((metric) => !observedMetrics.has(metric));
  const unexpected = [...observedMetrics].filter((metric) => !allowed.has(metric));
  const pass = settled && missing.length === 0 && unexpected.length === 0;

  return {
    scenario: name,
    pass,
    settled,
    expected: expectation.expected,
    allowedSecondary: expectation.allowed,
    missing,
    unexpected,
    anomalies: rows,
  };
}

function printTable(results) {
  console.log(
    "\n| Scenario | Anomaly | Severity | Open delay | Resolved | Resolve delay | After end? |",
  );
  console.log("|---|---|---|---|---|---|---|");
  for (const result of results) {
    if (result.anomalies.length === 0) {
      console.log(`| ${result.scenario} | none | - | - | - | - | - |`);
      continue;
    }
    for (const anomaly of result.anomalies) {
      console.log(
        `| ${result.scenario} | ${anomaly.metric} | ${anomaly.severity} | ` +
          `${anomaly.openDelaySec}s | ${anomaly.resolved ? "yes" : "no"} | ` +
          `${anomaly.resolveDelaySec === null ? "-" : `${anomaly.resolveDelaySec}s`} | ` +
          `${anomaly.resolvedAfterScenarioEnd === null ? "-" : anomaly.resolvedAfterScenarioEnd ? "yes" : "no"} |`,
      );
    }
  }

  console.log("\n## Verdicts");
  for (const result of results) {
    const problems = [];
    if (!result.settled) problems.push("anomalies did not settle");
    if (result.missing.length > 0) problems.push(`missing expected: ${result.missing.join(", ")}`);
    if (result.unexpected.length > 0) problems.push(`unexpected: ${result.unexpected.join(", ")}`);
    const detail = problems.length > 0 ? problems.join("; ") : "ok";
    console.log(`${result.pass ? "PASS" : "FAIL"} ${result.scenario} — ${detail}`);
  }
}

const server = args["no-server"] ? null : startServer();
try {
  await waitForHealth();
  log(`server healthy at ${API}`);

  const seen = new Map();
  // Prime the seen-map with anything already recorded so only fresh alerts count.
  const { anomalies: initial } = await api("/api/anomalies");
  for (const anomaly of initial) {
    seen.set(anomaly.id, anomaly);
  }

  const results = [];
  for (const name of only) {
    results.push(await runScenario(name, seen));
  }

  printTable(results);
  const failed = results.filter((result) => !result.pass);
  const out = {
    api: API,
    durationMs: DURATION_MS,
    settleMs: SETTLE_MS,
    cooldownMs: COOLDOWN_MS,
    passed: failed.length === 0,
    results,
  };
  console.log(`\n${JSON.stringify(out, null, 2)}`);
  if (args.out) {
    writeFileSync(args.out, `${JSON.stringify(out, null, 2)}\n`);
    log(`wrote results to ${args.out}`);
  }
  if (failed.length > 0) {
    process.exitCode = 1;
  }
} finally {
  if (server) stopServer(server);
}
