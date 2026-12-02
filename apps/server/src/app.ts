import { Hono } from "hono";
import { requestLog } from "./middleware/request-log";
import { healthRoutes } from "./routes/health";

export const app = new Hono();

app.use(requestLog);
app.route("/", healthRoutes);
app.route("/api", healthRoutes);

app.notFound((c) => c.json({ error: "Not found" }, 404));

app.onError((err, c) => {
  console.error(err);
  return c.json({ error: "Internal server error" }, 500);
});
