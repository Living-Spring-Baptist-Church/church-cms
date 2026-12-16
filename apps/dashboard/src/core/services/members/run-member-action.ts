import { revalidatePath } from "next/cache";
import type { z } from "zod";

import { hasRole, type StaffRoleName } from "@core/auth/roles";
import { requireStaff, type StaffSession } from "@core/auth/session";
import { ROUTES } from "@core/data/routes.data";
import { failAction, failInvalidInput } from "@core/errors/action-failure";
import { createAppError, type ActionResult, type Result } from "@core/errors/app-error";

export type MemberActionOptions<TSchema extends z.ZodType, TData> = {
  readonly operation: string;
  readonly schema: TSchema;
  readonly input: unknown;
  readonly allowedRoles: readonly StaffRoleName[];
  /** Writes refresh this route and every page under it; reads leave the cache alone. */
  readonly isWrite: boolean;
  /** Defaults to /members. Visitor writes refresh from / because the Dashboard and follow-ups change too. */
  readonly revalidateRoute?: string;
  readonly run: (session: StaffSession, values: z.output<TSchema>) => Promise<Result<TData>>;
};

// Each action checks the session and role itself, and the database checks again (AUTH_FORBIDDEN).
export async function runMemberAction<TSchema extends z.ZodType, TData>(
  options: MemberActionOptions<TSchema, TData>,
): Promise<ActionResult<TData>> {
  const parsed = options.schema.safeParse(options.input);
  if (!parsed.success) {
    return failInvalidInput(options.operation);
  }
  const session = await requireStaff();
  if (!hasRole(session.profile.roles, options.allowedRoles)) {
    return failAction(options.operation, createAppError("forbidden", "Role may not do this"));
  }
  const result = await options.run(session, parsed.data);
  if (!result.ok) {
    return failAction(options.operation, result.error);
  }
  if (options.isWrite) {
    revalidatePath(options.revalidateRoute ?? ROUTES.members, "layout");
  }
  return { ok: true, data: result.data };
}
