import { describe, expect, it } from "vitest";

import {
  buildContentImagePath,
  buildContentListHref,
  contentItemHref,
  describeStaffReference,
  fromDateTimeLocalValue,
  getAffectedPublicPaths,
  getContentDisplayState,
  getContentPermissions,
  isContentItemId,
  parseContentListQuery,
  toContentItemsFilter,
  toDateTimeLocalValue,
} from "./content.utils";

describe("content URL and filter helpers", () => {
  it("should parse valid query params and default unknown values to all", () => {
    expect(
      parseContentListQuery(new URLSearchParams("kind=page&status=draft&after=cur-1")),
    ).toEqual({ kind: "page", status: "draft", after: "cur-1" });
    expect(parseContentListQuery(new URLSearchParams("kind=bogus&status=weird&after=  "))).toEqual({
      kind: "all",
      status: "all",
      after: null,
    });
  });

  it("should build clean list and item hrefs", () => {
    expect(buildContentListHref({ kind: "all", status: "all", after: null })).toBe("/content");
    expect(buildContentListHref({ kind: "quote", status: "published", after: "c1" })).toBe(
      "/content?kind=quote&status=published&after=c1",
    );
    expect(contentItemHref("abc")).toBe("/content/abc");
    expect(isContentItemId("c1000000-0000-4000-8000-000000000001")).toBe(true);
    expect(isContentItemId("not-a-uuid")).toBe(false);
  });

  it("should translate query filters to GraphQL filter objects", () => {
    expect(toContentItemsFilter({ kind: "all", status: "all", after: null })).toBeNull();
    expect(toContentItemsFilter({ kind: "announcement", status: "all", after: null })).toEqual({
      kind: { eq: "announcement" },
    });
    expect(toContentItemsFilter({ kind: "page", status: "in_review", after: null })).toEqual({
      kind: { eq: "page" },
      status: { eq: "in_review" },
    });
  });
});

describe("getContentDisplayState", () => {
  const NOW = "2026-12-19T12:00:00.000Z";

  it("should mark approved in-review items and future published items", () => {
    expect(
      getContentDisplayState({ status: "in_review", approvedBy: "p1", publishAt: null }, NOW),
    ).toBe("approved");
    expect(
      getContentDisplayState(
        { status: "published", approvedBy: "p1", publishAt: "2026-12-25T09:00:00.000Z" },
        NOW,
      ),
    ).toBe("scheduled");
    expect(
      getContentDisplayState(
        { status: "published", approvedBy: "p1", publishAt: "2026-12-10T09:00:00.000Z" },
        NOW,
      ),
    ).toBe("published");
    expect(
      getContentDisplayState({ status: "draft", approvedBy: null, publishAt: null }, NOW),
    ).toBe("draft");
  });
});

