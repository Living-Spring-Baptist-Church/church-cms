import { describe, expect, it } from "vitest";

import { normaliseGhanaPhone } from "./phone.utils";

describe("normaliseGhanaPhone", () => {
  it.each([
    ["0241234567", "+233241234567"],
    ["024 123 4567", "+233241234567"],
    ["(024) 123-4567", "+233241234567"],
    ["024.123.4567", "+233241234567"],
    ["233241234567", "+233241234567"],
    ["+233 24 123 4567", "+233241234567"],
    ["00233241234567", "+233241234567"],
    ["+2330241234567", "+233241234567"],
    ["+233241234567", "+233241234567"],
  ])("should store %s as %s", (typedPhone, storedPhone) => {
    expect(normaliseGhanaPhone(typedPhone)).toBe(storedPhone);
  });

  it.each([
    ["", "nothing typed"],
    ["024123456", "too short"],
    ["02412345678", "too long"],
    ["0041234567", "a national number starting with 0"],
    ["+44 20 7946 0958", "a number from another country"],
    ["024-ABC-4567", "letters"],
    ["024/123/4567", "slashes, which are not separators"],
  ])("should refuse %s (%s)", (typedPhone) => {
    expect(normaliseGhanaPhone(typedPhone)).toBeNull();
  });
});
