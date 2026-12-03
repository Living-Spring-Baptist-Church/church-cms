import { DeactivateStaffDocument, GrantRoleDocument, RevokeRoleDocument } from "@lbc/db/dashboard";
import type { Client } from "@urql/core";
import { z } from "zod";

import type { EdgeFunctionClient } from "@config/edge-function-client";
import { runMutation } from "@config/graphql-client";
import { INVITE_STAFF_FUNCTION } from "@core/data/staff.data";
import type { Result } from "@core/errors/app-error";
import type { InviteStaffValues, StaffRoleChangeValues } from "@core/schemas/staff.schema";

const INVITE_RESPONSE_SCHEMA = z.object({
  staff: z.object({ id: z.string(), fullName: z.string(), isActive: z.boolean() }),
});

export type InvitedStaff = z.infer<typeof INVITE_RESPONSE_SCHEMA>["staff"];

function toEmptyResult<TData>(result: Result<TData>): Result<undefined> {
  return result.ok ? { ok: true, data: undefined } : result;
}

/** The database refuses anyone but a super admin, and a second copy of a held role. */
export async function grantStaffRole(
  client: Client,
  change: StaffRoleChangeValues,
): Promise<Result<undefined>> {
  return toEmptyResult(
    await runMutation({ client, document: GrantRoleDocument, variables: change }),
  );
}

/** The database refuses to remove the last active super admin. */
export async function revokeStaffRole(
  client: Client,
  change: StaffRoleChangeValues,
): Promise<Result<undefined>> {
  return toEmptyResult(
    await runMutation({ client, document: RevokeRoleDocument, variables: change }),
  );
}

/** Sets is_active to false and ends every session of the account; the record stays. */
export async function deactivateStaffMember(
  client: Client,
  staffId: string,
): Promise<Result<undefined>> {
  return toEmptyResult(
    await runMutation({ client, document: DeactivateStaffDocument, variables: { staffId } }),
  );
}

/** Sends Supabase Auth's invite email and creates the profile with its roles, through the edge function. */
export async function inviteStaffMember(
  edgeFunctions: EdgeFunctionClient,
  invite: InviteStaffValues,
): Promise<Result<InvitedStaff>> {
  const result = await edgeFunctions.invoke({
    functionName: INVITE_STAFF_FUNCTION,
    body: invite,
    responseSchema: INVITE_RESPONSE_SCHEMA,
  });
  return result.ok ? { ok: true, data: result.data.staff } : result;
}
