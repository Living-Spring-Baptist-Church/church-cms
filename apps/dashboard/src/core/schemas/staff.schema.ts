import { z } from "zod";

import { DEPARTMENT_SCOPED_ROLE, STAFF_ROLES } from "@core/auth/roles";
import { STAFF_COPY } from "@core/copy/staff.copy";

const MAX_EMAIL_LENGTH = 254;
// Matches private.max_name_length() in the database.
const MAX_NAME_LENGTH = 200;

const roleSchema = z.enum(STAFF_ROLES, { error: STAFF_COPY.validation.roleRequired });

/** A native select sends "" for no choice; that becomes null. Null is accepted so parsed values parse again. */
const departmentIdSchema = z
  .string()
  .trim()
  .nullable()
  .transform((selectedId) => (selectedId === "" ? null : selectedId))
  .pipe(z.guid().nullable());

const staffIdSchema = z.guid();

type DepartmentRule = {
  readonly roles: readonly string[];
  readonly departmentId: string | null;
};

// The database rule: a department exactly when department head is among the roles.
function requireDepartmentForDepartmentHead(input: DepartmentRule, context: z.RefinementCtx) {
  if (input.roles.includes(DEPARTMENT_SCOPED_ROLE) && input.departmentId === null) {
    context.addIssue({
      code: "custom",
      path: ["departmentId"],
      message: STAFF_COPY.validation.departmentRequired,
    });
  }
}

function departmentFor(roles: readonly string[], departmentId: string | null): string | null {
  return roles.includes(DEPARTMENT_SCOPED_ROLE) ? departmentId : null;
}

export const inviteStaffSchema = z
  .object({
    email: z
      .string()
      .trim()
      .max(MAX_EMAIL_LENGTH, { error: STAFF_COPY.validation.emailInvalid })
      .pipe(z.email({ error: STAFF_COPY.validation.emailInvalid })),
    fullName: z
      .string()
      .trim()
      .min(1, { error: STAFF_COPY.validation.fullNameRequired })
      .max(MAX_NAME_LENGTH, { error: STAFF_COPY.validation.fullNameTooLong }),
    roles: z.array(roleSchema).min(1, { error: STAFF_COPY.validation.rolesRequired }),
    departmentId: departmentIdSchema,
  })
  .superRefine(requireDepartmentForDepartmentHead)
  .transform((invite) => ({
    ...invite,
    departmentId: departmentFor(invite.roles, invite.departmentId),
  }));

/** Grant and revoke take the same shape: the staff member, the role, and its department if any. */
export const staffRoleChangeSchema = z
  .object({
    staffId: staffIdSchema,
    role: roleSchema,
    departmentId: departmentIdSchema,
  })
  .superRefine((change, context) => {
    requireDepartmentForDepartmentHead(
      { roles: [change.role], departmentId: change.departmentId },
      context,
    );
  })
  .transform((change) => ({
    ...change,
    departmentId: departmentFor([change.role], change.departmentId),
  }));

export const deactivateStaffSchema = z.object({ staffId: staffIdSchema });

export type InviteStaffInput = z.input<typeof inviteStaffSchema>;
export type InviteStaffValues = z.output<typeof inviteStaffSchema>;
export type StaffRoleChangeInput = z.input<typeof staffRoleChangeSchema>;
export type StaffRoleChangeValues = z.output<typeof staffRoleChangeSchema>;
export type DeactivateStaffInput = z.input<typeof deactivateStaffSchema>;
