import type { AppErrorCode } from "@core/errors/app-error";

// Stable codes raised by the database functions and edge functions (docs/standards/backend.md, error catalogue).
const BACKEND_CODE_TO_APP_CODE: Readonly<Record<string, AppErrorCode>> = {
  AUTH_FORBIDDEN: "forbidden",
  VALIDATION_FAILED: "validation",
  NOT_FOUND: "not_found",
  STAFF_LAST_SUPER_ADMIN: "staff_last_super_admin",
  STAFF_INACTIVE: "staff_inactive",
  STAFF_ROLE_ALREADY_GRANTED: "staff_role_already_granted",
  STAFF_ALREADY_EXISTS: "staff_already_exists",
  STAFF_INVITE_RATE_LIMITED: "staff_invite_rate_limited",
  STAFF_INVITE_UNAVAILABLE: "staff_invite_unavailable",
  MEMBER_NUMBER_TAKEN: "member_number_taken",
  CONTENT_NOT_APPROVED: "content_not_approved",
};
const VALIDATION_CODE_PREFIXES: readonly string[] = ["STAFF_", "FINANCE_", "CONTENT_"];

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;

/** Classifies a failed HTTP response that carried no backend code. */
export function classifyHttpStatus(status: number | undefined): AppErrorCode {
  if (status === HTTP_UNAUTHORIZED) {
    return "unauthenticated";
  }
  return status === HTTP_FORBIDDEN ? "forbidden" : "network";
}

/** Maps a backend error code to the app code that picks the message. Unknown codes are server faults. */
export function classifyBackendCode(backendCode: string): AppErrorCode {
  const exactMatch = BACKEND_CODE_TO_APP_CODE[backendCode];
  if (exactMatch !== undefined) {
    return exactMatch;
  }
  const isRuleViolation = VALIDATION_CODE_PREFIXES.some((prefix) => backendCode.startsWith(prefix));
  return isRuleViolation ? "validation" : "server";
}
