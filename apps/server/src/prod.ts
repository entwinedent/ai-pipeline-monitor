// Production entry: sets safe production defaults, then boots the same server
// as `npm run dev -w @apm/server`. Run after `npm run build -w @apm/web`.
process.env.NODE_ENV = process.env.NODE_ENV ?? "production";
process.env.SERVE_STATIC = process.env.SERVE_STATIC ?? "true";
// Smaller in-memory store to fit free-tier RAM; override via env if needed.
process.env.STORE_CAPACITY = process.env.STORE_CAPACITY ?? "10000";

export {};

await import("./index.js");
