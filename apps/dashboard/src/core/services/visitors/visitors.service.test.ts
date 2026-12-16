import { VisitorCareStaffDocument, VisitorFollowupsDocument } from "@lbc/db/dashboard";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createAppError } from "@core/errors/app-error";

import {
  fetchFollowUpAssignees,
  fetchFollowUpPage,
  fetchOverdueFollowUpCount,
  loadMemberFollowUps,
} from "./visitors.service";

const mocks = vi.hoisted(() => ({
  error: vi.fn(),
  runQuery: vi.fn<(options: { readonly document: unknown }) => Promise<unknown>>(),
}));

vi.mock("@config/logger", () => ({ logger: { error: mocks.error } }));
vi.mock("@config/graphql-client", () => ({ runQuery: mocks.runQuery }));

const CLIENT = {} as never;
const TODAY = "2026-12-16";
const MEMBER_ID = "40000000-0000-4000-8000-000000000950";
const FAILURE = { ok: false, error: createAppError("network", "socket closed") };
const EMPTY_PAGE = {
  visitorFollowupsCollection: { pageInfo: { hasNextPage: false, endCursor: null }, edges: [] },
};
const STAFF = {
  staffCollection: {
    edges: [
      {
        node: {
          id: "staff-1",
          fullName: "Esi Demo",
          staffRolesCollection: { edges: [{ node: { id: "r1", role: "secretary" } }] },
        },
      },
    ],
  },
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("fetchFollowUpPage", () => {
  it("should ask for one page after the cursor with the overdue filter", async () => {
    mocks.runQuery.mockResolvedValue({ ok: true, data: EMPTY_PAGE });

    await expect(
      fetchFollowUpPage(CLIENT, { filter: "overdue", after: "abc" }, TODAY),
    ).resolves.toEqual({ ok: true, data: { rows: [], nextCursor: null } });
    expect(mocks.runQuery).toHaveBeenCalledWith({
      client: CLIENT,
      document: VisitorFollowupsDocument,
      variables: {
        first: 20,
        after: "abc",
        filter: { status: { neq: "done" }, dueOn: { lt: TODAY } },
      },
    });
  });

  it("should pass a failure through and log it", async () => {
    mocks.runQuery.mockResolvedValue(FAILURE);

    await expect(fetchFollowUpPage(CLIENT, { filter: "all", after: null }, TODAY)).resolves.toBe(
      FAILURE,
    );
    expect(mocks.error).toHaveBeenCalledOnce();
  });
});

describe("fetchOverdueFollowUpCount", () => {
  it("should return the count, and zero when the API sends null", async () => {
    mocks.runQuery.mockResolvedValueOnce({ ok: true, data: { getOverdueVisitorFollowupCount: 5 } });
    mocks.runQuery.mockResolvedValueOnce({
      ok: true,
      data: { getOverdueVisitorFollowupCount: null },
    });

    await expect(fetchOverdueFollowUpCount(CLIENT)).resolves.toEqual({ ok: true, data: 5 });
    await expect(fetchOverdueFollowUpCount(CLIENT)).resolves.toEqual({ ok: true, data: 0 });
  });

  it("should pass a failure through", async () => {
    mocks.runQuery.mockResolvedValue(FAILURE);

    await expect(fetchOverdueFollowUpCount(CLIENT)).resolves.toBe(FAILURE);
  });
});

describe("fetchFollowUpAssignees", () => {
  it("should keep the visitor care staff", async () => {
    mocks.runQuery.mockResolvedValue({ ok: true, data: STAFF });

    await expect(fetchFollowUpAssignees(CLIENT)).resolves.toEqual({
      ok: true,
      data: [{ id: "staff-1", fullName: "Esi Demo" }],
    });
  });

  it("should pass a failure through", async () => {
    mocks.runQuery.mockResolvedValue(FAILURE);

    await expect(fetchFollowUpAssignees(CLIENT)).resolves.toBe(FAILURE);
  });
});

describe("loadMemberFollowUps", () => {
  it("should read the visitor's follow-ups and the assignees, with null assignees on failure", async () => {
    mocks.runQuery.mockImplementation(({ document }) =>
      Promise.resolve(
        document === VisitorCareStaffDocument ? FAILURE : { ok: true, data: EMPTY_PAGE },
      ),
    );

    await expect(loadMemberFollowUps(CLIENT, MEMBER_ID, TODAY)).resolves.toEqual({
      followUps: { ok: true, data: { rows: [], nextCursor: null } },
      assignees: null,
    });
    expect(mocks.runQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        document: VisitorFollowupsDocument,
        variables: { first: 30, filter: { memberId: { eq: MEMBER_ID } } },
      }),
    );
  });
});
