export interface HealthResponse {
  status: "ok" | "degraded";
  uptimeMs: number;
  timestamp: string;
}