describe("getContentPermissions", () => {
  it("should allow authors to edit, submit, return and archive their drafts only", () => {
    const perms = getContentPermissions(
      { status: "draft", authorId: "u1", approvedBy: null },
      { userId: "u1", isApprover: false },
    );
    expect(perms).toMatchObject({
      canEditDraft: true,
      canSubmit: true,
      canArchive: true,
      canApprove: false,
      canPublish: false,
    });
  });

  it("should prevent non-authors without approval role from editing or archiving others' drafts", () => {
    const perms = getContentPermissions(
      { status: "draft", authorId: "u2", approvedBy: null },
      { userId: "u1", isApprover: false },
    );
    expect(perms).toMatchObject({
      canEditDraft: false,
      canSubmit: false,
      canArchive: false,
    });
  });

  it("should allow approvers to approve or publish unapproved review items and show notice to editors", () => {
    const editorPerms = getContentPermissions(
      { status: "in_review", authorId: "u1", approvedBy: null },
      { userId: "u1", isApprover: false },
    );
    const approverPerms = getContentPermissions(
      { status: "in_review", authorId: "u1", approvedBy: null },
      { userId: "p1", isApprover: true },
    );
    expect(editorPerms.needsApprovalNotice).toBe(true);
    expect(editorPerms.canPublish).toBe(false);
    expect(approverPerms.canApprove).toBe(true);
    expect(approverPerms.canApproveAndPublish).toBe(true);
  });

  it("should allow any content role to publish an approved review item and only approvers to manage published items", () => {
    const approvedPerms = getContentPermissions(
      { status: "in_review", authorId: "u2", approvedBy: "p1" },
      { userId: "u1", isApprover: false },
    );
    const publishedEditor = getContentPermissions(
      { status: "published", authorId: "u1", approvedBy: "p1" },
      { userId: "u1", isApprover: false },
    );
    const publishedApprover = getContentPermissions(
      { status: "published", authorId: "u1", approvedBy: "p1" },
      { userId: "p1", isApprover: true },
    );
    expect(approvedPerms.canPublish).toBe(true);
    expect(publishedEditor.canReturnToDraft).toBe(false);
    expect(publishedEditor.canArchive).toBe(false);
    expect(publishedApprover.canReturnToDraft).toBe(true);
    expect(publishedApprover.canArchive).toBe(true);
  });
});

describe("public paths, media path, staff labels and time zone conversion", () => {
  it("should return affected public paths for each content kind", () => {
    expect(getAffectedPublicPaths("announcement", null)).toEqual(["/"]);
    expect(getAffectedPublicPaths("quote", null)).toEqual(["/"]);
    expect(getAffectedPublicPaths("activity", null)).toEqual(["/", "/this-week"]);
    expect(getAffectedPublicPaths("page", "history")).toEqual(["/history", "/"]);
    expect(getAffectedPublicPaths("page", null)).toEqual(["/"]);
  });

  it("should build safe content image paths and staff labels", () => {
    expect(buildContentImagePath("image/jpeg", "123")).toBe("content/123.jpg");
    expect(buildContentImagePath("image/webp", "456")).toBe("content/456.webp");
    expect(buildContentImagePath("image/unknown", "789")).toBe("content/789.png");
    expect(
      describeStaffReference({
        staffId: null,
        staffName: null,
        viewerId: "u1",
        emptyLabel: "None",
      }),
    ).toBe("None");
    expect(
      describeStaffReference({
        staffId: "u2",
        staffName: "Demo Pastor",
        viewerId: "u1",
        emptyLabel: "None",
      }),
    ).toBe("Demo Pastor");
    expect(
      describeStaffReference({
        staffId: "u1",
        staffName: null,
        viewerId: "u1",
        emptyLabel: "None",
      }),
    ).toBe("You");
    expect(
      describeStaffReference({
        staffId: "u2",
        staffName: null,
        viewerId: "u1",
        emptyLabel: "None",
      }),
    ).toBe("Staff member");
  });

  it("should round-trip datetime-local values in Africa/Accra and America/New_York", () => {
    expect(fromDateTimeLocalValue("2026-12-20T09:30", "Africa/Accra")).toBe(
      "2026-12-20T09:30:00.000Z",
    );
    expect(toDateTimeLocalValue("2026-12-20T09:30:00.000Z", "Africa/Accra")).toBe(
      "2026-12-20T09:30",
    );
    expect(fromDateTimeLocalValue("2026-07-01T09:00", "America/New_York")).toBe(
      "2026-07-01T13:00:00.000Z",
    );
    expect(toDateTimeLocalValue("2026-07-01T13:00:00.000Z", "America/New_York")).toBe(
      "2026-07-01T09:00",
    );
    expect(fromDateTimeLocalValue("", "Africa/Accra")).toBeNull();
    expect(fromDateTimeLocalValue("invalid", "Africa/Accra")).toBeNull();
    expect(toDateTimeLocalValue(null, "Africa/Accra")).toBe("");
    expect(toDateTimeLocalValue("not-a-date", "Africa/Accra")).toBe("");
  });
});
