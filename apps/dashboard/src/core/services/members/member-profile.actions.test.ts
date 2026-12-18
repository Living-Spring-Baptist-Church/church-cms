import { beforeEach, describe, expect, it, vi } from "vitest";

import { createAppError } from "@core/errors/app-error";
import { FAKE_MEMBER_ID } from "@test/member-profile-fakes";

import {
  addMemberPastoralNoteAction,
  removeMemberPhotoAction,
  saveMemberMedicalNotesAction,
  saveMemberProfileDetailsAction,
  uploadMemberPhotoAction,
} from "./member-profile.actions";

const mocks = vi.hoisted(() => ({
  requireStaff: vi.fn(),
  revalidatePath: vi.fn(),
  updateMemberProfileDetails: vi.fn(),
  saveMemberMedicalNotes: vi.fn(),
  addMemberPastoralNote: vi.fn(),
  replaceMemberPhoto: vi.fn(),
  removeMemberPhoto: vi.fn(),
  fetchMemberProfileExtras: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@config/logger", () => ({ logger: { warn: vi.fn(), error: vi.fn() } }));
vi.mock("@core/auth/session", () => ({ requireStaff: mocks.requireStaff }));
vi.mock("@core/auth/request-context", () => ({ readRequestId: () => Promise.resolve("req-9") }));
vi.mock("@core/services/members/member-profile-write.service", () => ({
  updateMemberProfileDetails: mocks.updateMemberProfileDetails,
  saveMemberMedicalNotes: mocks.saveMemberMedicalNotes,
  addMemberPastoralNote: mocks.addMemberPastoralNote,
  replaceMemberPhoto: mocks.replaceMemberPhoto,
  removeMemberPhoto: mocks.removeMemberPhoto,
}));
vi.mock("@core/services/members/member-profile-tabs.service", () => ({
  fetchMemberProfileExtras: mocks.fetchMemberProfileExtras,
}));

const CLIENT = { name: "client" };
const STORAGE = { name: "storage" };
const DONE = { ok: true, data: undefined };
const FAILED = { ok: false, error: createAppError("network", "offline") };
const OLD_PATH = `${FAKE_MEMBER_ID}/old.png`;

function signInAs(roles: readonly string[]) {
  mocks.requireStaff.mockResolvedValue({ profile: { roles }, client: CLIENT, storage: STORAGE });
}

function photoForm(photo: File | null = new File(["png"], "me.png", { type: "image/png" })) {
  const formData = new FormData();
  formData.set("memberId", FAKE_MEMBER_ID);
  if (photo !== null) {
    formData.set("photo", photo);
  }
  return formData;
}

beforeEach(() => {
  vi.clearAllMocks();
  signInAs(["secretary"]);
  mocks.fetchMemberProfileExtras.mockResolvedValue({ ok: true, data: { photoPath: OLD_PATH } });
  [
    mocks.updateMemberProfileDetails,
    mocks.saveMemberMedicalNotes,
    mocks.addMemberPastoralNote,
    mocks.replaceMemberPhoto,
    mocks.removeMemberPhoto,
  ].forEach((mock) => mock.mockResolvedValue(DONE));
});

describe("saveMemberProfileDetailsAction", () => {
  it("should refuse details with fields missing", async () => {
    const result = await saveMemberProfileDetailsAction({
      memberId: FAKE_MEMBER_ID,
      details: { preferredName: "Maame", leadershipTitles: "Deacon" } as never,
    });

    expect(result.ok).toBe(false);
    expect(mocks.updateMemberProfileDetails).not.toHaveBeenCalled();
  });

  it("should save every field", async () => {
    const details = {
      preferredName: "Maame",
      secondPhone: "",
      preferredContactMethod: "sms",
      occupation: "",
      employer: "",
      nationality: "",
      primaryLanguage: "",
      emergencyContactName: "",
      emergencyContactRelationship: "",
      emergencyContactPhone: "",
      marriedOn: "",
      savedOn: "",
      baptisedOn: "",
      baptismPlace: "",
      howJoined: "",
      leadershipTitles: "Deacon",
    };

    await expect(
      saveMemberProfileDetailsAction({ memberId: FAKE_MEMBER_ID, details }),
    ).resolves.toEqual(DONE);
    expect(mocks.updateMemberProfileDetails).toHaveBeenCalledWith(
      CLIENT,
      FAKE_MEMBER_ID,
      expect.objectContaining({ preferredName: "Maame", leadershipTitles: ["Deacon"] }),
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/members", "layout");
  });

  it("should refuse the pastor before calling the database", async () => {
    signInAs(["pastor"]);

    const result = await saveMemberProfileDetailsAction({
      memberId: FAKE_MEMBER_ID,
      details: {} as never,
    });

    expect(result.ok).toBe(false);
    expect(mocks.updateMemberProfileDetails).not.toHaveBeenCalled();
  });
});

describe("saveMemberMedicalNotesAction", () => {
  const input = { memberId: FAKE_MEMBER_ID, notes: { allergies: "Peanuts", medicalNotes: "" } };

  it("should save for the super admin", async () => {
    signInAs(["super_admin"]);

    await expect(saveMemberMedicalNotesAction(input)).resolves.toEqual(DONE);
    expect(mocks.saveMemberMedicalNotes).toHaveBeenCalledWith(CLIENT, FAKE_MEMBER_ID, {
      allergies: "Peanuts",
      medicalNotes: null,
    });
  });

  it("should refuse the secretary", async () => {
    const result = await saveMemberMedicalNotesAction(input);

    expect(result.ok ? null : result.error.code).toBe("forbidden");
    expect(mocks.saveMemberMedicalNotes).not.toHaveBeenCalled();
  });
});

describe("addMemberPastoralNoteAction", () => {
  const input = { memberId: FAKE_MEMBER_ID, note: { body: " Visited " } };

  it("should add the trimmed note for the pastor", async () => {
    signInAs(["pastor"]);

    await expect(addMemberPastoralNoteAction(input)).resolves.toEqual(DONE);
    expect(mocks.addMemberPastoralNote).toHaveBeenCalledWith(CLIENT, FAKE_MEMBER_ID, "Visited");
  });

  it("should refuse the super admin", async () => {
    signInAs(["super_admin"]);

    const result = await addMemberPastoralNoteAction(input);

    expect(result.ok ? null : result.error.code).toBe("forbidden");
  });
});

describe("uploadMemberPhotoAction", () => {
  it("should replace the current photo", async () => {
    await expect(uploadMemberPhotoAction(photoForm())).resolves.toEqual(DONE);
    expect(mocks.replaceMemberPhoto).toHaveBeenCalledWith(
      { client: CLIENT, storage: STORAGE },
      expect.objectContaining({ memberId: FAKE_MEMBER_ID, oldPath: OLD_PATH }),
    );
  });

  it("should replace with no old photo when the member has none", async () => {
    mocks.fetchMemberProfileExtras.mockResolvedValue({ ok: true, data: null });

    await uploadMemberPhotoAction(photoForm());

    expect(mocks.replaceMemberPhoto).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ oldPath: null }),
    );
  });

  it("should refuse a missing file or a wrong type", async () => {
    expect((await uploadMemberPhotoAction(photoForm(null))).ok).toBe(false);
    expect(
      (await uploadMemberPhotoAction(photoForm(new File(["x"], "a.gif", { type: "image/gif" }))))
        .ok,
    ).toBe(false);
    expect(mocks.replaceMemberPhoto).not.toHaveBeenCalled();
  });

  it("should fail when the current photo cannot be read", async () => {
    mocks.fetchMemberProfileExtras.mockResolvedValue(FAILED);

    const result = await uploadMemberPhotoAction(photoForm());

    expect(result.ok).toBe(false);
    expect(mocks.replaceMemberPhoto).not.toHaveBeenCalled();
  });
});

describe("removeMemberPhotoAction", () => {
  it("should remove the current photo", async () => {
    await expect(removeMemberPhotoAction({ memberId: FAKE_MEMBER_ID })).resolves.toEqual(DONE);
    expect(mocks.removeMemberPhoto).toHaveBeenCalledWith(
      { client: CLIENT, storage: STORAGE },
      FAKE_MEMBER_ID,
      OLD_PATH,
    );
  });

  it("should fail when the current photo cannot be read", async () => {
    mocks.fetchMemberProfileExtras.mockResolvedValue(FAILED);

    expect((await removeMemberPhotoAction({ memberId: FAKE_MEMBER_ID })).ok).toBe(false);
    expect(mocks.removeMemberPhoto).not.toHaveBeenCalled();
  });
});
