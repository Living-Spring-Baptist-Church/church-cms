import { ActiveAreasDocument, ListMembersDocument } from "@lbc/db/dashboard";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EMPTY_MEMBER_LIST_FILTERS } from "@core/data/members.data";
import { createAppError } from "@core/errors/app-error";
import { buildMemberNode, FAKE_CHOIR_ID } from "@test/member-list-fakes";

import { fetchActiveAreas, fetchMemberListPage, loadMemberFilterOptions } from "./members.service";

type QueryOptions = { readonly document: unknown };

const mocks = vi.hoisted(() => ({
  runQuery: vi.fn<(options: QueryOptions) => Promise<unknown>>(),
  fetchActiveDepartments: vi.fn<() => Promise<unknown>>(),
  error: vi.fn(),
}));

vi.mock("@config/graphql-client", () => ({ runQuery: mocks.runQuery }));
vi.mock("@config/logger", () => ({ logger: { error: mocks.error } }));
vi.mock("@core/services/staff/staff-directory.service", () => ({
  fetchActiveDepartments: mocks.fetchActiveDepartments,
}));

const CLIENT = {} as never;
const FIRST_PAGE = { filters: EMPTY_MEMBER_LIST_FILTERS, page: 1, pageSize: 10 } as const;
const SERVER_FAILURE = { ok: false, error: createAppError("server", "boom") };

function memberConnection(nodes: readonly unknown[], totalCount: number) {
  return {
    ok: true,
    data: { listMembers: { totalCount, edges: nodes.map((node) => ({ node })) } },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("fetchMemberListPage", () => {
  it("should ask for one numbered page by size and offset with the search and filters", async () => {
    mocks.runQuery.mockResolvedValue(memberConnection([], 0));

    await fetchMemberListPage(CLIENT, {
      filters: { ...EMPTY_MEMBER_LIST_FILTERS, search: "024", departmentId: FAKE_CHOIR_ID },
      page: 3,
      pageSize: 20,
    });

    expect(mocks.runQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        document: ListMembersDocument,
        variables: expect.objectContaining({
          search: "024",
          departmentId: FAKE_CHOIR_ID,
          first: 20,
          offset: 40,
        }) as unknown,
      }),
    );
  });

  it("should return the page's rows with the total across every page", async () => {
    mocks.runQuery.mockResolvedValue(
      memberConnection([buildMemberNode({ id: "a" }), buildMemberNode({ id: "b" })], 41),
    );

    const result = await fetchMemberListPage(CLIENT, { ...FIRST_PAGE, page: 5 });

    expect(result).toMatchObject({
      ok: true,
      data: { rows: [{ id: "a" }, { id: "b" }], totalCount: 41 },
    });
  });

  it("should return an empty page when nobody matches", async () => {
    mocks.runQuery.mockResolvedValue(memberConnection([], 0));

    const result = await fetchMemberListPage(CLIENT, FIRST_PAGE);

    expect(result).toEqual({ ok: true, data: { rows: [], totalCount: 0 } });
  });

  it("should log and return the classified error when the read fails", async () => {
    mocks.runQuery.mockResolvedValue(SERVER_FAILURE);

    const result = await fetchMemberListPage(CLIENT, FIRST_PAGE);

    expect(result).toEqual(SERVER_FAILURE);
    expect(mocks.error).toHaveBeenCalledWith("Could not load the member list", {
      code: "server",
      detail: "boom",
    });
  });

  it("should fail as a server fault when the API returns no connection", async () => {
    mocks.runQuery.mockResolvedValue({ ok: true, data: { listMembers: null } });

    const result = await fetchMemberListPage(CLIENT, FIRST_PAGE);

    expect(result).toMatchObject({ ok: false, error: { code: "server" } });
    expect(mocks.error).toHaveBeenCalledTimes(1);
  });
});

describe("fetchActiveAreas", () => {
  it("should return one page of areas as options, asking for the most pg_graphql gives", async () => {
    mocks.runQuery.mockResolvedValue({
      ok: true,
      data: {
        areasCollection: {
          pageInfo: { hasNextPage: false },
          edges: [{ node: { id: "area-1", name: "North Demo Area" } }],
        },
      },
    });

    const result = await fetchActiveAreas(CLIENT);

    expect(mocks.runQuery).toHaveBeenCalledWith(
      expect.objectContaining({ document: ActiveAreasDocument, variables: { first: 30 } }),
    );
    expect(result).toEqual({
      ok: true,
      data: { areas: [{ id: "area-1", name: "North Demo Area" }], hasMoreAreas: false },
    });
  });

  it("should flag when more areas exist than one page holds", async () => {
    mocks.runQuery.mockResolvedValue({
      ok: true,
      data: { areasCollection: { pageInfo: { hasNextPage: true }, edges: [] } },
    });

    expect(await fetchActiveAreas(CLIENT)).toMatchObject({
      ok: true,
      data: { hasMoreAreas: true },
    });
  });

  it("should pass a failed read through", async () => {
    mocks.runQuery.mockResolvedValue(SERVER_FAILURE);

    expect(await fetchActiveAreas(CLIENT)).toEqual(SERVER_FAILURE);
  });
});

describe("loadMemberFilterOptions", () => {
  const AREAS = {
    ok: true,
    data: { areasCollection: { pageInfo: { hasNextPage: false }, edges: [] } },
  };

  it("should return the departments and the areas together", async () => {
    mocks.fetchActiveDepartments.mockResolvedValue({
      ok: true,
      data: [{ id: FAKE_CHOIR_ID, name: "Choir" }],
    });
    mocks.runQuery.mockResolvedValue(AREAS);

    const result = await loadMemberFilterOptions(CLIENT);

    expect(result).toEqual({
      ok: true,
      data: { departments: [{ id: FAKE_CHOIR_ID, name: "Choir" }], areas: [], hasMoreAreas: false },
    });
  });

  it("should fail and log when the departments cannot be read", async () => {
    mocks.fetchActiveDepartments.mockResolvedValue(SERVER_FAILURE);
    mocks.runQuery.mockResolvedValue(AREAS);

    expect(await loadMemberFilterOptions(CLIENT)).toEqual(SERVER_FAILURE);
    expect(mocks.error).toHaveBeenCalledWith(
      "Could not load the member list filters",
      expect.objectContaining({ code: "server" }),
    );
  });

  it("should fail and log when the areas cannot be read", async () => {
    mocks.fetchActiveDepartments.mockResolvedValue({ ok: true, data: [] });
    mocks.runQuery.mockResolvedValue(SERVER_FAILURE);

    expect(await loadMemberFilterOptions(CLIENT)).toEqual(SERVER_FAILURE);
    expect(mocks.error).toHaveBeenCalledTimes(1);
  });
});
