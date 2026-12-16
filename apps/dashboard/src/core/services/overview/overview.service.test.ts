import {
  LastSundayAttendanceDocument,
  MemberStatisticsDocument,
  OverdueVisitorFollowupCountDocument,
} from "@lbc/db/dashboard";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { StaffRoleName } from "@core/auth/roles";
import { createAppError } from "@core/errors/app-error";

import { fetchLastSundayAttendance, fetchMemberStatistics, loadOverview } from "./overview.service";

type QueryOptions = { readonly document: unknown };

const mocks = vi.hoisted(() => ({
  runQuery: vi.fn<(options: QueryOptions) => Promise<unknown>>(),
  error: vi.fn(),
}));

vi.mock("@config/graphql-client", () => ({ runQuery: mocks.runQuery }));
vi.mock("@config/logger", () => ({ logger: { error: mocks.error } }));

const CLIENT = {} as never;
const AS_OF = new Date("2026-10-27T12:00:00.000Z");

function serviceEdges(attendanceCount: unknown) {
  return {
    servicesCollection: {
      edges: [
        {
          node: {
            name: "Sunday First Service",
            startsAt: "2026-10-25T08:00:00+00:00",
            attendanceCount,
          },
        },
      ],
    },
  };
}

const RECORDED_COUNTS = { men: 40, women: 55, children: 18, visitors: 3 };

beforeEach(() => {
  vi.clearAllMocks();
});

describe("fetchLastSundayAttendance", () => {
  it("should ask for the latest service on or before the given time", async () => {
    mocks.runQuery.mockResolvedValue({ ok: true, data: { servicesCollection: { edges: [] } } });

    await fetchLastSundayAttendance(CLIENT, AS_OF);

    expect(mocks.runQuery).toHaveBeenCalledWith(
      expect.objectContaining({ variables: { asOf: "2026-10-27T12:00:00.000Z" } }),
    );
  });

  it("should return the headcount recorded for the last Sunday service", async () => {
    mocks.runQuery.mockResolvedValue({ ok: true, data: serviceEdges(RECORDED_COUNTS) });

    const result = await fetchLastSundayAttendance(CLIENT, AS_OF);

    expect(result).toEqual({
      ok: true,
      data: {
        serviceName: "Sunday First Service",
        startsAt: "2026-10-25T08:00:00+00:00",
        headcount: RECORDED_COUNTS,
      },
    });
  });

  it("should return a null headcount when no counts were recorded for the service", async () => {
    mocks.runQuery.mockResolvedValue({ ok: true, data: serviceEdges(null) });

    const result = await fetchLastSundayAttendance(CLIENT, AS_OF);

    expect(result).toMatchObject({ ok: true, data: { headcount: null } });
  });

  it("should return null data when no Sunday service exists yet", async () => {
    mocks.runQuery.mockResolvedValue({ ok: true, data: { servicesCollection: { edges: [] } } });

    await expect(fetchLastSundayAttendance(CLIENT, AS_OF)).resolves.toEqual({
      ok: true,
      data: null,
    });
  });

  it("should pass a failed read through as an error without any data", async () => {
    const failure = { ok: false, error: createAppError("network", "socket closed") };
    mocks.runQuery.mockResolvedValue(failure);

    await expect(fetchLastSundayAttendance(CLIENT, AS_OF)).resolves.toBe(failure);
  });

  it("should log the technical detail of a failed read", async () => {
    mocks.runQuery.mockResolvedValue({
      ok: false,
      error: createAppError("network", "socket closed"),
    });

    await fetchLastSundayAttendance(CLIENT, AS_OF);

    expect(mocks.error).toHaveBeenCalledWith(
      "Could not load last Sunday's attendance",
      expect.objectContaining({ code: "network", detail: "socket closed" }),
    );
  });
});

function groupList(nodes: readonly unknown[]) {
  return { pageInfo: { hasNextPage: false }, edges: nodes.map((node) => ({ node })) };
}

const STATISTICS_ROW = {
  monthStartsOn: "2026-12-01",
  totalCount: 120,
  activeCount: 100,
  visitorCount: 14,
  newMemberCount: 3,
  newVisitorCount: 5,
};

const STATISTICS_DATA = {
  getMemberStatistics: STATISTICS_ROW,
  areaCounts: groupList([
    { groupKey: "north", groupName: "North Demo Area", isUnassigned: false, memberCount: 70 },
  ]),
  departmentCounts: groupList([]),
  genderCounts: groupList([]),
};

