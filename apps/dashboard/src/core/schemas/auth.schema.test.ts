import { describe, expect, it } from "vitest";

import { FAKE_NEW_PASSWORD, FAKE_OTHER_PASSWORD } from "@test/fake-passwords";

import {
  acceptInviteSchema,
  enrolmentCodeSchema,
  loginSchema,
  totpCodeSchema,
} from "./auth.schema";

describe("loginSchema", () => {
  it("should accept an email and a password and trim the email", () => {
    const parsed = loginSchema.parse({ email: "  staff@example.org ", password: "secret" });

    expect(parsed).toEqual({ email: "staff@example.org", password: "secret" });
  });

  it.each(["", "not-an-email", "a@", "a".repeat(300) + "@example.org"])(
    "should reject the email %s",
    (email) => {
      expect(loginSchema.safeParse({ email, password: "secret" }).success).toBe(false);
    },
  );

  it("should reject an empty or oversized password", () => {
    expect(loginSchema.safeParse({ email: "a@example.org", password: "" }).success).toBe(false);
    expect(
      loginSchema.safeParse({ email: "a@example.org", password: "p".repeat(100) }).success,
    ).toBe(false);
  });

  it("should not enforce a password strength rule at sign in", () => {
    expect(loginSchema.safeParse({ email: "a@example.org", password: "x" }).success).toBe(true);
  });
});

describe("totpCodeSchema", () => {
  it("should accept six digits and remove spaces", () => {
    expect(totpCodeSchema.parse({ code: "123 456" })).toEqual({ code: "123456" });
    expect(totpCodeSchema.parse({ code: "000000" })).toEqual({ code: "000000" });
  });

  it.each(["", "12345", "1234567", "12a456", "１２３４５６"])("should reject %s", (code) => {
    expect(totpCodeSchema.safeParse({ code }).success).toBe(false);
  });
});

describe("enrolmentCodeSchema", () => {
  it("should need a factor id and a valid code", () => {
    expect(enrolmentCodeSchema.safeParse({ factorId: "f", code: "123456" }).success).toBe(true);
    expect(enrolmentCodeSchema.safeParse({ factorId: "", code: "123456" }).success).toBe(false);
    expect(enrolmentCodeSchema.safeParse({ factorId: "f", code: "1" }).success).toBe(false);
  });
});

describe("acceptInviteSchema", () => {
  const valid = {
    tokenHash: "hash-1",
    password: FAKE_NEW_PASSWORD,
    confirmPassword: FAKE_NEW_PASSWORD,
  };

  function firstMessage(input: Record<string, string>) {
    return acceptInviteSchema.safeParse({ ...valid, ...input }).error?.issues[0]?.message;
  }

  it("should accept a password that meets the policy and matches", () => {
    expect(acceptInviteSchema.parse(valid)).toEqual(valid);
  });

  it.each([
    ["Short-Pw1", "Use at least 12 characters."],
    [`Aa1${"x".repeat(70)}`, "Use at most 72 characters."],
    ["NO-LOWER-CASE-1", "Add a lower case letter."],
    ["no-upper-case-1", "Add an upper case letter."],
    ["No-Digits-Here", "Add a number."],
  ])("should refuse %s with a plain message", (password, message) => {
    expect(firstMessage({ password, confirmPassword: password })).toBe(message);
  });

  it("should refuse passwords that do not match, on the confirm field", () => {
    const result = acceptInviteSchema.safeParse({ ...valid, confirmPassword: FAKE_OTHER_PASSWORD });

    expect(result.error?.issues[0]?.message).toBe("The passwords do not match.");
    expect(result.error?.issues[0]?.path).toEqual(["confirmPassword"]);
  });

  it("should refuse an empty token hash", () => {
    expect(acceptInviteSchema.safeParse({ ...valid, tokenHash: " " }).success).toBe(false);
  });
});
