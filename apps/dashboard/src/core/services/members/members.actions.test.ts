import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createAppError } from "@core/errors/app-error";
import { EMPTY_MEMBER_FORM } from "@helpers/member-form.utils";
import { FAKE_DEPARTMENT_ID, FAKE_MEMBER_ID } from "@test/member-profile-fakes";

import {
  archiveMemberAction,
  findMemberDuplicatesAction,
  restoreMemberAction,
  saveMemberAction,
} from "./members.actions";

const mocks = vi.hoisted(() => ({
  requireStaff: vi.fn(),
  revalidatePath: vi.fn(),
  warn: vi.fn(),
  createMember: vi.fn(),
  updateMember: vi.fn(),
  setMemberDepartments: vi.fn(),
  archiveMember: vi.fn(),
  restoreMember: vi.fn(),
  findMemberDuplicates: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@config/logger", () => ({ logger: { warn: mocks.warn } }));
vi.mock("@core/auth/session", () => ({ requireStaff: mocks.requireStaff }));
vi.mock("@core/auth/request-context", () => ({ readRequestId: () => Promise.resolve("req-9") }));
vi.mock("@core/services/members/member-write.service", () => ({
  createMember: mocks.createMember,
  updateMember: mocks.updateMember,
  setMemberDepartments: mocks.setMemberDepartments,
  archiveMember: mocks.archiveMember,
  restoreMember: mocks.restoreMember,
}));
vi.mock("@core/services/members/member-profile.service", () => ({
  findMemberDuplicates: mocks.findMemberDuplicates,
}));

const CLIENT = { name: "client" };
const MEMBER = {
  ...EMPTY_MEMBER_FORM,
  firstName: "Abena",
  lastName: "Quaye",
  phone: "024 000 0901",
  departmentIds: [FAKE_DEPARTMENT_ID],
  consentGiven: true,
};
const SAVED = { ok: true, data: FAKE_MEMBER_ID };
const DONE = { ok: true, data: undefined };
const FORBIDDEN_MESSAGE = "You do not have permission to do that.";

function signInAs(roles: readonly string[]) {
  mocks.requireStaff.mockResolvedValue({ profile: { roles }, client: CLIENT });
}

beforeEach(() => {
  signInAs(["secretary"]);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("saveMemberAction", () => {
  it("should create the member with the stored phone, set departments and refresh /members", async () => {
    mocks.createMember.mockResolvedValue(SAVED);
    mocks.setMemberDepartments.mockResolvedValue(DONE);

    await expect(saveMemberAction({ memberId: null, member: MEMBER })).resolves.toEqual({
      ok: true,
      data: { memberId: FAKE_MEMBER_ID, departmentsError: null },
    });
    expect(mocks.createMember).toHaveBeenCalledWith(
      CLIENT,
      expect.objectContaining({ phone: "+233240000901", consentGiven: true }),
    );
    expect(mocks.setMemberDepartments).toHaveBeenCalledWith(CLIENT, FAKE_MEMBER_ID, [
      FAKE_DEPARTMENT_ID,
    ]);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/members", "layout");
  });

  it("should update an existing member", async () => {
    mocks.updateMember.mockResolvedValue(SAVED);
    mocks.setMemberDepartments.mockResolvedValue(DONE);

    await saveMemberAction({ memberId: FAKE_MEMBER_ID, member: MEMBER });

    expect(mocks.updateMember).toHaveBeenCalledWith(CLIENT, FAKE_MEMBER_ID, expect.anything());
    expect(mocks.createMember).not.toHaveBeenCalled();
  });

  it("should report saved details with a department error when only the departments fail", async () => {
    mocks.updateMember.mockResolvedValue(SAVED);
    mocks.setMemberDepartments.mockResolvedValue({
      ok: false,
      error: createAppError("forbidden", "AUTH_FORBIDDEN"),
    });

    await expect(saveMemberAction({ memberId: FAKE_MEMBER_ID, member: MEMBER })).resolves.toEqual({
      ok: true,
      data: { memberId: FAKE_MEMBER_ID, departmentsError: FORBIDDEN_MESSAGE },
    });
    expect(mocks.warn).toHaveBeenCalled();
  });

  it("should return the plain message when the save is refused", async () => {
    mocks.createMember.mockResolvedValue({
      ok: false,
      error: createAppError("member_number_taken", "MEMBER_NUMBER_TAKEN"),
    });

    const result = await saveMemberAction({ memberId: null, member: MEMBER });

    expect(result).toEqual({
      ok: false,
      error: {
        code: "member_number_taken",
        message: "Another member already has this membership number.",
      },
    });
    expect(mocks.setMemberDepartments).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("should refuse a save without consent before calling the API", async () => {
    const result = await saveMemberAction({
      memberId: null,
      member: { ...MEMBER, consentGiven: false },
    });

    expect(result.ok ? null : result.error.code).toBe("validation");
    expect(mocks.createMember).not.toHaveBeenCalled();
  });

  it("should refuse a pastor before calling the API", async () => {
    signInAs(["pastor"]);

    const result = await saveMemberAction({ memberId: null, member: MEMBER });

    expect(result.ok ? null : result.error.code).toBe("forbidden");
    expect(mocks.createMember).not.toHaveBeenCalled();
  });
});

describe("findMemberDuplicatesAction", () => {
  it("should look up duplicates without refreshing any page", async () => {
    mocks.findMemberDuplicates.mockResolvedValue({ ok: true, data: [] });

    await expect(
      findMemberDuplicatesAction({
        firstName: "Abena",
        lastName: "Quaye",
        dateOfBirth: null,
        phone: "024 000 0901",
        excludeMemberId: null,
      }),
    ).resolves.toEqual({ ok: true, data: [] });
    expect(mocks.findMemberDuplicates).toHaveBeenCalledWith(
      CLIENT,
      expect.objectContaining({ phone: "+233240000901" }),
    );
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});

describe("archiveMemberAction", () => {
  it("should archive with the trimmed reason for a secretary", async () => {
    mocks.archiveMember.mockResolvedValue(DONE);

    await expect(
      archiveMemberAction({ memberId: FAKE_MEMBER_ID, reason: " Moved away " }),
    ).resolves.toEqual(DONE);
    expect(mocks.archiveMember).toHaveBeenCalledWith(CLIENT, FAKE_MEMBER_ID, "Moved away");
  });

  it("should refuse an empty reason", async () => {
    const result = await archiveMemberAction({ memberId: FAKE_MEMBER_ID, reason: "  " });

    expect(result.ok).toBe(false);
    expect(mocks.archiveMember).not.toHaveBeenCalled();
  });
});

describe("restoreMemberAction", () => {
  it("should restore for a super admin", async () => {
    signInAs(["super_admin"]);
    mocks.restoreMember.mockResolvedValue(DONE);

    await expect(restoreMemberAction({ memberId: FAKE_MEMBER_ID })).resolves.toEqual(DONE);
  });

  it("should refuse a secretary", async () => {
    const result = await restoreMemberAction({ memberId: FAKE_MEMBER_ID });

    expect(result.ok ? null : result.error.message).toBe(FORBIDDEN_MESSAGE);
    expect(mocks.restoreMember).not.toHaveBeenCalled();
  });
});
