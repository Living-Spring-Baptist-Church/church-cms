import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

const COVERAGE_THRESHOLD_PERCENT = 80;

function sourcePath(folder: string) {
  return fileURLToPath(new URL(`./src/${folder}`, import.meta.url));
}

export default defineConfig({
  resolve: {
    alias: {
      "@core": sourcePath("core"),
      "@features": sourcePath("features"),
      "@config": sourcePath("config"),
      "@helpers": sourcePath("helpers"),
      "@test": sourcePath("test"),
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      include: [
        "src/config/**/*.ts",
        "src/core/auth/**/*.ts",
        "src/core/errors/**/*.ts",
        "src/core/schemas/**/*.ts",
        "src/core/services/**/*.ts",
        "src/features/**/*.tsx",
        "src/helpers/**/*.ts",
        "src/proxy.ts",
      ],
      // login-screen and auth-screen need the Next.js runtime to render, so the end to end run covers them.
      exclude: [
        "src/**/*.test.{ts,tsx}",
        "src/features/**/login-screen.tsx",
        "src/features/**/auth-screen.tsx",
        "src/**/*-test-fakes.ts",
      ],
      reporter: ["text"],
      thresholds: { lines: COVERAGE_THRESHOLD_PERCENT, branches: COVERAGE_THRESHOLD_PERCENT },
    },
  },
});
