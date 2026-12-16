import { beforeEach, describe, expect, it, vi } from "vitest";

import { createAppError } from "@core/errors/app-error";
import { FAKE_MEMBER_ID } from "@test/member-profile-fakes";

import {
  addMemberPastoralNote,
  removeMemberPhoto,
  replaceMemberPhoto,
  saveMemberMedicalNotes,
  updateMemberProfileDetails,
} from "./member-profile-write.service";

const mocks = vi.hoisted(() => ({ runMutation: vi.fn(), warn: vi.fn() }));

vi.mock("@config/graphql-client", () => ({ runMutation: mocks.runMutation }));
vi.mock("@config/logger", () => ({ logger: { warn: mocks.warn } }));

const CLIENT = {} as never;
const FORBIDDEN = { ok: false, error: createAppError("forbidden", "AUTH_FORBIDDEN") };
const DONE = { ok: true, data: undefined };
const STORAGE = { upload: vi.fn(), remove: vi.fn(), createSignedUrl: vi.fn() };
const STORE = { client: CLIENT, storage: STORAGE };
const PHOTO = new File(["png"], "me.png", { type: "image/png" });
const NEW_PATH = `${FAKE_MEMBER_ID}/file-1.png`;
const OLD_PATH = `${FAKE_MEMBER_ID}/old.jpg`;

function sentVariables(): Record<string, unknown> {
  const [options] = mocks.runMutation.mock.calls[0] as [{ variables: Record<string, unknown> }];
  return options.variables;
}

function saved(field: string, extra: Record<string, unknown> = {}) {
  return { ok: true, data: { [field]: { id: FAKE_MEMBER_ID, ...extra } } };
}

const DETAILS = {
  preferredName: "Maame",
  secondPhone: null,
  preferredContactMethod: "sms" as const,
  occupation: null,
  employer: null,
  nationality: null,
  primaryLanguage: null,
  emergencyContactName: null,
  emergencyContactRelationship: null,
  emergencyContactPhone: null,
  marriedOn: null,
  savedOn: null,
  baptisedOn: null,
  baptismPlace: null,
  howJoined: null,
  leadershipTitles: [] as string[],
};

beforeEach(() => {
  vi.clearAllMocks();
  STORAGE.upload.mockResolvedValue(DONE);
  STORAGE.remove.mockResolvedValue(DONE);
});

describe("updateMemberProfileDetails", () => {
  it("should send every field, with no titles as null", async () => {
    mocks.runMutation.mockResolvedValue(saved("updateMemberProfileDetails"));

    await expect(updateMemberProfileDetails(CLIENT, FAKE_MEMBER_ID, DETAILS)).resolves.toEqual(
      DONE,
    );
    expect(sentVariables()).toEqual({
      memberId: FAKE_MEMBER_ID,
      ...DETAILS,
      leadershipTitles: null,
    });
  });

  it("should send the titles when there are some", async () => {
    mocks.runMutation.mockResolvedValue(saved("updateMemberProfileDetails"));

    await updateMemberProfileDetails(CLIENT, FAKE_MEMBER_ID, {
      ...DETAILS,
      leadershipTitles: ["Deacon"],
    });

    expect(sentVariables().leadershipTitles).toEqual(["Deacon"]);
  });

  it("should fail when the database refuses or returns nothing", async () => {
    mocks.runMutation.mockResolvedValueOnce(FORBIDDEN);
    mocks.runMutation.mockResolvedValueOnce({
      ok: true,
      data: { updateMemberProfileDetails: null },
    });

    await expect(updateMemberProfileDetails(CLIENT, FAKE_MEMBER_ID, DETAILS)).resolves.toEqual(
      FORBIDDEN,
    );
    const empty = await updateMemberProfileDetails(CLIENT, FAKE_MEMBER_ID, DETAILS);
    expect(empty.ok ? null : empty.error.code).toBe("server");
  });
});

