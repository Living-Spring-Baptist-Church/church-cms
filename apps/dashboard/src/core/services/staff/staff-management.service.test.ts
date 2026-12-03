import type { Client } from "@urql/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { EdgeFunctionClient } from "@config/edge-function-client";
import { createAppError } from "@core/errors/app-error";
import type { InviteStaffValues } from "@core/schemas/staff.schema";

import {
  deactivateStaffMember,
  grantStaffRole,
  inviteStaffMember,
  revokeStaffRole,
} from "./staff-management.service";

const mocks = vi.hoisted(() => ({ runMutation: vi.fn() }));

vi.mock("@config/graphql-client", () => ({ runMutation: mocks.runMutation }));

const CLIENT = {} as Client;
const STAFF_ID = "7f1c2a4e-1b2c-4d3e-8f90-1234567890ab";
const CHANGE = { staffId: STAFF_ID, role: "usher", departmentId: null } as const;
const LAST_ADMIN = { ok: false, error: createAppError("staff_last_super_admin", "x") };

afterEach(() => {
  vi.clearAllMocks();
});

describe("grantStaffRole and revokeStaffRole", () => {
  it("should send the change as variables and report success without data", async () => {
    mocks.runMutation.mockResolvedValue({ ok: true, data: { grantRole: { id: "r1" } } });

    await expect(grantStaffRole(CLIENT, CHANGE)).resolves.toEqual({ ok: true, data: undefined });
    await expect(revokeStaffRole(CLIENT, CHANGE)).resolves.toEqual({ ok: true, data: undefined });
    expect(mocks.runMutation).toHaveBeenCalledWith(expect.objectContaining({ variables: CHANGE }));
  });

  it("should pass the last super admin refusal through", async () => {
    mocks.runMutation.mockResolvedValue(LAST_ADMIN);

    await expect(revokeStaffRole(CLIENT, CHANGE)).resolves.toBe(LAST_ADMIN);
  });
});

describe("deactivateStaffMember", () => {
  it("should deactivate by staff id", async () => {
    mocks.runMutation.mockResolvedValue({ ok: true, data: { deactivateStaff: null } });

    await expect(deactivateStaffMember(CLIENT, STAFF_ID)).resolves.toEqual({
      ok: true,
      data: undefined,
    });
    expect(mocks.runMutation).toHaveBeenCalledWith(
      expect.objectContaining({ variables: { staffId: STAFF_ID } }),
    );
  });

  it("should pass a refusal through", async () => {
    mocks.runMutation.mockResolvedValue(LAST_ADMIN);

    await expect(deactivateStaffMember(CLIENT, STAFF_ID)).resolves.toBe(LAST_ADMIN);
  });
});

describe("inviteStaffMember", () => {
  const invite: InviteStaffValues = {
    email: "new@demo.church",
    fullName: "New Person",
    roles: ["usher"],
    departmentId: null,
  };

  it("should call the invite-staff function and return the new staff member", async () => {
    const invoke = vi.fn().mockResolvedValue({
      ok: true,
      data: { staff: { id: "s9", fullName: "New Person", isActive: true } },
    });

    await expect(inviteStaffMember({ invoke } as EdgeFunctionClient, invite)).resolves.toEqual({
      ok: true,
      data: { id: "s9", fullName: "New Person", isActive: true },
    });
    expect(invoke).toHaveBeenCalledWith(
      expect.objectContaining({ functionName: "invite-staff", body: invite }),
    );
  });

  it("should pass a failure through", async () => {
    const failure = { ok: false, error: createAppError("staff_already_exists", "409") };
    const invoke = vi.fn().mockResolvedValue(failure);

    await expect(inviteStaffMember({ invoke } as EdgeFunctionClient, invite)).resolves.toBe(
      failure,
    );
  });
});
