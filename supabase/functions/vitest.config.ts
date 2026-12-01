import { defineConfig } from "vitest/config";

const COVERAGE_THRESHOLD_PERCENT = 80;

export default defineConfig({
  test: {
    environment: "node",
    include: ["**/*.test.ts"],
    exclude: ["node_modules/**"],
    coverage: {
      provider: "v8",
      include: ["**/*.ts"],
      // index.ts only wires the Deno runtime to the tested handler.
      exclude: [
        "**/*.test.ts",
        "**/test/**",
        "**/index.ts",
        "**/*.d.ts",
        "**/*.types.ts",
        "vitest.config.ts",
      ],
      reporter: ["text"],
      thresholds: { lines: COVERAGE_THRESHOLD_PERCENT, branches: COVERAGE_THRESHOLD_PERCENT },
    },
  },
});
