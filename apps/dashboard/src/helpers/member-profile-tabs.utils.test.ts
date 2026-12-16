import { describe, expect, it } from "vitest";

import { buildMemberProfileExtras, FAKE_MEMBER_ID } from "@test/member-profile-fakes";

import {
  buildMemberDetailsEditHref,
  buildMemberProfileTabHref,
  describeMemberActivity,
  parseMemberProfileTab,
  toMemberActivityPage,
  toMemberProfileDetailsDefaults,
  toMemberProfileExtras,
  toPastoralNotesPage,
  visibleMemberProfileTabs,
} from "./member-profile-tabs.utils";

const PROFILE_PATH = `/members/${FAKE_MEMBER_ID}`;

function tabIdsFor(
  roles: Parameters<typeof visibleMemberProfileTabs>[0]["roles"],
  overrides: { isInChildrensMinistry?: boolean; hasStaffAccount?: boolean } = {},
) {
  return visibleMemberProfileTabs({
    roles,
    isInChildrensMinistry: false,
    hasStaffAccount: false,
    ...overrides,
  }).map((tab) => tab.id);
}

describe("visibleMemberProfileTabs", () => {
  it("should give the secretary Activity but not Medical, Pastoral, Giving or Account", () => {
    expect(tabIdsFor(["secretary"])).toEqual([
      "overview",
      "contact",
      "church",
      "attendance",
      "activity",
    ]);
  });

  it("should give the pastor Pastoral notes and Giving but not Activity or Medical", () => {
    expect(tabIdsFor(["pastor"])).toEqual([
      "overview",
      "contact",
      "church",
      "attendance",
      "pastoral",
      "giving",
    ]);
  });

  it("should give the super admin Medical, Activity and, for a staff member, Account", () => {
    expect(tabIdsFor(["super_admin"], { hasStaffAccount: true })).toEqual([
      "overview",
      "contact",
      "church",
      "attendance",
      "medical",
      "activity",
      "account",
    ]);
    expect(tabIdsFor(["super_admin"])).not.toContain("account");
  });

  it("should give a department head Medical only for a child of a children's ministry", () => {
    expect(tabIdsFor(["department_head"])).not.toContain("medical");
    expect(tabIdsFor(["department_head"], { isInChildrensMinistry: true })).toContain("medical");
  });

  it("should give an usher nothing", () => {
    expect(tabIdsFor(["usher"])).toEqual([]);
  });
});

describe("parseMemberProfileTab", () => {
  const tabs = visibleMemberProfileTabs({
    roles: ["secretary"],
    isInChildrensMinistry: false,
    hasStaffAccount: false,
  });

  it("should open a visible tab named in the URL", () => {
    expect(parseMemberProfileTab("activity", tabs)).toBe("activity");
  });

  it("should open the first tab for a hidden, unknown or missing tab", () => {
    expect(parseMemberProfileTab("medical", tabs)).toBe("overview");
    expect(parseMemberProfileTab("nonsense", tabs)).toBe("overview");
    expect(parseMemberProfileTab(null, tabs)).toBe("overview");
  });

  it("should fall back to Overview when no tab is visible", () => {
    expect(parseMemberProfileTab("activity", [])).toBe("overview");
  });
});

describe("buildMemberProfileTabHref", () => {
  it("should leave Overview without a query", () => {
    expect(buildMemberProfileTabHref(FAKE_MEMBER_ID, "overview")).toBe(PROFILE_PATH);
  });

  it("should name the tab and the cursor", () => {
    expect(buildMemberProfileTabHref(FAKE_MEMBER_ID, "activity", "abc=")).toBe(
      `${PROFILE_PATH}?tab=activity&after=abc%3D`,
    );
  });

  it("should build the details edit page", () => {
    expect(buildMemberDetailsEditHref(FAKE_MEMBER_ID)).toBe(`${PROFILE_PATH}/edit/details`);
  });
});

describe("toMemberProfileExtras", () => {
  it("should drop null titles and keep the rest", () => {
    const extras = buildMemberProfileExtras();

    expect(
      toMemberProfileExtras({ id: FAKE_MEMBER_ID, ...extras, leadershipTitles: ["Deacon", null] }),
    ).toEqual({ ...extras, leadershipTitles: ["Deacon"] });
    expect(
      toMemberProfileExtras({ id: FAKE_MEMBER_ID, ...extras, leadershipTitles: null })
        .leadershipTitles,
    ).toEqual([]);
  });
});

