import {
  activeScenariosResponseSchema,
  apiErrorSchema,
  scenarioNameSchema,
  scenarioStateSchema,
} from "@apm/shared";
import { Hono, type Context } from "hono";
import { z } from "zod";
import { env } from "../config/env";
import { getScenarioDefinition, scenarioManager } from "../simulator/scenarios";
import { clientIp } from "../utils/cors";
import { apiError } from "../utils/errors";
import { validateResponse } from "../utils/validate";

const startBodySchema = z.object({
  durationMs: z.coerce.number().positive().optional(),
});

const RATE_WINDOW_MS = 60_000;
const ipHits = new Map<string, number[]>();
let lastManualStartAt = 0;

// Full protection (key + cooldown + rate limit) engages in public mode:
// PUBLIC_ORIGIN set (deployed origin known) or DEMO_KEY configured. Local dev,
// tests, and unauthenticated prod smoke runs stay open so the demo and e2e
// suite keep working.
const hardened = env.PUBLIC_ORIGIN !== undefined || env.DEMO_KEY !== undefined;

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const hits = (ipHits.get(ip) ?? []).filter((at) => now - at < RATE_WINDOW_MS);
  hits.push(now);
  ipHits.set(ip, hits);
  return hits.length > env.SCENARIO_RATE_LIMIT_PER_MIN;
}

function guardMutation(c: Context): Response | null {
  if (!hardened) {
    return null;
  }
  if (env.DEMO_KEY && c.req.header("x-demo-key") !== env.DEMO_KEY) {
    return c.json(
      validateResponse(apiErrorSchema, apiError("unauthorized", "Invalid or missing X-Demo-Key")),
      401,
    );
  }
  const ip = clientIp(c);
  if (rateLimited(ip)) {
    c.header("Retry-After", "60");
    return c.json(
      validateResponse(apiErrorSchema, apiError("rate_limited", "Too many scenario requests")),
      429,
    );
  }
  return null;
}

export const scenarioRoutes = new Hono();

const MAX_BODY_BYTES = 8 * 1024;

async function readDurationMs(c: Context): Promise<number | undefined | null> {
  const text = await c.req.text();
  if (text.length > MAX_BODY_BYTES) {
    return null;
  }
  let body: unknown = {};
  if (text.trim()) {
    try {
      body = JSON.parse(text);
    } catch {
      return null;
    }
  }
  const parsed = startBodySchema.safeParse(body);
  if (!parsed.success) {
    return null;
  }
  return parsed.data.durationMs;
}

scenarioRoutes.post("/:name/start", async (c) => {
  const denied = guardMutation(c);
  if (denied) {
    return denied;
  }
  if (hardened) {
    const now = Date.now();
    if (now - lastManualStartAt < env.SCENARIO_COOLDOWN_MS) {
      c.header(
        "Retry-After",
        String(Math.ceil((env.SCENARIO_COOLDOWN_MS - (now - lastManualStartAt)) / 1000)),
      );
      return c.json(
        validateResponse(apiErrorSchema, apiError("rate_limited", "Scenario cooldown active")),
        429,
      );
    }
  }

  const nameParsed = scenarioNameSchema.safeParse(c.req.param("name"));
  if (!nameParsed.success) {
    return c.json(
      validateResponse(apiErrorSchema, apiError("invalid_scenario", "Unknown scenario")),
      400,
    );
  }

  const durationMs = await readDurationMs(c);
  if (durationMs === null) {
    return c.json(
      validateResponse(apiErrorSchema, apiError("invalid_body", "Invalid request body")),
      400,
    );
  }
  if (durationMs !== undefined && durationMs > env.SCENARIO_MAX_DURATION_MS) {
    return c.json(
      validateResponse(
        apiErrorSchema,
        apiError("invalid_body", `durationMs exceeds maximum of ${env.SCENARIO_MAX_DURATION_MS}ms`),
      ),
      400,
    );
  }

  const name = nameParsed.data;
  lastManualStartAt = Date.now();
  scenarioManager.start(name, durationMs ?? getScenarioDefinition(name).defaultDurationMs);
  return c.json(
    validateResponse(scenarioStateSchema, {
      name,
      state: "started",
      at: new Date().toISOString(),
    }),
  );
});

scenarioRoutes.post("/:name/stop", (c) => {
  const denied = guardMutation(c);
  if (denied) {
    return denied;
  }

  const nameParsed = scenarioNameSchema.safeParse(c.req.param("name"));
  if (!nameParsed.success) {
    return c.json(
      validateResponse(apiErrorSchema, apiError("invalid_scenario", "Unknown scenario")),
      400,
    );
  }

  const name = nameParsed.data;
  scenarioManager.stop(name);
  return c.json(
    validateResponse(scenarioStateSchema, {
      name,
      state: "stopped",
      at: new Date().toISOString(),
    }),
  );
});

scenarioRoutes.get("/active", (c) => {
  return c.json(
    validateResponse(activeScenariosResponseSchema, {
      scenarios: scenarioManager.active(),
    }),
  );
});
