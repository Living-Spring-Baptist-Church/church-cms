import { createAppVitestConfig } from "@lbc/config/vitest-app-config";

export default createAppVitestConfig({
  appUrl: import.meta.url,
  coverageInclude: [
    "src/config/**/*.ts",
    "src/core/services/**/*.ts",
    "src/features/**/*.tsx",
    "src/helpers/**/*.ts",
  ],
  coverageExclude: ["src/**/*.test.{ts,tsx}", "src/test/**"],
});
