import { serve } from "@hono/node-server";
import { app } from "./app";
import { env } from "./config/env";
import { trafficEngine } from "./traffic";

const server = serve(
  {
    fetch: app.fetch,
    hostname: env.HOST,
    port: env.PORT,
  },
  () => {
    trafficEngine.start();
    console.log(`API listening on http://${env.HOST}:${env.PORT}`);
  },
);

function shutdown() {
  trafficEngine.stop();
  server.close(() => {
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
