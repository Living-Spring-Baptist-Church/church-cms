import type {
  AuthAdminFailureCode,
  AuthAdminPort,
} from "../../../packages/providers/src/auth-admin/auth-admin.port.ts";
import type { Logger } from "../_shared/logger.ts";
import type { InviteStaffErrorCode } from "./invite-staff.errors.ts";
import type { InviteOutcome, InvitedStaff, StaffInvite } from "./invite-staff.types.ts";
import type { StaffGateway } from "./staff-gateway.ts";

export type InviteStaffDependencies = {
  readonly gateway: StaffGateway;
  readonly authAdmin: AuthAdminPort;
  readonly logger: Logger;
};

const ERROR_CODE_BY_AUTH_FAILURE: Readonly<Record<AuthAdminFailureCode, InviteStaffErrorCode>> = {
  email_exists: "STAFF_ALREADY_EXISTS",
  rate_limited: "STAFF_INVITE_RATE_LIMITED",
  unavailable: "STAFF_INVITE_UNAVAILABLE",
};

// The invited user has no staff profile, so they can reach nothing, but the account would block a retry.
async function undoInvite(userId: string, dependencies: InviteStaffDependencies): Promise<void> {
  const deleted = await dependencies.authAdmin.deleteUser(userId);
  if (deleted.ok) {
    dependencies.logger.warn("invite_undone", { userId });
  } else {
    dependencies.logger.error("invite_undo_failed", { userId, code: deleted.code });
  }
}

/**
 * Checks the invite in the database as the caller, sends the auth invite email, then creates the staff
 * profile and roles as the caller. The database owns every rule; this only orders the steps so that no
 * email goes out for a refused invite and no account is left behind when the profile cannot be created.
 */
export async function inviteStaff(
  invite: StaffInvite,
  dependencies: InviteStaffDependencies,
): Promise<InviteOutcome<InvitedStaff>> {
  const { gateway, authAdmin, logger } = dependencies;

  const checked = await gateway.checkStaffInvite(invite);
  if (!checked.ok) {
    logger.info("invite_refused", { code: checked.code });
    return checked;
  }

  const invited = await authAdmin.inviteUserByEmail(invite.email);
  if (!invited.ok) {
    logger.warn("auth_invite_failed", { code: invited.code });
    return { ok: false, code: ERROR_CODE_BY_AUTH_FAILURE[invited.code] };
  }

  const added = await gateway.addInvitedStaff(invited.data.userId, invite);
  if (!added.ok) {
    logger.error("staff_profile_failed", { code: added.code });
    // A staff profile already exists only for an account someone else created: never delete that one.
    if (added.code !== "STAFF_ALREADY_EXISTS") {
      await undoInvite(invited.data.userId, dependencies);
    }
    return added;
  }

  logger.info("staff_invited", { staffId: added.data.id });
  return added;
}
