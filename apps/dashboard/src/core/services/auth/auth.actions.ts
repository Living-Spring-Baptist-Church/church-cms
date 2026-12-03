"use server";

import { redirect } from "next/navigation";

import type { LoginStep } from "@core/auth/login-step";
import {
  clearActivity,
  createRequestInviteAcceptance,
  createRequestLoginService,
  readLastActivity,
  touchActivity,
} from "@core/auth/request-context";
import { withMinimumFailureDuration } from "@core/auth/min-duration";
import { isIdleExpired } from "@core/auth/session-activity";
import {
  LOGIN_REASON_PARAM,
  LOGIN_REASON_PASSWORD_SET,
  SIGN_IN_MIN_FAILURE_MS,
} from "@core/data/auth.data";
import { ROUTES } from "@core/data/routes.data";
import { failAction, failInvalidInput, type ActionFailure } from "@core/errors/action-failure";
import { createAppError, type ActionResult, type Result } from "@core/errors/app-error";
import {
  acceptInviteSchema,
  enrolmentCodeSchema,
  loginSchema,
  totpCodeSchema,
  type AcceptInviteInput,
  type EnrolmentCodeInput,
  type LoginInput,
  type TotpCodeInput,
} from "@core/schemas/auth.schema";
import { acceptInvite } from "@core/services/auth/invite-acceptance.service";
import type { EnrolmentView } from "@core/types/auth.types";

// Server actions are separate POST requests the proxy may not cover, so each one checks idle time itself.
async function endSessionWhenIdle(): Promise<ActionFailure | null> {
  if (!isIdleExpired({ lastActivityMs: await readLastActivity(), nowMs: Date.now() })) {
    return null;
  }
  await (await createRequestLoginService("writable")).logout();
  await clearActivity();
  return failAction("Session check", createAppError("session_expired", "Idle timeout"));
}

async function continueAfterStep(
  operation: string,
  result: Result<LoginStep>,
): Promise<ActionFailure> {
  if (!result.ok) {
    return failAction(operation, result.error);
  }
  await touchActivity(Date.now());
  return redirect(result.data === "complete" ? ROUTES.home : ROUTES.login);
}

/** Password step. On success it redirects to the next step, so a return value is always a failure. */
export async function signInAction(input: LoginInput): Promise<ActionFailure> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return failInvalidInput("Sign in");
  }
  const loginService = await createRequestLoginService("writable");
  const result = await withMinimumFailureDuration(() => loginService.signIn(parsed.data), {
    minimumMs: SIGN_IN_MIN_FAILURE_MS,
  });
  return continueAfterStep("Sign in", result);
}

/** Code step for a user who already owns an authenticator app. */
export async function verifyLoginCodeAction(input: TotpCodeInput): Promise<ActionFailure> {
  const parsed = totpCodeSchema.safeParse(input);
  if (!parsed.success) {
    return failInvalidInput("Verify code");
  }
  const idleFailure = await endSessionWhenIdle();
  if (idleFailure) {
    return idleFailure;
  }
  const loginService = await createRequestLoginService("writable");
  return continueAfterStep("Verify code", await loginService.verifyLoginCode(parsed.data.code));
}

export async function startEnrolmentAction(): Promise<ActionResult<EnrolmentView>> {
  const idleFailure = await endSessionWhenIdle();
  if (idleFailure) {
    return idleFailure;
  }
  const loginService = await createRequestLoginService("writable");
  const result = await loginService.startEnrolment();
  if (!result.ok) {
    return failAction("Start enrolment", result.error);
  }
  return { ok: true, data: result.data };
}

export async function confirmEnrolmentAction(input: EnrolmentCodeInput): Promise<ActionFailure> {
  const parsed = enrolmentCodeSchema.safeParse(input);
  if (!parsed.success) {
    return failInvalidInput("Confirm enrolment");
  }
  const idleFailure = await endSessionWhenIdle();
  if (idleFailure) {
    return idleFailure;
  }
  const loginService = await createRequestLoginService("writable");
  return continueAfterStep("Confirm enrolment", await loginService.confirmEnrolment(parsed.data));
}

/** Ends the session and sends the visitor to the login page. Also used by the sign out button. */
export async function logoutAction(): Promise<void> {
  const loginService = await createRequestLoginService("writable");
  const result = await loginService.logout();
  if (!result.ok) {
    await failAction("Sign out", result.error);
  }
  await clearActivity();
  redirect(ROUTES.login);
}

/**
 * LBC-19: the invitee sets a password from the invite link. The single use link is only exchanged
 * here, never on page load. On success it redirects to the login page, so a return is a failure.
 */
export async function acceptInviteAction(input: AcceptInviteInput): Promise<ActionFailure> {
  const parsed = acceptInviteSchema.safeParse(input);
  if (!parsed.success) {
    return failInvalidInput("Accept invite");
  }
  const result = await acceptInvite(await createRequestInviteAcceptance(), {
    tokenHash: parsed.data.tokenHash,
    password: parsed.data.password,
  });
  if (!result.ok) {
    return failAction("Accept invite", result.error);
  }
  return redirect(`${ROUTES.login}?${LOGIN_REASON_PARAM}=${LOGIN_REASON_PASSWORD_SET}`);
}
