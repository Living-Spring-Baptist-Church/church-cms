import { beforeEach, describe, expect, it, vi } from "vitest";

import { createAppError } from "@core/errors/app-error";
import { buildMemberProfileExtras, FAKE_MEMBER_ID } from "@test/member-profile-fakes";

import {
  createMemberPhotoUrl,
  fetchMemberActivity,
  fetchMemberMedicalNotes,
  fetchMemberPastoralNotes,
  fetchMemberProfileExtras,
  fetchMemberStaffAccount,
  loadMemberProfileTabContent,
} from "./member-profile-tabs.service";

const mocks = vi.hoisted(() => ({
  runQuery: vi.fn(),
  error: vi.fn(),
  loadMemberFollowUps: vi.fn(),
}));

vi.mock("@config/graphql-client", () => ({ runQuery: mocks.runQuery }));
vi.mock("@config/logger", () => ({ logger: { error: mocks.error } }));
vi.mock("@core/services/visitors/visitors.service", () => ({
  loadMemberFollowUps: mocks.loadMemberFollowUps,
}));

const CLIENT = {} as never;
const FAILED = { ok: false, error: createAppError("network", "offline") };
const EMPTY_PAGE = { pageInfo: { hasNextPage: false, endCursor: null }, edges: [] };
const STORAGE = {
  upload: vi.fn(),
  remove: vi.fn(),
  createSignedUrl: vi.fn(),
};
const READ = { memberId: FAKE_MEMBER_ID, after: null };

beforeEach(() => {
  vi.clearAllMocks();
});

describe("fetchMemberProfileExtras", () => {
  it("should map the member's extra details", async () => {
    const extras = buildMemberProfileExtras();
    mocks.runQuery.mockResolvedValue({
      ok: true,
      data: { membersCollection: { edges: [{ node: { id: FAKE_MEMBER_ID, ...extras } }] } },
    });

    await expect(fetchMemberProfileExtras(CLIENT, FAKE_MEMBER_ID)).resolves.toEqual({
      ok: true,
      data: extras,
    });
  });

  it("should give null when RLS hides the member", async () => {
    mocks.runQuery.mockResolvedValue({ ok: true, data: { membersCollection: { edges: [] } } });

    await expect(fetchMemberProfileExtras(CLIENT, FAKE_MEMBER_ID)).resolves.toEqual({
      ok: true,
      data: null,
    });
  });

  it("should log and return a failure", async () => {
    mocks.runQuery.mockResolvedValue(FAILED);

    await expect(fetchMemberProfileExtras(CLIENT, FAKE_MEMBER_ID)).resolves.toEqual(FAILED);
    expect(mocks.error).toHaveBeenCalledOnce();
  });
});

describe("fetchMemberMedicalNotes", () => {
  it("should return the notes or null when there are none", async () => {
    const notes = {
      id: "m1",
      allergies: "Peanuts",
      medicalNotes: null,
      updatedAt: "2026-12-01T10:00:00Z",
    };
    mocks.runQuery.mockResolvedValueOnce({
      ok: true,
      data: { memberMedicalNotesCollection: { edges: [{ node: notes }] } },
    });
    mocks.runQuery.mockResolvedValueOnce({
      ok: true,
      data: { memberMedicalNotesCollection: { edges: [] } },
    });

    await expect(fetchMemberMedicalNotes(CLIENT, FAKE_MEMBER_ID)).resolves.toEqual({
      ok: true,
      data: notes,
    });
    await expect(fetchMemberMedicalNotes(CLIENT, FAKE_MEMBER_ID)).resolves.toEqual({
      ok: true,
      data: null,
    });
  });

  it("should return a failure", async () => {
    mocks.runQuery.mockResolvedValue(FAILED);

    await expect(fetchMemberMedicalNotes(CLIENT, FAKE_MEMBER_ID)).resolves.toEqual(FAILED);
  });
});

describe("fetchMemberPastoralNotes and fetchMemberActivity", () => {
  it("should read a page after the cursor", async () => {
    mocks.runQuery.mockResolvedValue({
      ok: true,
      data: { memberPastoralNotesCollection: EMPTY_PAGE },
    });

    await expect(
      fetchMemberPastoralNotes(CLIENT, { memberId: FAKE_MEMBER_ID, after: "c1" }),
    ).resolves.toEqual({
      ok: true,
      data: { entries: [], nextCursor: null },
    });
    expect(mocks.runQuery.mock.calls[0]?.[0]).toMatchObject({
      variables: { memberId: FAKE_MEMBER_ID, first: 10, after: "c1" },
    });
  });

  it("should read the newest activity", async () => {
    mocks.runQuery.mockResolvedValue({ ok: true, data: { listMemberActivity: EMPTY_PAGE } });

    await expect(fetchMemberActivity(CLIENT, READ)).resolves.toEqual({
      ok: true,
      data: { entries: [], nextCursor: null },
    });
    expect(mocks.runQuery.mock.calls[0]?.[0]).toMatchObject({
      variables: { first: 20, after: null },
    });
  });

  it("should return failures", async () => {
    mocks.runQuery.mockResolvedValue(FAILED);

    await expect(fetchMemberPastoralNotes(CLIENT, READ)).resolves.toEqual(FAILED);
    await expect(fetchMemberActivity(CLIENT, READ)).resolves.toEqual(FAILED);
  });
});

