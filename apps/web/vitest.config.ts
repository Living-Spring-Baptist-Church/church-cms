import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

const COVERAGE_THRESHOLD_PERCENT = 80;

function sourcePath(folder: string) {
  return fileURLToPath(new URL(`./src/${folder}`, import.meta.url));
}

export default defineConfig({
  resolve: {
    alias: { "@core": sourcePath("core"), "@config": sourcePath("config") },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/config/**/*.ts", "src/core/services/**/*.ts"],
      exclude: ["src/**/*.test.ts"],
      reporter: ["text"],
      thresholds: { lines: COVERAGE_THRESHOLD_PERCENT, branches: COVERAGE_THRESHOLD_PERCENT },
    },
  },
});
