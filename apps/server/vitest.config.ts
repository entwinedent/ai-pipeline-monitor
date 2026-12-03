import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    coverage: {
      provider: "v8",
      include: ["src/**", "../../packages/shared/src/**"],
      exclude: ["**/*.test.ts", "**/*.test.tsx", "src/index.ts"],
      // Shared schemas are exercised through the server suite; 70% is the
      // regression floor agreed for server + shared logic.
      thresholds: {
        lines: 70,
        functions: 70,
        branches: 60,
        statements: 70,
      },
    },
  },
});
