import { vi } from "vitest";

import type { AuthAdminPort } from "../../../../packages/providers/src/auth-admin/auth-admin.port.ts";
import type { Logger } from "../../_shared/logger.ts";
import type { InviteOutcome, InvitedStaff, StaffInvite } from "../invite-staff.types.ts";
import type { StaffGateway } from "../staff-gateway.ts";

export const NEW_USER_ID = "70000000-0000-4000-8000-000000000001";
export const DEPARTMENT_ID = "20000000-0000-4000-8000-000000000001";

export const VALID_INVITE: StaffInvite = {
  email: "new.staff@example.org",
  fullName: "New Staff",
  roles: ["department_head", "usher"],
  departmentId: DEPARTMENT_ID,
};

export const INVITED_STAFF: InvitedStaff = {
  id: NEW_USER_ID,
  fullName: "New Staff",
  isActive: true,
};

type FakeOverrides = {
  readonly check?: InviteOutcome<undefined>;
  readonly add?: InviteOutcome<InvitedStaff>;
  readonly invite?: Awaited<ReturnType<AuthAdminPort["inviteUserByEmail"]>>;
  readonly remove?: Awaited<ReturnType<AuthAdminPort["deleteUser"]>>;
};

export function createFakes(overrides: FakeOverrides = {}) {
  const gateway = {
    checkStaffInvite: vi
      .fn<StaffGateway["checkStaffInvite"]>()
      .mockResolvedValue(overrides.check ?? { ok: true, data: undefined }),
    addInvitedStaff: vi
      .fn<StaffGateway["addInvitedStaff"]>()
      .mockResolvedValue(overrides.add ?? { ok: true, data: INVITED_STAFF }),
  };
  const authAdmin = {
    inviteUserByEmail: vi
      .fn<AuthAdminPort["inviteUserByEmail"]>()
      .mockResolvedValue(overrides.invite ?? { ok: true, data: { userId: NEW_USER_ID } }),
    deleteUser: vi
      .fn<AuthAdminPort["deleteUser"]>()
      .mockResolvedValue(overrides.remove ?? { ok: true, data: undefined }),
  };
  const logger: Logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  return { gateway, authAdmin, logger };
}
