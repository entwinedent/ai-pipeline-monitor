import {
  activeScenariosResponseSchema,
  apiErrorSchema,
  scenarioNameSchema,
  scenarioStateSchema,
} from "@apm/shared";
import { Hono, type Context } from "hono";
import { z } from "zod";
import { scenarioManager } from "../simulator/scenarios";
import { apiError } from "../utils/errors";
import { validateResponse } from "../utils/validate";

const startBodySchema = z.object({
  durationMs: z.coerce.number().positive().optional(),
});

export const scenarioRoutes = new Hono();

async function readDurationMs(c: Context): Promise<number | undefined | null> {
  const text = await c.req.text();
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

  const name = nameParsed.data;
  scenarioManager.start(name, durationMs);
  return c.json(
    validateResponse(scenarioStateSchema, {
      name,
      state: "started",
      at: new Date().toISOString(),
    }),
  );
});

scenarioRoutes.post("/:name/stop", (c) => {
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
