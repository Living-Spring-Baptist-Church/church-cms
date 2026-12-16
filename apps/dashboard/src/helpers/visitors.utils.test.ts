import type { AppRole, VisitorFollowupsQuery } from "@lbc/db/dashboard";
import { describe, expect, it } from "vitest";

import {
  buildFollowUpListHref,
  describeFollowUp,
  isFollowUpOverdue,
  newFollowUpFormValues,
  parseFollowUpListQuery,
  toAssigneeOptions,
  toFollowUpAssignees,
  toFollowUpFormValues,
  toFollowUpPage,
  toFollowUpsFilter,
} from "./visitors.utils";

type FollowUpConnection = VisitorFollowupsQuery["visitorFollowupsCollection"];
type FollowUpNode = FollowUpConnection["edges"][number]["node"];

const TODAY = "2026-12-16";
const VISITOR_ID = "40000000-0000-4000-8000-000000000950";
const STAFF_ID = "10000000-0000-4000-8000-000000000950";

function buildNode(overrides: Partial<FollowUpNode> = {}): FollowUpNode {
  return {
    id: "follow-up-1",
    status: "pending",
    dueOn: "2026-12-10",
    notes: "Call after service",
    assignedTo: STAFF_ID,
    assignedStaff: { id: STAFF_ID, fullName: "Esi Demo" },
    member: {
      id: VISITOR_ID,
      firstName: "Yaw",
      lastName: "Ofori",
      phone: "+233240000950",
      status: "visitor",
      firstVisitOn: "2026-12-06",
      howHeard: null,
    },
    ...overrides,
  };
}

function buildConnection(nodes: readonly FollowUpNode[], hasNextPage: boolean): FollowUpConnection {
  return {
    pageInfo: { hasNextPage, endCursor: "cursor-2" },
    edges: nodes.map((node) => ({ node })),
  };
}

describe("parseFollowUpListQuery and buildFollowUpListHref", () => {
  it("should read a known filter and a cursor, and write them back", () => {
    const query = parseFollowUpListQuery(new URLSearchParams("status=overdue&after=abc"));

    expect(query).toEqual({ filter: "overdue", after: "abc" });
    expect(buildFollowUpListHref(query)).toBe("/follow-ups?status=overdue&after=abc");
  });

  it("should fall back to all on the first page for an unknown filter or empty cursor", () => {
    const query = parseFollowUpListQuery(new URLSearchParams("status=lost&after="));

    expect(query).toEqual({ filter: "all", after: null });
    expect(buildFollowUpListHref(query)).toBe("/follow-ups");
  });
});

describe("toFollowUpsFilter", () => {
  it("should match the overdue count: not done and due before today", () => {
    expect(toFollowUpsFilter("overdue", TODAY)).toEqual({
      status: { neq: "done" },
      dueOn: { lt: TODAY },
    });
  });

  it("should filter by one status, or not at all", () => {
    expect(toFollowUpsFilter("contacted", TODAY)).toEqual({ status: { eq: "contacted" } });
    expect(toFollowUpsFilter("all", TODAY)).toBeNull();
  });
});

describe("isFollowUpOverdue", () => {
  it("should be overdue only when not done and due before today", () => {
    expect(isFollowUpOverdue({ status: "pending", dueOn: "2026-12-15" }, TODAY)).toBe(true);
    expect(isFollowUpOverdue({ status: "pending", dueOn: TODAY }, TODAY)).toBe(false);
    expect(isFollowUpOverdue({ status: "done", dueOn: "2026-12-01" }, TODAY)).toBe(false);
    expect(isFollowUpOverdue({ status: "contacted", dueOn: null }, TODAY)).toBe(false);
  });
});

describe("toFollowUpPage", () => {
  it("should map rows with the visitor's full name and keep the next cursor", () => {
    const page = toFollowUpPage(buildConnection([buildNode()], true), TODAY);

    expect(page.nextCursor).toBe("cursor-2");
    expect(page.rows[0]).toMatchObject({
      status: "pending",
      isOverdue: true,
      assigneeName: "Esi Demo",
      visitor: { id: VISITOR_ID, fullName: "Yaw Ofori", phone: "+233240000950" },
    });
  });

  it("should give no cursor on the last page and read an unknown status as pending", () => {
    const page = toFollowUpPage(buildConnection([buildNode({ status: "odd" })], false), TODAY);

    expect(page.nextCursor).toBeNull();
    expect(page.rows[0]?.status).toBe("pending");
  });
});

describe("describeFollowUp", () => {
  it("should name a hidden assignee, a missing due date and missing notes plainly", () => {
    const [row] = toFollowUpPage(
      buildConnection([buildNode({ assignedStaff: null, dueOn: null, notes: null })], false),
      TODAY,
    ).rows;

    expect(row === undefined ? null : describeFollowUp(row)).toEqual({
      dueOn: "No due date",
      assignee: "Another staff member",
      notes: "No notes",
    });
  });

  it("should say not assigned when nobody is assigned, and format the due date", () => {
    const [row] = toFollowUpPage(
      buildConnection([buildNode({ assignedTo: null, assignedStaff: null })], false),
      TODAY,
    ).rows;

    expect(row === undefined ? null : describeFollowUp(row)).toMatchObject({
      dueOn: "10 December 2026",
      assignee: "Not assigned",
    });
  });
});

describe("follow-up form values", () => {
  it("should send every field of an edited follow-up, blanks for empty ones", () => {
    const [row] = toFollowUpPage(buildConnection([buildNode({ notes: null })], false), TODAY).rows;

    expect(row === undefined ? null : toFollowUpFormValues(row)).toEqual({
      followupId: "follow-up-1",
      memberId: VISITOR_ID,
      status: "pending",
      assignedTo: STAFF_ID,
      dueOn: "2026-12-10",
      notes: "",
    });
  });

  it("should start a new follow-up as pending with nothing filled in", () => {
    expect(newFollowUpFormValues(VISITOR_ID)).toEqual({
      followupId: null,
      memberId: VISITOR_ID,
      status: "pending",
      assignedTo: "",
      dueOn: "",
      notes: "",
    });
  });
});

describe("toFollowUpAssignees", () => {
  it("should keep only staff holding a super admin, pastor or secretary role", () => {
    const roles = (role: AppRole) => ({ edges: [{ node: { id: `role-${role}`, role } }] });

    expect(
      toFollowUpAssignees([
        { id: "a", fullName: "Pastor Demo", staffRolesCollection: roles("pastor") },
        { id: "b", fullName: "Usher Demo", staffRolesCollection: roles("usher") },
        { id: "c", fullName: "No Roles", staffRolesCollection: null },
      ]),
    ).toEqual([{ id: "a", fullName: "Pastor Demo" }]);
  });
});

describe("toAssigneeOptions", () => {
  it("should list the assignees and add a hidden current assignee as another staff member", () => {
    expect(toAssigneeOptions([{ id: "a", fullName: "Esi Demo" }], "b")).toEqual([
      { value: "a", label: "Esi Demo" },
      { value: "b", label: "Another staff member" },
    ]);
    expect(toAssigneeOptions(null, null)).toEqual([]);
  });
});