describe("toMemberProfileDetailsDefaults", () => {
  it("should start from the saved values with one title per line", () => {
    const defaults = toMemberProfileDetailsDefaults(buildMemberProfileExtras());

    expect(defaults.preferredName).toBe("Maame Abena");
    expect(defaults.preferredContactMethod).toBe("whatsapp");
    expect(defaults.leadershipTitles).toBe("Deaconess\nChoir leader");
  });

  it("should start blank when nothing could load", () => {
    const defaults = toMemberProfileDetailsDefaults(null);

    expect(defaults.marriedOn).toBe("");
    expect(defaults.leadershipTitles).toBe("");
  });
});

describe("toPastoralNotesPage", () => {
  it("should map notes and give the next cursor only when there is a next page", () => {
    const connection = {
      pageInfo: { hasNextPage: true, endCursor: "c2" },
      edges: [
        {
          node: {
            id: "n1",
            body: "Prayed together",
            createdAt: "2026-12-01T10:00:00Z",
            author: { id: "s1", fullName: "Pastor Demo" },
          },
        },
        { node: { id: "n2", body: "Called", createdAt: "2026-11-01T10:00:00Z", author: null } },
      ],
    };

    expect(toPastoralNotesPage(connection)).toEqual({
      entries: [
        {
          id: "n1",
          body: "Prayed together",
          createdAt: "2026-12-01T10:00:00Z",
          authorName: "Pastor Demo",
        },
        { id: "n2", body: "Called", createdAt: "2026-11-01T10:00:00Z", authorName: null },
      ],
      nextCursor: "c2",
    });
    expect(
      toPastoralNotesPage({ ...connection, pageInfo: { hasNextPage: false, endCursor: "c2" } })
        .nextCursor,
    ).toBeNull();
  });
});

describe("toMemberActivityPage", () => {
  it("should be empty when the API gives nothing", () => {
    expect(toMemberActivityPage(null)).toEqual({ entries: [], nextCursor: null });
  });

  it("should skip rows without an id or time and drop null field names", () => {
    const page = toMemberActivityPage({
      pageInfo: { hasNextPage: false, endCursor: null },
      edges: [
        {
          node: {
            id: "7",
            action: "UPDATE",
            actorName: "Sec Demo",
            occurredAt: "2026-12-02T09:00:00Z",
            changedFields: ["phone", null],
          },
        },
        {
          node: {
            id: null,
            action: "UPDATE",
            actorName: null,
            occurredAt: "2026-12-02T09:00:00Z",
            changedFields: null,
          },
        },
        { node: { id: "8", action: null, actorName: null, occurredAt: null, changedFields: null } },
        {
          node: {
            id: "9",
            action: null,
            actorName: null,
            occurredAt: "2026-12-03T09:00:00Z",
            changedFields: null,
          },
        },
      ],
    });

    expect(page.entries).toEqual([
      {
        id: "7",
        action: "UPDATE",
        actorName: "Sec Demo",
        occurredAt: "2026-12-02T09:00:00Z",
        changedFields: ["phone"],
      },
      {
        id: "9",
        action: "",
        actorName: null,
        occurredAt: "2026-12-03T09:00:00Z",
        changedFields: [],
      },
    ]);
  });
});

describe("describeMemberActivity", () => {
  const entry = { id: "1", actorName: null, occurredAt: "2026-12-02T09:00:00Z" };

  it.each([
    [{ action: "INSERT", changedFields: [] }, "Record created"],
    [{ action: "DELETE", changedFields: [] }, "Record deleted"],
    [{ action: "UPDATE", changedFields: [] }, "Saved with no changes"],
    [
      { action: "UPDATE", changedFields: ["phone", "baptised_on", "new_column"] },
      "Changed phone, baptism date, new column",
    ],
  ])("should describe %o", (change, sentence) => {
    expect(describeMemberActivity({ ...entry, ...change })).toBe(sentence);
  });
});
