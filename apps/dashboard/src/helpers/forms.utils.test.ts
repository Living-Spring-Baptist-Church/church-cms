import { describe, expect, it } from "vitest";

import { toSelectValue } from "./forms.utils";

describe("toSelectValue", () => {
  it("should pass a chosen value through", () => {
    expect(toSelectValue("pastor")).toBe("pastor");
  });

  it("should keep an empty choice empty", () => {
    expect(toSelectValue("")).toBe("");
  });

  it("should show the placeholder for a field that has no value yet", () => {
    expect(toSelectValue(undefined)).toBe("");
    expect(toSelectValue(null)).toBe("");
  });
});
