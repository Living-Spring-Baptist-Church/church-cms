import { describe, expect, it } from "vitest";

import { deactivateStaffSchema, inviteStaffSchema, staffRoleChangeSchema } from "./staff.schema";

const STAFF_ID = "7f1c2a4e-1b2c-4d3e-8f90-1234567890ab";
const DEPARTMENT_ID = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

function firstIssue(result: { success: boolean; error?: { issues: { message: string }[] } }) {
  return result.error?.issues[0]?.message;
}

describe("inviteStaffSchema", () => {
  const validInvite = {
    email: "new@demo.church",
    fullName: "New Person",
    roles: ["secretary"],
    departmentId: "",
  };

  it("should accept an invite and trim the email and name", () => {
    const result = inviteStaffSchema.parse({
      ...validInvite,
      email: "  new@demo.church ",
      fullName: " New Person ",
    });

    expect(result).toEqual({
      email: "new@demo.church",
      fullName: "New Person",
      roles: ["secretary"],
      departmentId: null,
    });
  });

  it("should require a department when department head is chosen", () => {
    const result = inviteStaffSchema.safeParse({ ...validInvite, roles: ["department_head"] });

    expect(result.success).toBe(false);
    expect(firstIssue(result)).toBe("Choose the department they lead.");
    expect(result.error?.issues[0]?.path).toEqual(["departmentId"]);
  });

  it("should keep the department for a department head", () => {
    const result = inviteStaffSchema.parse({
      ...validInvite,
      roles: ["usher", "department_head"],
      departmentId: DEPARTMENT_ID,
    });

    expect(result.departmentId).toBe(DEPARTMENT_ID);
  });

  it("should drop a department left over when department head is not chosen", () => {
    const result = inviteStaffSchema.parse({ ...validInvite, departmentId: DEPARTMENT_ID });

    expect(result.departmentId).toBeNull();
  });

  it.each([
    [{ email: "not-an-email" }, "Enter a valid email address."],
    [{ fullName: "   " }, "Enter their full name."],
    [{ fullName: "a".repeat(201) }, "The name is too long."],
    [{ roles: [] }, "Choose at least one role."],
  ])("should refuse %o with a plain message", (override, message) => {
    expect(firstIssue(inviteStaffSchema.safeParse({ ...validInvite, ...override }))).toBe(message);
  });

  it("should refuse a role the app does not know", () => {
    expect(inviteStaffSchema.safeParse({ ...validInvite, roles: ["wizard"] }).success).toBe(false);
  });
});

describe("staffRoleChangeSchema", () => {
  it("should accept a role without a department and turn the empty choice into null", () => {
    expect(
      staffRoleChangeSchema.parse({ staffId: STAFF_ID, role: "usher", departmentId: "" }),
    ).toEqual({ staffId: STAFF_ID, role: "usher", departmentId: null });
  });

  it("should require a department for department head", () => {
    const result = staffRoleChangeSchema.safeParse({
      staffId: STAFF_ID,
      role: "department_head",
      departmentId: "",
    });

    expect(firstIssue(result)).toBe("Choose the department they lead.");
  });

  it("should ask for a role when none is chosen", () => {
    const result = staffRoleChangeSchema.safeParse({
      staffId: STAFF_ID,
      role: "",
      departmentId: "",
    });

    expect(firstIssue(result)).toBe("Choose a role.");
  });
});

describe("deactivateStaffSchema", () => {
  it("should accept a staff id and refuse anything else", () => {
    expect(deactivateStaffSchema.safeParse({ staffId: STAFF_ID }).success).toBe(true);
    expect(deactivateStaffSchema.safeParse({ staffId: "1" }).success).toBe(false);
  });
});
