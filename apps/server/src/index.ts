import { serve } from "@hono/node-server";
import { anomalyDetector } from "./anomalies";
import { app } from "./app";
import { env } from "./config/env";
import { traceStore } from "./store";
import { trafficEngine } from "./traffic";

const server = serve(
  {
    fetch: app.fetch,
    hostname: env.HOST,
    port: env.PORT,
  },
  () => {
    anomalyDetector.prime(traceStore.all());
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
