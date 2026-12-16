import {
  ArchiveMemberDocument,
  CreateMemberDocument,
  RestoreMemberDocument,
  SetMemberDepartmentsDocument,
  UpdateMemberDocument,
} from "@lbc/db/dashboard";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createAppError } from "@core/errors/app-error";
import {
  buildMemberFormValues,
  FAKE_DEPARTMENT_ID,
  FAKE_MEMBER_ID,
} from "@test/member-profile-fakes";

import {
  archiveMember,
  createMember,
  restoreMember,
  setMemberDepartments,
  updateMember,
} from "./member-write.service";

const mocks = vi.hoisted(() => ({ runMutation: vi.fn() }));

vi.mock("@config/graphql-client", () => ({ runMutation: mocks.runMutation }));

const CLIENT = {} as never;
const FORBIDDEN = { ok: false, error: createAppError("forbidden", "AUTH_FORBIDDEN") };

function saved(field: string) {
  return { ok: true, data: { [field]: { id: FAKE_MEMBER_ID } } };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("createMember", () => {
  it("should create with every field and return the new id", async () => {
    mocks.runMutation.mockResolvedValue(saved("createMember"));

    await expect(createMember(CLIENT, buildMemberFormValues())).resolves.toEqual({
      ok: true,
      data: FAKE_MEMBER_ID,
    });
    expect(mocks.runMutation).toHaveBeenCalledWith(
      expect.objectContaining({
        document: CreateMemberDocument,
        variables: expect.objectContaining({ firstName: "Abena", consentGiven: true }) as unknown,
      }),
    );
  });

  it("should treat a null row as a server fault and pass failures on", async () => {
    mocks.runMutation.mockResolvedValueOnce({ ok: true, data: { createMember: null } });
    const nullResult = await createMember(CLIENT, buildMemberFormValues());
    expect(nullResult.ok ? null : nullResult.error.code).toBe("server");

    mocks.runMutation.mockResolvedValueOnce(FORBIDDEN);
    await expect(createMember(CLIENT, buildMemberFormValues())).resolves.toBe(FORBIDDEN);
  });
});

describe("updateMember", () => {
  it("should update the member by id with every field", async () => {
    mocks.runMutation.mockResolvedValue(saved("updateMember"));

    await expect(updateMember(CLIENT, FAKE_MEMBER_ID, buildMemberFormValues())).resolves.toEqual({
      ok: true,
      data: FAKE_MEMBER_ID,
    });
    expect(mocks.runMutation).toHaveBeenCalledWith(
      expect.objectContaining({
        document: UpdateMemberDocument,
        variables: expect.objectContaining({ memberId: FAKE_MEMBER_ID }) as unknown,
      }),
    );
  });

  it("should pass a failure on", async () => {
    mocks.runMutation.mockResolvedValue(FORBIDDEN);

    await expect(updateMember(CLIENT, FAKE_MEMBER_ID, buildMemberFormValues())).resolves.toBe(
      FORBIDDEN,
    );
  });
});

describe("setMemberDepartments", () => {
  it("should set exactly the given departments", async () => {
    mocks.runMutation.mockResolvedValue(saved("setMemberDepartments"));

    await expect(
      setMemberDepartments(CLIENT, FAKE_MEMBER_ID, [FAKE_DEPARTMENT_ID]),
    ).resolves.toEqual({ ok: true, data: undefined });
    expect(mocks.runMutation).toHaveBeenCalledWith(
      expect.objectContaining({
        document: SetMemberDepartmentsDocument,
        variables: { memberId: FAKE_MEMBER_ID, departmentIds: [FAKE_DEPARTMENT_ID] },
      }),
    );
  });

  it("should pass a refusal on, such as removing a child from a children's ministry", async () => {
    mocks.runMutation.mockResolvedValue(FORBIDDEN);

    await expect(setMemberDepartments(CLIENT, FAKE_MEMBER_ID, [])).resolves.toBe(FORBIDDEN);
  });
});

describe("archiveMember and restoreMember", () => {
  it("should archive with the reason", async () => {
    mocks.runMutation.mockResolvedValue(saved("archiveMember"));

    await expect(archiveMember(CLIENT, FAKE_MEMBER_ID, "Moved away")).resolves.toEqual({
      ok: true,
      data: undefined,
    });
    expect(mocks.runMutation).toHaveBeenCalledWith(
      expect.objectContaining({
        document: ArchiveMemberDocument,
        variables: { memberId: FAKE_MEMBER_ID, reason: "Moved away" },
      }),
    );
  });

  it("should restore, and pass a refusal on", async () => {
    mocks.runMutation.mockResolvedValueOnce(saved("restoreMember"));
    await expect(restoreMember(CLIENT, FAKE_MEMBER_ID)).resolves.toEqual({
      ok: true,
      data: undefined,
    });
    expect(mocks.runMutation).toHaveBeenCalledWith(
      expect.objectContaining({ document: RestoreMemberDocument }),
    );

    mocks.runMutation.mockResolvedValueOnce(FORBIDDEN);
    await expect(restoreMember(CLIENT, FAKE_MEMBER_ID)).resolves.toBe(FORBIDDEN);
  });
});
