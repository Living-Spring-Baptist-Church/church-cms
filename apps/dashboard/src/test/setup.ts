import "@testing-library/jest-dom/vitest";
import { installDialogPolyfill } from "@lbc/ui/testing/dialog-polyfill";
import { installRadixPolyfill } from "@lbc/ui/testing/radix-polyfill";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

installDialogPolyfill();
installRadixPolyfill();

afterEach(() => {
  cleanup();
});