describe("fetchMemberStaffAccount", () => {
  it("should map the linked staff account, or null when there is none", async () => {
    mocks.runQuery.mockResolvedValueOnce({
      ok: true,
      data: {
        staffCollection: {
          edges: [
            {
              node: {
                id: "s1",
                fullName: "Abena Quaye",
                isActive: true,
                email: "abena@example.org",
                lastSignInAt: null,
                staffRolesCollection: { edges: [] },
              },
            },
          ],
        },
      },
    });
    mocks.runQuery.mockResolvedValueOnce({ ok: true, data: { staffCollection: { edges: [] } } });

    const account = await fetchMemberStaffAccount(CLIENT, FAKE_MEMBER_ID);
    expect(account.ok && account.data?.fullName).toBe("Abena Quaye");
    await expect(fetchMemberStaffAccount(CLIENT, FAKE_MEMBER_ID)).resolves.toEqual({
      ok: true,
      data: null,
    });
  });

  it("should return a failure", async () => {
    mocks.runQuery.mockResolvedValue(FAILED);

    await expect(fetchMemberStaffAccount(CLIENT, FAKE_MEMBER_ID)).resolves.toEqual(FAILED);
  });
});

describe("createMemberPhotoUrl", () => {
  it("should be null without a photo", async () => {
    await expect(createMemberPhotoUrl(STORAGE, null)).resolves.toBeNull();
    expect(STORAGE.createSignedUrl).not.toHaveBeenCalled();
  });

  it("should sign the photo for ten minutes", async () => {
    STORAGE.createSignedUrl.mockResolvedValue({ ok: true, data: "https://signed" });

    await expect(createMemberPhotoUrl(STORAGE, "m/a.png")).resolves.toBe("https://signed");
    expect(STORAGE.createSignedUrl).toHaveBeenCalledWith(
      { bucket: "member-photos", path: "m/a.png" },
      600,
    );
  });

  it("should show no photo and log when signing fails", async () => {
    STORAGE.createSignedUrl.mockResolvedValue(FAILED);

    await expect(createMemberPhotoUrl(STORAGE, "m/a.png")).resolves.toBeNull();
    expect(mocks.error).toHaveBeenCalledOnce();
  });
});

describe("loadMemberProfileTabContent", () => {
  const base = {
    client: CLIENT,
    storage: STORAGE,
    memberId: FAKE_MEMBER_ID,
    after: null,
    photoPath: null,
    followUpsToday: null,
    staffAccount: null,
  };

  it("should read nothing extra for plain tabs", async () => {
    await expect(loadMemberProfileTabContent({ ...base, tab: "contact" })).resolves.toEqual({
      tab: "contact",
    });
    await expect(loadMemberProfileTabContent({ ...base, tab: "overview" })).resolves.toEqual({
      tab: "overview",
      photoUrl: null,
    });
    await expect(loadMemberProfileTabContent({ ...base, tab: "account" })).resolves.toEqual({
      tab: "account",
      staffAccount: null,
    });
    expect(mocks.runQuery).not.toHaveBeenCalled();
  });

  it("should read follow-ups on Church life only for visitor care roles", async () => {
    mocks.loadMemberFollowUps.mockResolvedValue({
      followUps: { ok: true, data: [] },
      assignees: null,
    });

    await expect(loadMemberProfileTabContent({ ...base, tab: "church" })).resolves.toEqual({
      tab: "church",
      followUps: null,
    });
    const church = await loadMemberProfileTabContent({
      ...base,
      tab: "church",
      followUpsToday: "2026-12-16",
    });
    expect(church).toMatchObject({ tab: "church", followUps: { assignees: null } });
    expect(mocks.loadMemberFollowUps).toHaveBeenCalledWith(CLIENT, FAKE_MEMBER_ID, "2026-12-16");
  });

  it("should read the restricted tab's own data", async () => {
    mocks.runQuery.mockResolvedValue(FAILED);

    await expect(loadMemberProfileTabContent({ ...base, tab: "medical" })).resolves.toEqual({
      tab: "medical",
      medicalNotes: FAILED,
    });
    await expect(loadMemberProfileTabContent({ ...base, tab: "pastoral" })).resolves.toEqual({
      tab: "pastoral",
      pastoralNotes: FAILED,
    });
    await expect(loadMemberProfileTabContent({ ...base, tab: "activity" })).resolves.toEqual({
      tab: "activity",
      activity: FAILED,
    });
  });
});
