import { createAppVitestConfig } from "@lbc/config/vitest-app-config";

export default createAppVitestConfig({
  appUrl: import.meta.url,
  coverageInclude: [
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
  coverageExclude: [
    "src/**/*.test.{ts,tsx}",
    "src/features/**/login-screen.tsx",
    "src/features/**/auth-screen.tsx",
    "src/**/*-test-fakes.ts",
  ],
});
