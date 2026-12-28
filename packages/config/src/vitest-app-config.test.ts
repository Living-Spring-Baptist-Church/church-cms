import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { createAppVitestConfig } from "./vitest-app-config";

describe("createAppVitestConfig", () => {
  it("should resolve standard app aliases and apply coverage thresholds", () => {
    const appUrl = import.meta.url;
    const config = createAppVitestConfig({
      appUrl,
      coverageInclude: ["src/helpers/**/*.ts"],
      coverageExclude: ["src/**/*.test.ts"],
    });

    expect(config.resolve?.alias).toEqual({
      "@core": fileURLToPath(new URL("./src/core", appUrl)),
      "@features": fileURLToPath(new URL("./src/features", appUrl)),
      "@config": fileURLToPath(new URL("./src/config", appUrl)),
      "@helpers": fileURLToPath(new URL("./src/helpers", appUrl)),
      "@test": fileURLToPath(new URL("./src/test", appUrl)),
    });
    expect(config.test?.environment).toBe("jsdom");
    expect(config.test?.coverage).toMatchObject({
      provider: "v8",
      include: ["src/helpers/**/*.ts"],
      exclude: ["src/**/*.test.ts"],
      thresholds: { lines: 80, branches: 80 },
    });
  });
});
