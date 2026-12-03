import { createBaseConfig } from "@lbc/config/eslint/base";
import { defineConfig } from "eslint/config";

const LOGGER_FILES = ["_shared/logger.ts"];

export default defineConfig(
  createBaseConfig({ tsconfigRootDir: import.meta.dirname }),
  // The structured logger is the one place that writes to the console (backend.md section 12).
  { files: LOGGER_FILES, rules: { "no-console": "off" } },
);
