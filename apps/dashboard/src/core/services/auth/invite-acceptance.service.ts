import type { AuthPort, InviteAcceptanceFailureCode } from "@lbc/providers";

import {
  createAppError,
  type AppError,
  type AppErrorCode,
  type Result,
} from "@core/errors/app-error";

/** The auth port plus the cookie that lets a refused password be retried after the link is spent. */
export type InviteAcceptanceDependencies = {
  readonly auth: AuthPort;
  readonly readPendingUserId: () => Promise<string | null>;
  readonly rememberPendingUser: (userId: string) => Promise<void>;
  readonly forgetPendingUser: () => Promise<void>;
};

export type AcceptInviteRequest = {
  readonly tokenHash: string;
  readonly password: string;
};

const FAILURE_CODE_TO_APP_CODE: Readonly<Record<InviteAcceptanceFailureCode, AppErrorCode>> = {
  invalid_link: "invite_link_invalid",
  weak_password: "weak_password",
  rate_limited: "rate_limited",
  not_signed_in: "invite_session_ended",
  unavailable: "server",
};

const OK: Result<undefined> = { ok: true, data: undefined };

function toAppError(failure: { code: InviteAcceptanceFailureCode; detail: string }): AppError {
  return createAppError(FAILURE_CODE_TO_APP_CODE[failure.code], failure.detail);
}

// The invite link works once, so it is exchanged only when this browser has not done so already.
async function establishInviteSession(
  dependencies: InviteAcceptanceDependencies,
  tokenHash: string,
): Promise<Result<undefined>> {
  const { auth } = dependencies;
  const currentState = await auth.getState();
  if (currentState.status === "signed_in") {
    if (currentState.userId === (await dependencies.readPendingUserId())) {
      return OK;
    }
    // Never set a password for whoever else is signed in on this browser.
    await auth.signOut();
  }
  const verified = await auth.verifyInviteToken(tokenHash);
  if (!verified.ok) {
    return { ok: false, error: toAppError(verified) };
  }
  const invitedState = await auth.getState();
  if (invitedState.status === "signed_out") {
    return {
      ok: false,
      error: createAppError("invite_session_ended", "No session after verifying the invite"),
    };
  }
  await dependencies.rememberPendingUser(invitedState.userId);
  return OK;
}

/**
 * Exchanges the invite link for a session, sets the password, then signs out, so the invitee signs
 * in through the normal login (two-factor and the LOGIN audit row included).
 */
export async function acceptInvite(
  dependencies: InviteAcceptanceDependencies,
  request: AcceptInviteRequest,
): Promise<Result<undefined>> {
  const established = await establishInviteSession(dependencies, request.tokenHash);
  if (!established.ok) {
    return established;
  }
  const passwordSet = await dependencies.auth.setPassword(request.password);
  if (!passwordSet.ok) {
    // The session and the pending cookie stay, so the invitee can try another password.
    return { ok: false, error: toAppError(passwordSet) };
  }
  await dependencies.auth.signOut();
  await dependencies.forgetPendingUser();
  return OK;
}
