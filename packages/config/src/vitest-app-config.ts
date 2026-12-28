import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

const COVERAGE_THRESHOLD_PERCENT = 80;
const APP_SOURCE_ALIASES = ["@core", "@features", "@config", "@helpers", "@test"] as const;

type AppVitestConfigOptions = {
  appUrl: string;
  coverageInclude: string[];
  coverageExclude: string[];
};

function buildAliases(appUrl: string): Record<string, string> {
  return Object.fromEntries(
    APP_SOURCE_ALIASES.map((alias) => [
      alias,
      fileURLToPath(new URL(`./src/${alias.slice(1)}`, appUrl)),
    ]),
  );
}

/** Shared Vitest config for Next.js apps using the standard `@core`/`@features`/`@config`/`@helpers`/`@test` aliases. */
export function createAppVitestConfig({
  appUrl,
  coverageInclude,
  coverageExclude,
}: AppVitestConfigOptions) {
  return defineConfig({
    resolve: {
      alias: buildAliases(appUrl),
    },
    test: {
      environment: "jsdom",
      setupFiles: ["./src/test/setup.ts"],
      include: ["src/**/*.test.{ts,tsx}"],
      coverage: {
        provider: "v8",
        include: coverageInclude,
        exclude: coverageExclude,
        reporter: ["text"],
        thresholds: { lines: COVERAGE_THRESHOLD_PERCENT, branches: COVERAGE_THRESHOLD_PERCENT },
      },
    },
  });
}