describe("fetchMemberStatistics", () => {
  it("should read the member statistics document with one page of 100 groups", async () => {
    mocks.runQuery.mockResolvedValue({ ok: true, data: STATISTICS_DATA });

    await fetchMemberStatistics(CLIENT);

    expect(mocks.runQuery).toHaveBeenCalledWith(
      expect.objectContaining({ document: MemberStatisticsDocument, variables: { first: 100 } }),
    );
  });

  it("should return the counts and the charts ready to draw", async () => {
    mocks.runQuery.mockResolvedValue({ ok: true, data: STATISTICS_DATA });

    const result = await fetchMemberStatistics(CLIENT);

    expect(result).toMatchObject({
      ok: true,
      data: {
        monthStartsOn: "2026-12-01",
        counts: { totalCount: 120, newVisitorCount: 5 },
        charts: { area: { bars: [{ label: "North Demo Area", memberCount: 70 }] } },
      },
    });
  });

  it("should read null counts and null charts as zeros and empty charts", async () => {
    mocks.runQuery.mockResolvedValue({
      ok: true,
      data: {
        getMemberStatistics: { ...STATISTICS_ROW, monthStartsOn: null, activeCount: null },
        areaCounts: null,
        departmentCounts: null,
        genderCounts: null,
      },
    });

    const result = await fetchMemberStatistics(CLIENT);

    expect(result).toMatchObject({
      ok: true,
      data: {
        monthStartsOn: null,
        counts: { totalCount: 120, activeCount: 0 },
        charts: { area: { bars: [] }, department: { bars: [] }, gender: { bars: [] } },
      },
    });
  });

  it("should treat a missing statistics row as a server error and log it, never as zeros", async () => {
    mocks.runQuery.mockResolvedValue({
      ok: true,
      data: { ...STATISTICS_DATA, getMemberStatistics: null },
    });

    const result = await fetchMemberStatistics(CLIENT);

    expect(result).toMatchObject({ ok: false, error: { code: "server" } });
    expect(result).not.toHaveProperty("data");
    expect(mocks.error).toHaveBeenCalledWith(
      "Could not load the member statistics",
      expect.objectContaining({ code: "server", detail: "getMemberStatistics returned null" }),
    );
  });

  it("should pass a failed read through as an error and log its detail", async () => {
    const failure = { ok: false, error: createAppError("network", "socket closed") };
    mocks.runQuery.mockResolvedValue(failure);

    await expect(fetchMemberStatistics(CLIENT)).resolves.toBe(failure);
    expect(mocks.error).toHaveBeenCalledWith(
      "Could not load the member statistics",
      expect.objectContaining({ code: "network", detail: "socket closed" }),
    );
  });
});

function answerEachDocument(): void {
  mocks.runQuery.mockImplementation(({ document }) => {
    if (document === MemberStatisticsDocument) {
      return Promise.resolve({ ok: true, data: STATISTICS_DATA });
    }
    if (document === OverdueVisitorFollowupCountDocument) {
      return Promise.resolve({ ok: true, data: { getOverdueVisitorFollowupCount: 4 } });
    }
    return Promise.resolve({ ok: true, data: serviceEdges(RECORDED_COUNTS) });
  });
}

function queriedDocuments(): readonly unknown[] {
  return mocks.runQuery.mock.calls.map(([options]) => options.document);
}

describe("loadOverview", () => {
  it("should read attendance but never the member statistics for an usher", async () => {
    answerEachDocument();

    const overview = await loadOverview({ client: CLIENT, roles: ["usher"], asOf: AS_OF });

    expect(queriedDocuments()).toEqual([LastSundayAttendanceDocument]);
    expect(overview.lastSundayAttendance).toMatchObject({ ok: true });
    expect(overview.memberStatistics).toBeNull();
  });

  it.each<StaffRoleName>(["super_admin", "pastor", "secretary"])(
    "should read the member statistics, attendance and overdue follow-ups for %s",
    async (role) => {
      answerEachDocument();

      const overview = await loadOverview({ client: CLIENT, roles: [role], asOf: AS_OF });

      expect(queriedDocuments()).toHaveLength(3);
      expect(queriedDocuments()).toContain(MemberStatisticsDocument);
      expect(overview.memberStatistics).toMatchObject({ ok: true });
      expect(overview.lastSundayAttendance).toMatchObject({ ok: true });
      expect(overview.overdueFollowUps).toEqual({ ok: true, data: 4 });
    },
  );

  it.each<StaffRoleName>(["department_head", "area_leader"])(
    "should read only the member statistics for %s",
    async (role) => {
      answerEachDocument();

      const overview = await loadOverview({ client: CLIENT, roles: [role], asOf: AS_OF });

      expect(queriedDocuments()).toEqual([MemberStatisticsDocument]);
      expect(overview.lastSundayAttendance).toBeNull();
    },
  );

  it.each<StaffRoleName>(["treasurer", "content_editor"])(
    "should never query any card for %s, who may see neither",
    async (role) => {
      const overview = await loadOverview({ client: CLIENT, roles: [role], asOf: AS_OF });

      expect(mocks.runQuery).not.toHaveBeenCalled();
      expect(overview).toEqual({
        memberStatistics: null,
        lastSundayAttendance: null,
        overdueFollowUps: null,
      });
    },
  );

  it("should start every read before any finishes", async () => {
    mocks.runQuery.mockReturnValue(new Promise(() => undefined));

    void loadOverview({ client: CLIENT, roles: ["pastor"], asOf: AS_OF });
    await Promise.resolve();

    expect(mocks.runQuery).toHaveBeenCalledTimes(3);
  });

  it("should still return attendance when the member statistics read fails", async () => {
    mocks.runQuery.mockImplementation(({ document }) =>
      Promise.resolve(
        document === MemberStatisticsDocument
          ? { ok: false, error: createAppError("network", "socket closed") }
          : { ok: true, data: serviceEdges(RECORDED_COUNTS) },
      ),
    );

    const overview = await loadOverview({ client: CLIENT, roles: ["secretary"], asOf: AS_OF });

    expect(overview.lastSundayAttendance).toMatchObject({ ok: true });
    expect(overview.memberStatistics).toMatchObject({ ok: false, error: { code: "network" } });
  });
});
