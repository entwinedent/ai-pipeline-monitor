import type { MiddlewareHandler } from "hono";

export const requestLog: MiddlewareHandler = async (c, next) => {
  const start = performance.now();
  await next();
  const durationMs = Math.round(performance.now() - start);
  console.log(`${c.req.method} ${c.req.path} ${c.res.status} ${durationMs}ms`);
};
