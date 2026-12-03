import type { Context, MiddlewareHandler } from "hono";
import { env } from "../config/env";

const LOCALHOST_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

/**
 * Resolves the Access-Control-Allow-Origin value for a request.
 * - Public deployment (PUBLIC_ORIGIN set): only that exact origin is allowed.
 * - Local dev: localhost origins on any port.
 * - No Origin header (curl, server-to-server): "*" is fine — browsers are the
 *   only clients that enforce CORS.
 */
export function resolveAllowedOrigin(origin: string | undefined): string | null {
  if (!origin) {
    return "*";
  }
  if (env.PUBLIC_ORIGIN) {
    return origin === env.PUBLIC_ORIGIN ? origin : null;
  }
  return LOCALHOST_ORIGIN.test(origin) ? origin : null;
}

export const apiCors: MiddlewareHandler = async (c, next) => {
  const origin = c.req.header("origin");
  const allowed = resolveAllowedOrigin(origin);
  if (allowed) {
    c.header("Access-Control-Allow-Origin", allowed);
    if (origin) {
      c.header("Vary", "Origin");
    }
  }
  c.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  c.header("Access-Control-Allow-Headers", "Content-Type, X-Demo-Key, Last-Event-ID");
  if (c.req.method === "OPTIONS") {
    return c.body(null, 204);
  }
  await next();
};

export function clientIp(c: Context): string {
  const forwarded = c.req.header("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]!.trim();
  }
  return c.req.header("x-real-ip") ?? "local";
}
