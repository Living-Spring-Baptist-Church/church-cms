import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createAppError } from "@core/errors/app-error";
import type { InviteStaffInput, StaffRoleChangeInput } from "@core/schemas/staff.schema";

import {
  deactivateStaffAction,
  grantRoleAction,
  inviteStaffAction,
  revokeRoleAction,
} from "./staff.actions";

const mocks = vi.hoisted(() => ({
  requireStaff: vi.fn(),
  revalidatePath: vi.fn(),
  warn: vi.fn(),
  grantStaffRole: vi.fn(),
  revokeStaffRole: vi.fn(),
  deactivateStaffMember: vi.fn(),
  inviteStaffMember: vi.fn(),
}));

vi.mock("@core/auth/session", () => ({ requireStaff: mocks.requireStaff }));
vi.mock("@core/auth/request-context", () => ({
  readRequestId: () => Promise.resolve("request-1"),
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@config/logger", () => ({ logger: { warn: mocks.warn } }));
vi.mock("@core/services/staff/staff-management.service", () => ({
  grantStaffRole: mocks.grantStaffRole,
  revokeStaffRole: mocks.revokeStaffRole,
  deactivateStaffMember: mocks.deactivateStaffMember,
  inviteStaffMember: mocks.inviteStaffMember,
}));

const STAFF_ID = "7f1c2a4e-1b2c-4d3e-8f90-1234567890ab";
const DEPARTMENT_ID = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const CLIENT = { name: "client" };
const EDGE_FUNCTIONS = { name: "edge" };
const OK = { ok: true, data: undefined };
const LAST_SUPER_ADMIN_MESSAGE =
  "You cannot remove or deactivate the last super admin. Make someone else a super admin first.";

function signInAs(roles: readonly string[]) {
  mocks.requireStaff.mockResolvedValue({
    profile: { roles },
    client: CLIENT,
    edgeFunctions: EDGE_FUNCTIONS,
  });
}

beforeEach(() => {
  signInAs(["super_admin"]);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("inviteStaffAction", () => {
  const invite: InviteStaffInput = {
    email: " new@demo.church ",
    fullName: "New Person",
    roles: ["usher"],
    departmentId: DEPARTMENT_ID,
  };

  it("should invite through the edge function with cleaned values and refresh the page", async () => {
    mocks.inviteStaffMember.mockResolvedValue({ ok: true, data: { id: "s9" } });

    await expect(inviteStaffAction(invite)).resolves.toEqual(OK);
    expect(mocks.inviteStaffMember).toHaveBeenCalledWith(EDGE_FUNCTIONS, {
      email: "new@demo.church",
      fullName: "New Person",
      roles: ["usher"],
      departmentId: null,
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/settings/staff");
  });

  it("should show the plain message when the email already has an account", async () => {
    mocks.inviteStaffMember.mockResolvedValue({
      ok: false,
      error: createAppError("staff_already_exists", "HTTP 409"),
    });

    const result = await inviteStaffAction(invite);

    expect(result).toEqual({
      ok: false,
      error: {
        code: "staff_already_exists",
        message: "Someone with this email already has an account.",
      },
    });
    expect(mocks.warn).toHaveBeenCalledWith(
      "Invite staff failed",
      expect.objectContaining({ requestId: "request-1" }),
    );
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("should refuse invalid input without calling the edge function", async () => {
    const result = await inviteStaffAction({ ...invite, roles: [] });

    expect(result.ok ? null : result.error.code).toBe("validation");
    expect(mocks.inviteStaffMember).not.toHaveBeenCalled();
  });
});

describe("grantRoleAction and revokeRoleAction", () => {
  const change: StaffRoleChangeInput = {
    staffId: STAFF_ID,
    role: "department_head",
    departmentId: DEPARTMENT_ID,
  };

  it("should grant a role as the signed-in super admin", async () => {
    mocks.grantStaffRole.mockResolvedValue(OK);

    await expect(grantRoleAction(change)).resolves.toEqual(OK);
    expect(mocks.grantStaffRole).toHaveBeenCalledWith(CLIENT, change);
  });

  it("should explain that the last super admin cannot lose the role", async () => {
    mocks.revokeStaffRole.mockResolvedValue({
      ok: false,
      error: createAppError("staff_last_super_admin", "STAFF_LAST_SUPER_ADMIN"),
    });

    const result = await revokeRoleAction({
      staffId: STAFF_ID,
      role: "super_admin",
      departmentId: "",
    });

    expect(result.ok ? null : result.error.message).toBe(LAST_SUPER_ADMIN_MESSAGE);
  });

  it("should refuse a department head role without a department", async () => {
    const result = await grantRoleAction({ ...change, departmentId: "" });

    expect(result.ok ? null : result.error.code).toBe("validation");
    expect(mocks.grantStaffRole).not.toHaveBeenCalled();
  });
});

describe("deactivateStaffAction", () => {
  it("should deactivate and refresh the page", async () => {
    mocks.deactivateStaffMember.mockResolvedValue(OK);

    await expect(deactivateStaffAction({ staffId: STAFF_ID })).resolves.toEqual(OK);
    expect(mocks.deactivateStaffMember).toHaveBeenCalledWith(CLIENT, STAFF_ID);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/settings/staff");
  });

  it("should explain that the last super admin cannot be deactivated", async () => {
    mocks.deactivateStaffMember.mockResolvedValue({
      ok: false,
      error: createAppError("staff_last_super_admin", "STAFF_LAST_SUPER_ADMIN"),
    });

    const result = await deactivateStaffAction({ staffId: STAFF_ID });

    expect(result.ok ? null : result.error.message).toBe(LAST_SUPER_ADMIN_MESSAGE);
  });

  it.each([["pastor"], ["secretary"], ["usher"]])(
    "should refuse a %s without calling the database",
    async (role) => {
      signInAs([role]);

      const result = await deactivateStaffAction({ staffId: STAFF_ID });

      expect(result.ok ? null : result.error.code).toBe("forbidden");
      expect(mocks.deactivateStaffMember).not.toHaveBeenCalled();
    },
  );

  it("should refuse a malformed staff id", async () => {
    const result = await deactivateStaffAction({ staffId: "not-a-uuid" });

    expect(result.ok ? null : result.error.code).toBe("validation");
  });
});
