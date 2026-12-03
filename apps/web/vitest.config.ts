import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/test/setup.ts",
    exclude: ["**/e2e/**", "**/node_modules/**"],
    coverage: {
      provider: "v8",
      include: ["src/**"],
      exclude: [
        "**/*.test.ts",
        "**/*.test.tsx",
        "src/test/**",
        "src/vite-env.d.ts",
        "src/app/router/routeChunks.ts",
      ],
      // UI-heavy code is covered by Playwright e2e + axe instead; this floor
      // sits just under measured coverage (45/33/38/46) as a regression guard.
      thresholds: {
        lines: 45,
        functions: 38,
        branches: 32,
        statements: 45,
      },
    },
  },
});
