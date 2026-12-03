import type { AuthCookieOptions } from "@lbc/providers";

import {
  ACTIVITY_COOKIE_NAME,
  FORWARDED_PROTO_HEADER,
  INVITE_PENDING_COOKIE_NAME,
  ORIGIN_HEADER,
} from "@core/data/auth.data";

const HTTPS_PROTOCOL = "https:";
const HTTPS_SCHEME = "https";
const COOKIE_PATH = "/";
const EXPIRED_MAX_AGE_SECONDS = 0;

type HeaderReader = { get(name: string): string | null };

export type SecureCookieHints = {
  readonly forwardedProto: string | null;
  /** Protocol of the request URL, such as "http:", when the runtime knows it. */
  readonly urlProtocol?: string | undefined;
  /** Origin header of a server action request, such as "http://127.0.0.1:3000". */
  readonly origin: string | null;
};

function protocolOfOrigin(origin: string | null): string | undefined {
  return origin === null ? undefined : URL.parse(origin)?.protocol;
}

/**
 * Cookies are Secure unless the request is known to be plain http (local development).
 * An unknown protocol counts as secure, so a mistake can only make a cookie stricter.
 */
export function isSecureRequest(hints: SecureCookieHints): boolean {
  if (hints.forwardedProto !== null) {
    return hints.forwardedProto === HTTPS_SCHEME;
  }
  const protocol = hints.urlProtocol ?? protocolOfOrigin(hints.origin);
  return protocol === undefined || protocol === HTTPS_PROTOCOL;
}

export function readSecureCookieHints(
  headers: HeaderReader,
  urlProtocol?: string,
): SecureCookieHints {
  return {
    forwardedProto: headers.get(FORWARDED_PROTO_HEADER),
    origin: headers.get(ORIGIN_HEADER),
    urlProtocol,
  };
}

export type AppCookie = { name: string; value: string; options: AuthCookieOptions };

function createSessionScopedCookie(name: string, value: string, isSecure: boolean): AppCookie {
  return {
    name,
    value,
    options: { httpOnly: true, secure: isSecure, sameSite: "lax", path: COOKIE_PATH },
  };
}

function expire(cookie: AppCookie): AppCookie {
  return { ...cookie, value: "", options: { ...cookie.options, maxAge: EXPIRED_MAX_AGE_SECONDS } };
}

export function createActivityCookie(nowMs: number, isSecure: boolean): AppCookie {
  return createSessionScopedCookie(ACTIVITY_COOKIE_NAME, String(nowMs), isSecure);
}

export function createExpiredActivityCookie(isSecure: boolean): AppCookie {
  return expire(createActivityCookie(0, isSecure));
}

/** Remembers whose invite link was already exchanged for a session (see INVITE_PENDING_COOKIE_NAME). */
export function createInvitePendingCookie(userId: string, isSecure: boolean): AppCookie {
  return createSessionScopedCookie(INVITE_PENDING_COOKIE_NAME, userId, isSecure);
}

export function createExpiredInvitePendingCookie(isSecure: boolean): AppCookie {
  return expire(createInvitePendingCookie("", isSecure));
}
