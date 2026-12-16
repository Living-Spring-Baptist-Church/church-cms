import { beforeEach, describe, expect, it, vi } from "vitest";

import { createAppError } from "@core/errors/app-error";
import {
  buildMemberProfile,
  buildMemberProfileExtras,
  FAKE_MEMBER_ID,
} from "@test/member-profile-fakes";

import {
  loadMemberProfilePage,
  type MemberProfilePageRequest,
} from "./member-profile-page.service";

const mocks = vi.hoisted(() => ({
  fetchMemberProfile: vi.fn(),
  fetchMemberProfileExtras: vi.fn(),
  fetchMemberStaffAccount: vi.fn(),
  loadMemberProfileTabContent: vi.fn(),
}));

vi.mock("@core/services/members/member-profile.service", () => ({
  fetchMemberProfile: mocks.fetchMemberProfile,
}));
vi.mock("@core/services/members/member-profile-tabs.service", () => ({
  fetchMemberProfileExtras: mocks.fetchMemberProfileExtras,
  fetchMemberStaffAccount: mocks.fetchMemberStaffAccount,
  loadMemberProfileTabContent: mocks.loadMemberProfileTabContent,
}));

const FAILED = { ok: false, error: createAppError("network", "offline") };
const STAFF_ACCOUNT = {
  id: "s1",
  fullName: "Abena Quaye",
  email: null,
  status: "active",
  lastSignInAt: null,
  roles: [],
};

function request(overrides: Partial<MemberProfilePageRequest> = {}): MemberProfilePageRequest {
  return {
    client: {} as never,
    storage: {} as never,
    roles: ["secretary"],
    memberId: FAKE_MEMBER_ID,
    requestedTab: null,
    requestedCursor: null,
    today: "2026-12-16",
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchMemberProfile.mockResolvedValue({ ok: true, data: buildMemberProfile() });
  mocks.fetchMemberProfileExtras.mockResolvedValue({ ok: true, data: buildMemberProfileExtras() });
  mocks.fetchMemberStaffAccount.mockResolvedValue({ ok: true, data: STAFF_ACCOUNT });
  mocks.loadMemberProfileTabContent.mockImplementation(({ tab }: { tab: string }) =>
    Promise.resolve({ tab }),
  );
});

describe("loadMemberProfilePage", () => {
  it("should open the requested tab with its cursor and the secretary's permissions", async () => {
    const page = await loadMemberProfilePage(
      request({ requestedTab: "activity", requestedCursor: "c1" }),
    );

    expect(page.ok && page.data?.selectedTab).toBe("activity");
    expect(page.ok && page.data?.after).toBe("c1");
    expect(page.ok && page.data?.permissions).toEqual({
      canWriteDetails: true,
      canWriteMedicalNotes: false,
      canAddPastoralNotes: false,
    });
    expect(mocks.fetchMemberStaffAccount).not.toHaveBeenCalled();
    expect(mocks.loadMemberProfileTabContent).toHaveBeenCalledWith(
      expect.objectContaining({ tab: "activity", after: "c1", followUpsToday: "2026-12-16" }),
    );
  });

  it("should ignore the cursor on a tab without pages and a tab the role cannot use", async () => {
    const page = await loadMemberProfilePage(
      request({ requestedTab: "medical", requestedCursor: "c1" }),
    );

    expect(page.ok && page.data?.selectedTab).toBe("overview");
    expect(page.ok && page.data?.after).toBeNull();
  });

  it("should give the super admin Account when the member is staff, and Medical", async () => {
    const page = await loadMemberProfilePage(
      request({ roles: ["super_admin"], requestedTab: "account" }),
    );

    expect(page.ok && page.data?.tabs.map((tab) => tab.id)).toContain("account");
    expect(page.ok && page.data?.permissions.canWriteMedicalNotes).toBe(true);
    expect(mocks.loadMemberProfileTabContent).toHaveBeenCalledWith(
      expect.objectContaining({ tab: "account", staffAccount: STAFF_ACCOUNT }),
    );
  });

  it("should hide Account when the staff lookup fails", async () => {
    mocks.fetchMemberStaffAccount.mockResolvedValue(FAILED);

    const page = await loadMemberProfilePage(request({ roles: ["super_admin"] }));

    expect(page.ok && page.data?.tabs.map((tab) => tab.id)).not.toContain("account");
  });

  it("should give the pastor no follow-up day only when not visitor care, and the pastoral permission", async () => {
    const page = await loadMemberProfilePage(
      request({ roles: ["area_leader"], requestedTab: "church" }),
    );

    expect(mocks.loadMemberProfileTabContent).toHaveBeenCalledWith(
      expect.objectContaining({ followUpsToday: null }),
    );
    expect(page.ok && page.data?.permissions.canAddPastoralNotes).toBe(false);
    const pastorPage = await loadMemberProfilePage(request({ roles: ["pastor"] }));
    expect(pastorPage.ok && pastorPage.data?.permissions.canAddPastoralNotes).toBe(true);
  });

  it("should keep going without the extra details when they fail", async () => {
    mocks.fetchMemberProfileExtras.mockResolvedValue(FAILED);

    const page = await loadMemberProfilePage(request());

    expect(page.ok && page.data?.extras).toBeNull();
    expect(mocks.loadMemberProfileTabContent).toHaveBeenCalledWith(
      expect.objectContaining({ photoPath: null }),
    );
  });

  it("should give null for a hidden member and pass a failed profile on", async () => {
    mocks.fetchMemberProfile.mockResolvedValueOnce({ ok: true, data: null });
    await expect(loadMemberProfilePage(request())).resolves.toEqual({ ok: true, data: null });

    mocks.fetchMemberProfile.mockResolvedValueOnce(FAILED);
    await expect(loadMemberProfilePage(request())).resolves.toEqual(FAILED);
    expect(mocks.loadMemberProfileTabContent).not.toHaveBeenCalled();
  });
});
