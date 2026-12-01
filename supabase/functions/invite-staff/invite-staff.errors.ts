// Error codes the invite-staff function returns (catalogue: docs/standards/backend.md section 7).
// The first four come from the database functions; the others describe the auth service or a fault.
export const DATABASE_ERROR_CODES = [
  "AUTH_FORBIDDEN",
  "VALIDATION_FAILED",
  "NOT_FOUND",
  "STAFF_ALREADY_EXISTS",
] as const;

export type InviteStaffErrorCode =
  | (typeof DATABASE_ERROR_CODES)[number]
  | "STAFF_INVITE_RATE_LIMITED"
  | "STAFF_INVITE_UNAVAILABLE"
  | "INTERNAL_ERROR";

export const HTTP_STATUS = {
  created: 201,
  badRequest: 400,
  forbidden: 403,
  notFound: 404,
  methodNotAllowed: 405,
  conflict: 409,
  tooManyRequests: 429,
  internalServerError: 500,
  badGateway: 502,
} as const;

export const HTTP_STATUS_BY_ERROR_CODE: Readonly<Record<InviteStaffErrorCode, number>> = {
  AUTH_FORBIDDEN: HTTP_STATUS.forbidden,
  VALIDATION_FAILED: HTTP_STATUS.badRequest,
  NOT_FOUND: HTTP_STATUS.notFound,
  STAFF_ALREADY_EXISTS: HTTP_STATUS.conflict,
  STAFF_INVITE_RATE_LIMITED: HTTP_STATUS.tooManyRequests,
  STAFF_INVITE_UNAVAILABLE: HTTP_STATUS.badGateway,
  INTERNAL_ERROR: HTTP_STATUS.internalServerError,
};

export function isDatabaseErrorCode(
  message: string,
): message is (typeof DATABASE_ERROR_CODES)[number] {
  return (DATABASE_ERROR_CODES as readonly string[]).includes(message);
}
