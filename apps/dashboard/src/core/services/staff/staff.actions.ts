"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";

import { hasRole, SUPER_ADMIN_ROLES } from "@core/auth/roles";
import { requireStaff, type StaffSession } from "@core/auth/session";
import { ROUTES } from "@core/data/routes.data";
import { failAction, failInvalidInput } from "@core/errors/action-failure";
import { createAppError, type ActionResult, type Result } from "@core/errors/app-error";
import {
  deactivateStaffSchema,
  inviteStaffSchema,
  staffRoleChangeSchema,
  type DeactivateStaffInput,
  type InviteStaffInput,
  type StaffRoleChangeInput,
} from "@core/schemas/staff.schema";
import {
  deactivateStaffMember,
  grantStaffRole,
  inviteStaffMember,
  revokeStaffRole,
} from "@core/services/staff/staff-management.service";

type StaffWriteOptions<TSchema extends z.ZodType, TData> = {
  readonly operation: string;
  readonly schema: TSchema;
  readonly input: unknown;
  readonly write: (session: StaffSession, values: z.output<TSchema>) => Promise<Result<TData>>;
};

// Each action checks the session and role itself, and the database checks again (AUTH_FORBIDDEN).
async function runStaffWrite<TSchema extends z.ZodType, TData>(
  options: StaffWriteOptions<TSchema, TData>,
): Promise<ActionResult> {
  const parsed = options.schema.safeParse(options.input);
  if (!parsed.success) {
    return failInvalidInput(options.operation);
  }
  const session = await requireStaff();
  if (!hasRole(session.profile.roles, SUPER_ADMIN_ROLES)) {
    return failAction(options.operation, createAppError("forbidden", "Not a super admin"));
  }
  const result = await options.write(session, parsed.data);
  if (!result.ok) {
    return failAction(options.operation, result.error);
  }
  revalidatePath(ROUTES.settingsStaff);
  return { ok: true, data: undefined };
}

/** SET-02: invites by email through the invite-staff edge function, server side only. */
export async function inviteStaffAction(input: InviteStaffInput): Promise<ActionResult> {
  return runStaffWrite({
    operation: "Invite staff",
    schema: inviteStaffSchema,
    input,
    write: ({ edgeFunctions }, invite) => inviteStaffMember(edgeFunctions, invite),
  });
}

export async function grantRoleAction(input: StaffRoleChangeInput): Promise<ActionResult> {
  return runStaffWrite({
    operation: "Grant role",
    schema: staffRoleChangeSchema,
    input,
    write: ({ client }, change) => grantStaffRole(client, change),
  });
}

export async function revokeRoleAction(input: StaffRoleChangeInput): Promise<ActionResult> {
  return runStaffWrite({
    operation: "Revoke role",
    schema: staffRoleChangeSchema,
    input,
    write: ({ client }, change) => revokeStaffRole(client, change),
  });
}

/** Sets is_active to false and ends the account's sessions at once; the record stays. */
export async function deactivateStaffAction(input: DeactivateStaffInput): Promise<ActionResult> {
  return runStaffWrite({
    operation: "Deactivate staff",
    schema: deactivateStaffSchema,
    input,
    write: ({ client }, { staffId }) => deactivateStaffMember(client, staffId),
  });
}
