import { beforeEach, describe, expect, it, vi } from "vitest";

import { createAppError } from "@core/errors/app-error";
import { FAKE_NEW_PASSWORD, FAKE_OTHER_PASSWORD } from "@test/fake-passwords";

import { acceptInviteAction } from "./auth.actions";

const mocks = vi.hoisted(() => ({
  acceptInvite: vi.fn(),
  dependencies: { name: "invite dependencies" },
  warn: vi.fn(),
}));

vi.mock("@core/auth/request-context", () => ({
  createRequestInviteAcceptance: () => Promise.resolve(mocks.dependencies),
  readRequestId: () => Promise.resolve("request-1"),
}));
vi.mock("@core/services/auth/invite-acceptance.service", () => ({
  acceptInvite: mocks.acceptInvite,
}));
vi.mock("next/navigation", () => ({
  redirect: (destination: string) => {
    throw new Error(`REDIRECT ${destination}`);
  },
}));
vi.mock("@config/logger", () => ({ logger: { warn: mocks.warn } }));

const VALID_INPUT = {
  tokenHash: "hash-1",
  password: FAKE_NEW_PASSWORD,
  confirmPassword: FAKE_NEW_PASSWORD,
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("acceptInviteAction", () => {
  it("should set the password and send the invitee to sign in with a notice", async () => {
    mocks.acceptInvite.mockResolvedValue({ ok: true, data: undefined });

    await expect(acceptInviteAction(VALID_INPUT)).rejects.toThrow(
      "REDIRECT /login?reason=password_set",
    );
    expect(mocks.acceptInvite).toHaveBeenCalledWith(mocks.dependencies, {
      tokenHash: "hash-1",
      password: FAKE_NEW_PASSWORD,
    });
  });

  it("should refuse a weak or mismatched password without spending the link", async () => {
    const weak = await acceptInviteAction({ ...VALID_INPUT, password: "short" });
    const mismatched = await acceptInviteAction({
      ...VALID_INPUT,
      confirmPassword: FAKE_OTHER_PASSWORD,
    });

    expect(weak.error.code).toBe("validation");
    expect(mismatched.error.code).toBe("validation");
    expect(mocks.acceptInvite).not.toHaveBeenCalled();
  });

  it("should return the plain message and log the failure", async () => {
    mocks.acceptInvite.mockResolvedValue({
      ok: false,
      error: createAppError("invite_link_invalid", "otp_expired"),
    });

    const result = await acceptInviteAction(VALID_INPUT);

    expect(result).toEqual({
      ok: false,
      error: {
        code: "invite_link_invalid",
        message:
          "This invite link is invalid or has expired. Ask your administrator for a new invite.",
      },
    });
    expect(mocks.warn).toHaveBeenCalledWith(
      "Accept invite failed",
      expect.objectContaining({ code: "invite_link_invalid", requestId: "request-1" }),
    );
  });
});
