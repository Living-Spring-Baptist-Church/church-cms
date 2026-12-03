import "@testing-library/jest-dom/vitest";
import { installDialogPolyfill } from "@lbc/ui/testing/dialog-polyfill";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

installDialogPolyfill();

afterEach(() => {
  cleanup();
});
