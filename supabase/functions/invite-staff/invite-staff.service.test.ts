import { describe, expect, it, vi } from "vitest";

import { inviteStaff } from "./invite-staff.service.ts";
import { createFakes, INVITED_STAFF, NEW_USER_ID, VALID_INVITE } from "./test/fakes.ts";

describe("inviteStaff", () => {
  it("should check, invite and create the staff profile in that order", async () => {
    const fakes = createFakes();

    await expect(inviteStaff(VALID_INVITE, fakes)).resolves.toEqual({
      ok: true,
      data: INVITED_STAFF,
    });
    expect(fakes.gateway.checkStaffInvite).toHaveBeenCalledWith(VALID_INVITE);
    expect(fakes.authAdmin.inviteUserByEmail).toHaveBeenCalledWith(VALID_INVITE.email);
    expect(fakes.gateway.addInvitedStaff).toHaveBeenCalledWith(NEW_USER_ID, VALID_INVITE);
    expect(fakes.authAdmin.deleteUser).not.toHaveBeenCalled();
  });

  it.each(["AUTH_FORBIDDEN", "VALIDATION_FAILED", "NOT_FOUND", "STAFF_ALREADY_EXISTS"] as const)(
    "should send no invite email when the database refuses the invite with %s",
    async (code) => {
      const fakes = createFakes({ check: { ok: false, code } });

      await expect(inviteStaff(VALID_INVITE, fakes)).resolves.toEqual({ ok: false, code });
      expect(fakes.authAdmin.inviteUserByEmail).not.toHaveBeenCalled();
      expect(fakes.gateway.addInvitedStaff).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["email_exists", "STAFF_ALREADY_EXISTS"],
    ["rate_limited", "STAFF_INVITE_RATE_LIMITED"],
    ["unavailable", "STAFF_INVITE_UNAVAILABLE"],
  ] as const)(
    "should return %s from the auth service as %s and create no profile",
    async (failure, code) => {
      const fakes = createFakes({ invite: { ok: false, code: failure } });

      await expect(inviteStaff(VALID_INVITE, fakes)).resolves.toEqual({ ok: false, code });
      expect(fakes.gateway.addInvitedStaff).not.toHaveBeenCalled();
    },
  );

  it("should delete the new account when the staff profile cannot be created", async () => {
    const fakes = createFakes({ add: { ok: false, code: "AUTH_FORBIDDEN" } });

    await expect(inviteStaff(VALID_INVITE, fakes)).resolves.toEqual({
      ok: false,
      code: "AUTH_FORBIDDEN",
    });
    expect(fakes.authAdmin.deleteUser).toHaveBeenCalledWith(NEW_USER_ID);
    expect(fakes.logger.warn).toHaveBeenCalledWith("invite_undone", { userId: NEW_USER_ID });
  });

  it("should never delete an account that already has a staff profile", async () => {
    const fakes = createFakes({ add: { ok: false, code: "STAFF_ALREADY_EXISTS" } });

    await expect(inviteStaff(VALID_INVITE, fakes)).resolves.toEqual({
      ok: false,
      code: "STAFF_ALREADY_EXISTS",
    });
    expect(fakes.authAdmin.deleteUser).not.toHaveBeenCalled();
  });

  it("should log when the new account cannot be deleted and still return the profile error", async () => {
    const fakes = createFakes({
      add: { ok: false, code: "INTERNAL_ERROR" },
      remove: { ok: false, code: "unavailable" },
    });

    await expect(inviteStaff(VALID_INVITE, fakes)).resolves.toEqual({
      ok: false,
      code: "INTERNAL_ERROR",
    });
    expect(fakes.logger.error).toHaveBeenCalledWith("invite_undo_failed", {
      userId: NEW_USER_ID,
      code: "unavailable",
    });
  });

  it("should never log the email address", async () => {
    const fakes = createFakes({ invite: { ok: false, code: "rate_limited" } });

    await inviteStaff(VALID_INVITE, fakes);

    const loggedText = JSON.stringify([
      ...vi.mocked(fakes.logger.info).mock.calls,
      ...vi.mocked(fakes.logger.warn).mock.calls,
      ...vi.mocked(fakes.logger.error).mock.calls,
    ]);
    expect(loggedText).not.toContain(VALID_INVITE.email);
  });
});
