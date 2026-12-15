import { afterEach, describe, expect, it } from "vitest";

import { readRootLengthInPixels } from "./css.utils";

const PROPERTY_NAME = "--test-clearance";

afterEach(() => {
  document.documentElement.style.removeProperty(PROPERTY_NAME);
});

describe("readRootLengthInPixels", () => {
  it("should read a pixel length set on the root element", () => {
    document.documentElement.style.setProperty(PROPERTY_NAME, "64px");

    expect(readRootLengthInPixels(PROPERTY_NAME)).toBe(64);
  });

  it("should give 0 when the property is not set", () => {
    expect(readRootLengthInPixels(PROPERTY_NAME)).toBe(0);
  });

  it("should give 0 when the property is not a length", () => {
    document.documentElement.style.setProperty(PROPERTY_NAME, "auto");

    expect(readRootLengthInPixels(PROPERTY_NAME)).toBe(0);
  });
});
