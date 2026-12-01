const SECONDS_PER_MINUTE = 60;
const MILLISECONDS_PER_SECOND = 1000;

/** SET-04: staff are signed out after this many minutes without a request. */
export const IDLE_TIMEOUT_MINUTES = 30;
export const IDLE_TIMEOUT_MS = IDLE_TIMEOUT_MINUTES * SECONDS_PER_MINUTE * MILLISECONDS_PER_SECOND;

/** httpOnly cookie holding the epoch milliseconds of the last request. */
export const ACTIVITY_COOKIE_NAME = "lbc_last_activity";

/** Query parameter on the login page that explains why the visitor is there. */
export const LOGIN_REASON_PARAM = "reason";
export const LOGIN_REASON_IDLE = "idle";
export const LOGIN_REASON_PASSWORD_SET = "password_set";

/** Query parameters of the invite email link (supabase/templates/invite.html). */
export const INVITE_TOKEN_PARAM = "token_hash";
export const INVITE_TYPE_PARAM = "type";
export const INVITE_LINK_TYPE = "invite";

/**
 * httpOnly cookie naming the user whose invite link was already exchanged for a session, so a
 * refused password can be retried without the single use link.
 */
export const INVITE_PENDING_COOKIE_NAME = "lbc_invite_pending";

export const TOTP_CODE_LENGTH = 6;

/** The password policy in supabase/config.toml (minimum_password_length, lower_upper_letters_digits). */
export const MIN_PASSWORD_LENGTH = 12;
// Supabase rejects longer passwords.
export const MAX_PASSWORD_LENGTH = 72;

export const REQUEST_ID_HEADER = "x-request-id";
export const FORWARDED_PROTO_HEADER = "x-forwarded-proto";
export const ORIGIN_HEADER = "origin";

export const CACHE_CONTROL_HEADER = "Cache-Control";
/** Authenticated pages are private to one user and must never be stored by a cache. */
export const PRIVATE_CACHE_CONTROL = "private, no-store";

export const LOGIN_AUDIT_ACTION = "LOGIN";
export const LOGIN_AUDIT_TABLE = "staff";
export const LOGIN_METHOD_PASSWORD = "password";
export const LOGIN_METHOD_PASSWORD_AND_TOTP = "password+totp";

export type LoginMethod = typeof LOGIN_METHOD_PASSWORD | typeof LOGIN_METHOD_PASSWORD_AND_TOTP;

/**
 * Every failed password step takes at least this long, so a wrong password, an unknown email and a
 * deactivated account cannot be told apart by timing. Set above the slowest failure path.
 */
export const SIGN_IN_MIN_FAILURE_MS = 1000;
