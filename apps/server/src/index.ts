import { serve } from "@hono/node-server";
import { app } from "./app";
import { env } from "./config/env";

serve(
  {
    fetch: app.fetch,
    hostname: env.HOST,
    port: env.PORT,
  },
  () => {
    console.log(`API listening on http://${env.HOST}:${env.PORT}`);
  },
);
