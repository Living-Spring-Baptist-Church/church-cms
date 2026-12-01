import type { AuthPort, AuthState } from "@lbc/providers";
import { describe, expect, it, vi } from "vitest";

import { FAKE_NEW_PASSWORD } from "@test/fake-passwords";

import { acceptInvite } from "./invite-acceptance.service";

const OK = { ok: true, data: undefined } as const;
const INVITEE_ID = "invitee-1";
const REQUEST = { tokenHash: "hash-1", password: FAKE_NEW_PASSWORD };

function signedIn(userId: string): AuthState {
  return {
    status: "signed_in",
    userId,
    email: "invitee@demo.church",
    currentLevel: "aal1",
    nextLevel: "aal1",
    verifiedFactorId: null,
    accessToken: "token",
  };
}

const SIGNED_OUT: AuthState = { status: "signed_out" };

type SetupOptions = {
  readonly states?: readonly AuthState[];
  readonly pendingUserId?: string | null;
  readonly verify?: Awaited<ReturnType<AuthPort["verifyInviteToken"]>>;
  readonly setPassword?: Awaited<ReturnType<AuthPort["setPassword"]>>;
};

function setup(options: SetupOptions = {}) {
  const states = [...(options.states ?? [SIGNED_OUT, signedIn(INVITEE_ID)])];
  const auth = {
    getState: vi.fn(() => Promise.resolve(states.length > 1 ? states.shift() : states[0])),
    verifyInviteToken: vi.fn().mockResolvedValue(options.verify ?? OK),
    setPassword: vi.fn().mockResolvedValue(options.setPassword ?? OK),
    signOut: vi.fn().mockResolvedValue(OK),
  };
  const dependencies = {
    auth: auth as unknown as AuthPort,
    readPendingUserId: vi.fn().mockResolvedValue(options.pendingUserId ?? null),
    rememberPendingUser: vi.fn().mockResolvedValue(undefined),
    forgetPendingUser: vi.fn().mockResolvedValue(undefined),
  };
  return { auth, dependencies };
}

describe("acceptInvite", () => {
  it("should exchange the link, set the password, then sign out", async () => {
    const { auth, dependencies } = setup();

    await expect(acceptInvite(dependencies, REQUEST)).resolves.toEqual(OK);

    expect(auth.verifyInviteToken).toHaveBeenCalledWith("hash-1");
    expect(dependencies.rememberPendingUser).toHaveBeenCalledWith(INVITEE_ID);
    expect(auth.setPassword).toHaveBeenCalledWith(FAKE_NEW_PASSWORD);
    expect(auth.signOut).toHaveBeenCalledTimes(1);
    expect(dependencies.forgetPendingUser).toHaveBeenCalledTimes(1);
  });

  it("should explain an invalid or expired link and set no password", async () => {
    const { auth, dependencies } = setup({
      verify: { ok: false, code: "invalid_link", detail: "otp_expired" },
    });

    const result = await acceptInvite(dependencies, REQUEST);

    expect(result.ok ? null : result.error.code).toBe("invite_link_invalid");
    expect(result.ok ? null : result.error.message).toBe(
      "This invite link is invalid or has expired. Ask your administrator for a new invite.",
    );
    expect(auth.setPassword).not.toHaveBeenCalled();
  });

  it("should keep the session when the password is refused, so a retry skips the spent link", async () => {
    const { auth, dependencies } = setup({
      setPassword: { ok: false, code: "weak_password", detail: "weak" },
    });

    const result = await acceptInvite(dependencies, REQUEST);

    expect(result.ok ? null : result.error.code).toBe("weak_password");
    expect(auth.signOut).not.toHaveBeenCalled();
    expect(dependencies.forgetPendingUser).not.toHaveBeenCalled();
  });

  it("should reuse the session of a pending invite instead of the spent link", async () => {
    const { auth, dependencies } = setup({
      states: [signedIn(INVITEE_ID)],
      pendingUserId: INVITEE_ID,
    });

    await expect(acceptInvite(dependencies, REQUEST)).resolves.toEqual(OK);

    expect(auth.verifyInviteToken).not.toHaveBeenCalled();
    expect(auth.setPassword).toHaveBeenCalledTimes(1);
  });

  it("should sign out someone else signed in on this browser before using the link", async () => {
    const { auth, dependencies } = setup({
      states: [signedIn("staff-9"), signedIn(INVITEE_ID)],
      pendingUserId: null,
    });

    await acceptInvite(dependencies, REQUEST);

    expect(auth.signOut.mock.invocationCallOrder[0]).toBeLessThan(
      auth.verifyInviteToken.mock.invocationCallOrder[0] ?? 0,
    );
    expect(dependencies.rememberPendingUser).toHaveBeenCalledWith(INVITEE_ID);
  });

  it("should report an ended session when verifying left no session", async () => {
    const { auth, dependencies } = setup({ states: [SIGNED_OUT, SIGNED_OUT] });

    const result = await acceptInvite(dependencies, REQUEST);

    expect(result.ok ? null : result.error.code).toBe("invite_session_ended");
    expect(auth.setPassword).not.toHaveBeenCalled();
  });

  it.each([
    ["rate_limited", "rate_limited"],
    ["unavailable", "server"],
    ["not_signed_in", "invite_session_ended"],
  ] as const)("should map the %s failure to %s", async (failureCode, appCode) => {
    const { dependencies } = setup({
      setPassword: { ok: false, code: failureCode, detail: "detail" },
    });

    const result = await acceptInvite(dependencies, REQUEST);

    expect(result.ok ? null : result.error.code).toBe(appCode);
  });
});
