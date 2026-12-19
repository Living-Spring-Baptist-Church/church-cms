import { ERROR_MESSAGES } from "@core/errors/error-messages.data";

export const APP_ERROR_CODES = [
  "network",
  "unauthenticated",
  "forbidden",
  "validation",
  "not_found",
  "server",
  "invalid_credentials",
  "invalid_code",
  "rate_limited",
  "session_expired",
  "staff_last_super_admin",
  "staff_inactive",
  "staff_role_already_granted",
  "staff_already_exists",
  "staff_invite_rate_limited",
  "staff_invite_unavailable",
  "invite_link_invalid",
  "weak_password",
  "invite_session_ended",
  "member_number_taken",
  "content_not_approved",
] as const;

export type AppErrorCode = (typeof APP_ERROR_CODES)[number];

/** What a screen may show. The technical detail stays on the server, in the logs. */
export type AppErrorView = {
  readonly code: AppErrorCode;
  readonly message: string;
};

export type AppError = AppErrorView & {
  readonly technicalDetail: string;
};

export function createAppError(code: AppErrorCode, technicalDetail: string): AppError {
  return { code, message: ERROR_MESSAGES[code], technicalDetail };
}

export function toErrorView({ code, message }: AppError): AppErrorView {
  return { code, message };
}

export type ActionResult<TData = undefined> =
  | { readonly ok: true; readonly data: TData }
  | { readonly ok: false; readonly error: AppErrorView };

export type Result<TData> =
  { readonly ok: true; readonly data: TData } | { readonly ok: false; readonly error: AppError };
