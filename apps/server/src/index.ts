import { serve } from "@hono/node-server";
import { anomalyDetector } from "./anomalies";
import { app } from "./app";
import { env } from "./config/env";
import { demoDirector } from "./demo/director";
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
    if (env.DEMO_DIRECTOR) {
      demoDirector.start();
    }
    console.log(`API listening on http://${env.HOST}:${env.PORT}`);
  },
);

function shutdown() {
  demoDirector.stop();
  trafficEngine.stop();
  server.close(() => {
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
