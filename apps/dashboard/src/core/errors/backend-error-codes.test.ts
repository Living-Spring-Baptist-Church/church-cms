import { describe, expect, it } from "vitest";

import { classifyBackendCode, classifyHttpStatus } from "./backend-error-codes";

describe("classifyBackendCode", () => {
  it.each([
    ["AUTH_FORBIDDEN", "forbidden"],
    ["VALIDATION_FAILED", "validation"],
    ["NOT_FOUND", "not_found"],
    ["STAFF_LAST_SUPER_ADMIN", "staff_last_super_admin"],
    ["STAFF_INACTIVE", "staff_inactive"],
    ["STAFF_ROLE_ALREADY_GRANTED", "staff_role_already_granted"],
    ["STAFF_ALREADY_EXISTS", "staff_already_exists"],
    ["STAFF_INVITE_RATE_LIMITED", "staff_invite_rate_limited"],
    ["STAFF_INVITE_UNAVAILABLE", "staff_invite_unavailable"],
    ["MEMBER_NUMBER_TAKEN", "member_number_taken"],
    ["CONTENT_NOT_APPROVED", "content_not_approved"],
  ])("should map %s to %s", (backendCode, expected) => {
    expect(classifyBackendCode(backendCode)).toBe(expected);
  });

  it("should treat an uncatalogued rule code as a validation failure", () => {
    expect(classifyBackendCode("FINANCE_PERIOD_CLOSED")).toBe("validation");
    expect(classifyBackendCode("STAFF_SOMETHING_NEW")).toBe("validation");
  });

  it("should treat an unknown or empty code as a server fault", () => {
    expect(classifyBackendCode("INTERNAL_ERROR")).toBe("server");
    expect(classifyBackendCode("Failed to decode cursor")).toBe("server");
    expect(classifyBackendCode("")).toBe("server");
  });
});

describe("classifyHttpStatus", () => {
  it.each([
    [401, "unauthenticated"],
    [403, "forbidden"],
    [502, "network"],
    [undefined, "network"],
  ])("should classify HTTP %s as %s", (status, expected) => {
    expect(classifyHttpStatus(status)).toBe(expected);
  });
});
