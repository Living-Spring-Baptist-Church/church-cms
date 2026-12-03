import { describe, expect, it } from "vitest";

import { firstNameOf, initialsOf } from "./name.utils";

describe("firstNameOf", () => {
  it("should return the first word of a full name", () => {
    expect(firstNameOf("Demo Department Head")).toBe("Demo");
  });

  it("should ignore extra spaces around and between the words", () => {
    expect(firstNameOf("  Ama   Mensah ")).toBe("Ama");
  });

  it("should return an empty string for a blank name", () => {
    expect(firstNameOf("   ")).toBe("");
  });
});

describe("initialsOf", () => {
  it("should use the first and last words of a long name", () => {
    expect(initialsOf("Demo Department Head")).toBe("DH");
  });

  it("should use one capital initial for a single word name", () => {
    expect(initialsOf("pastor")).toBe("P");
  });

  it("should return an empty string for a blank name", () => {
    expect(initialsOf("")).toBe("");
  });
});