describe("saveMemberMedicalNotes and addMemberPastoralNote", () => {
  it("should save both medical notes", async () => {
    mocks.runMutation.mockResolvedValue(saved("saveMemberMedicalNotes"));

    await expect(
      saveMemberMedicalNotes(CLIENT, FAKE_MEMBER_ID, { allergies: "Peanuts", medicalNotes: null }),
    ).resolves.toEqual(DONE);
    expect(sentVariables()).toEqual({
      memberId: FAKE_MEMBER_ID,
      allergies: "Peanuts",
      medicalNotes: null,
    });
  });

  it("should pass on a refused medical save and a refused note", async () => {
    mocks.runMutation.mockResolvedValue(FORBIDDEN);

    await expect(
      saveMemberMedicalNotes(CLIENT, FAKE_MEMBER_ID, { allergies: null, medicalNotes: null }),
    ).resolves.toEqual(FORBIDDEN);
    await expect(addMemberPastoralNote(CLIENT, FAKE_MEMBER_ID, "Hi")).resolves.toEqual(FORBIDDEN);
  });

  it("should append a pastoral note", async () => {
    mocks.runMutation.mockResolvedValue(saved("addMemberPastoralNote"));

    await expect(addMemberPastoralNote(CLIENT, FAKE_MEMBER_ID, "Visited")).resolves.toEqual(DONE);
    expect(sentVariables()).toEqual({
      memberId: FAKE_MEMBER_ID,
      body: "Visited",
    });
  });
});

describe("replaceMemberPhoto", () => {
  const options = { memberId: FAKE_MEMBER_ID, photo: PHOTO, oldPath: OLD_PATH, fileId: "file-1" };

  it("should upload under the member, save the path, then delete the old photo", async () => {
    mocks.runMutation.mockResolvedValue(saved("setMemberPhoto", { photoPath: NEW_PATH }));

    await expect(replaceMemberPhoto(STORE, options)).resolves.toEqual(DONE);
    expect(STORAGE.upload).toHaveBeenCalledWith({ bucket: "member-photos", path: NEW_PATH }, PHOTO);
    expect(sentVariables()).toEqual({
      memberId: FAKE_MEMBER_ID,
      photoPath: NEW_PATH,
    });
    expect(STORAGE.remove).toHaveBeenCalledWith({ bucket: "member-photos", path: OLD_PATH });
  });

  it("should stop when the upload is refused", async () => {
    STORAGE.upload.mockResolvedValue(FORBIDDEN);

    await expect(replaceMemberPhoto(STORE, options)).resolves.toEqual(FORBIDDEN);
    expect(mocks.runMutation).not.toHaveBeenCalled();
  });

  it("should delete the new file when the path cannot be saved", async () => {
    mocks.runMutation.mockResolvedValue(FORBIDDEN);

    await expect(replaceMemberPhoto(STORE, options)).resolves.toEqual(FORBIDDEN);
    expect(STORAGE.remove).toHaveBeenCalledWith({ bucket: "member-photos", path: NEW_PATH });
  });

  it("should still succeed, with a warning, when the old file cannot be deleted", async () => {
    mocks.runMutation.mockResolvedValue(saved("setMemberPhoto", { photoPath: NEW_PATH }));
    STORAGE.remove.mockResolvedValue(FORBIDDEN);

    await expect(replaceMemberPhoto(STORE, options)).resolves.toEqual(DONE);
    expect(mocks.warn).toHaveBeenCalledOnce();
  });

  it("should not delete anything when there was no old photo", async () => {
    mocks.runMutation.mockResolvedValue(saved("setMemberPhoto", { photoPath: NEW_PATH }));

    await replaceMemberPhoto(STORE, { ...options, oldPath: null });

    expect(STORAGE.remove).not.toHaveBeenCalled();
  });
});

describe("removeMemberPhoto", () => {
  it("should clear the path, then delete the file", async () => {
    mocks.runMutation.mockResolvedValue(saved("setMemberPhoto", { photoPath: null }));

    await expect(removeMemberPhoto(STORE, FAKE_MEMBER_ID, OLD_PATH)).resolves.toEqual(DONE);
    expect(sentVariables()).toEqual({
      memberId: FAKE_MEMBER_ID,
      photoPath: null,
    });
    expect(STORAGE.remove).toHaveBeenCalledWith({ bucket: "member-photos", path: OLD_PATH });
  });

  it("should keep the file when clearing is refused or returns nothing", async () => {
    mocks.runMutation.mockResolvedValueOnce(FORBIDDEN);
    mocks.runMutation.mockResolvedValueOnce({ ok: true, data: { setMemberPhoto: null } });

    await expect(removeMemberPhoto(STORE, FAKE_MEMBER_ID, OLD_PATH)).resolves.toEqual(FORBIDDEN);
    const empty = await removeMemberPhoto(STORE, FAKE_MEMBER_ID, OLD_PATH);
    expect(empty.ok).toBe(false);
    expect(STORAGE.remove).not.toHaveBeenCalled();
  });
});
