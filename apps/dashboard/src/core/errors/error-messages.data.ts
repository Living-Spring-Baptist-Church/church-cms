import type { AppErrorCode } from "@core/errors/app-error";

import { IDLE_TIMEOUT_MINUTES, MIN_PASSWORD_LENGTH } from "@core/data/auth.data";

// The only text a user sees for a failure. Never backend wording, codes or stack traces.
export const ERROR_MESSAGES: Readonly<Record<AppErrorCode, string>> = {
  network: "We could not reach the server. Check your connection and try again.",
  unauthenticated: "Your session has ended. Sign in again to continue.",
  forbidden: "You do not have permission to do that.",
  validation: "Some of the details are not valid. Check them and try again.",
  not_found: "We could not find what you were looking for.",
  server: "Something went wrong on our side. Try again in a moment.",
  invalid_credentials: "Email or password is incorrect.",
  invalid_code: "That code is not correct. Try again.",
  rate_limited: "Too many attempts. Wait a few minutes and try again.",
  session_expired: `You were signed out after ${String(IDLE_TIMEOUT_MINUTES)} minutes without activity. Sign in again.`,
  staff_last_super_admin:
    "You cannot remove or deactivate the last super admin. Make someone else a super admin first.",
  staff_inactive: "This staff member is deactivated, so their roles cannot be changed.",
  staff_role_already_granted: "This staff member already has that role.",
  staff_already_exists: "Someone with this email already has an account.",
  staff_invite_rate_limited: "Too many invites have been sent. Wait a few minutes and try again.",
  staff_invite_unavailable: "We could not send the invite email. Try again in a moment.",
  invite_link_invalid:
    "This invite link is invalid or has expired. Ask your administrator for a new invite.",
  weak_password: `Use at least ${String(MIN_PASSWORD_LENGTH)} characters with upper and lower case letters and a number.`,
  invite_session_ended:
    "We could not finish setting your password. Open the invite link again, or ask your administrator for a new invite.",
  member_number_taken: "Another member already has this membership number.",
  content_not_approved:
    "A pastor or super admin must approve this item before it can be published.",
};
