import {
  ActiveHouseholdsDocument,
  MemberDuplicatesDocument,
  MemberProfileDocument,
} from "@lbc/db/dashboard";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createAppError } from "@core/errors/app-error";
import {
  buildMemberProfile,
  buildMemberProfileNode,
  FAKE_MEMBER_ID,
} from "@test/member-profile-fakes";

import {
  fetchActiveHouseholds,
  fetchMemberProfile,
  findMemberDuplicates,
  loadMemberFormOptions,
} from "./member-profile.service";

const mocks = vi.hoisted(() => ({
  runQuery: vi.fn(),
  fetchActiveDepartments: vi.fn(),
  fetchActiveAreas: vi.fn(),
  error: vi.fn(),
}));

vi.mock("@config/graphql-client", () => ({ runQuery: mocks.runQuery }));
vi.mock("@config/logger", () => ({ logger: { error: mocks.error } }));
vi.mock("@core/services/staff/staff-directory.service", () => ({
  fetchActiveDepartments: mocks.fetchActiveDepartments,
}));
vi.mock("@core/services/members/members.service", () => ({
  fetchActiveAreas: mocks.fetchActiveAreas,
}));

const CLIENT = {} as never;
const SERVER_FAILURE = { ok: false, error: createAppError("server", "boom") };
const HOUSEHOLD = { id: "h1", name: "Quaye household", address: null };

function householdsResult() {
  return { ok: true, data: { householdsCollection: { edges: [{ node: HOUSEHOLD }] } } };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("fetchMemberProfile", () => {
  it("should read the member with ten recent check-ins and map them", async () => {
    mocks.runQuery.mockResolvedValue({
      ok: true,
      data: { membersCollection: { edges: [{ node: buildMemberProfileNode() }] } },
    });

    await expect(fetchMemberProfile(CLIENT, FAKE_MEMBER_ID)).resolves.toEqual({
      ok: true,
      data: buildMemberProfile(),
    });
    expect(mocks.runQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        document: MemberProfileDocument,
        variables: { id: FAKE_MEMBER_ID, attendanceFirst: 10 },
      }),
    );
  });

  it("should give null when the member is missing or hidden by RLS", async () => {
    mocks.runQuery.mockResolvedValue({ ok: true, data: { membersCollection: { edges: [] } } });

    await expect(fetchMemberProfile(CLIENT, FAKE_MEMBER_ID)).resolves.toEqual({
      ok: true,
      data: null,
    });
  });

  it("should log and return a failed read", async () => {
    mocks.runQuery.mockResolvedValue(SERVER_FAILURE);

    await expect(fetchMemberProfile(CLIENT, FAKE_MEMBER_ID)).resolves.toBe(SERVER_FAILURE);
    expect(mocks.error).toHaveBeenCalledTimes(1);
  });
});

describe("fetchActiveHouseholds", () => {
  it("should read one page of households", async () => {
    mocks.runQuery.mockResolvedValue(householdsResult());

    await expect(fetchActiveHouseholds(CLIENT)).resolves.toEqual({ ok: true, data: [HOUSEHOLD] });
    expect(mocks.runQuery).toHaveBeenCalledWith(
      expect.objectContaining({ document: ActiveHouseholdsDocument, variables: { first: 30 } }),
    );
  });

  it("should return a failed read", async () => {
    mocks.runQuery.mockResolvedValue(SERVER_FAILURE);

    await expect(fetchActiveHouseholds(CLIENT)).resolves.toBe(SERVER_FAILURE);
  });
});

describe("loadMemberFormOptions", () => {
  beforeEach(() => {
    mocks.fetchActiveDepartments.mockResolvedValue({
      ok: true,
      data: [{ id: "d1", name: "Choir" }],
    });
    mocks.fetchActiveAreas.mockResolvedValue({
      ok: true,
      data: { areas: [{ id: "a1", name: "East" }], hasMoreAreas: false },
    });
    mocks.runQuery.mockResolvedValue(householdsResult());
  });

  it("should combine departments, areas and households", async () => {
    await expect(loadMemberFormOptions(CLIENT)).resolves.toEqual({
      ok: true,
      data: {
        departments: [{ id: "d1", name: "Choir" }],
        areas: [{ id: "a1", name: "East" }],
        households: [HOUSEHOLD],
      },
    });
  });

  it.each(["departments", "areas", "households"] as const)(
    "should fail and log when the %s read fails",
    async (failingRead) => {
      if (failingRead === "departments") {
        mocks.fetchActiveDepartments.mockResolvedValue(SERVER_FAILURE);
      } else if (failingRead === "areas") {
        mocks.fetchActiveAreas.mockResolvedValue(SERVER_FAILURE);
      } else {
        mocks.runQuery.mockResolvedValue(SERVER_FAILURE);
      }

      await expect(loadMemberFormOptions(CLIENT)).resolves.toBe(SERVER_FAILURE);
      expect(mocks.error).toHaveBeenCalledTimes(1);
    },
  );
});

describe("findMemberDuplicates", () => {
  const check = {
    firstName: "Abena",
    lastName: "Quaye",
    dateOfBirth: null,
    phone: "+233240000901",
    excludeMemberId: null,
  };

  it("should ask for a handful of likely duplicates and map them", async () => {
    mocks.runQuery.mockResolvedValue({
      ok: true,
      data: {
        listMemberDuplicates: {
          edges: [
            {
              node: {
                id: "m2",
                firstName: "Abena",
                lastName: "Quaye",
                phone: "+233240000901",
                dateOfBirth: null,
                status: "active",
                archivedAt: null,
              },
            },
          ],
        },
      },
    });

    const result = await findMemberDuplicates(CLIENT, check);

    expect(result).toEqual({
      ok: true,
      data: [
        {
          id: "m2",
          fullName: "Abena Quaye",
          phone: "+233240000901",
          dateOfBirth: null,
          isArchived: false,
        },
      ],
    });
    expect(mocks.runQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        document: MemberDuplicatesDocument,
        variables: { ...check, first: 5 },
      }),
    );
  });

  it("should give an empty list when the connection is null, and pass failures on", async () => {
    mocks.runQuery.mockResolvedValueOnce({ ok: true, data: { listMemberDuplicates: null } });
    await expect(findMemberDuplicates(CLIENT, check)).resolves.toEqual({ ok: true, data: [] });

    mocks.runQuery.mockResolvedValueOnce(SERVER_FAILURE);
    await expect(findMemberDuplicates(CLIENT, check)).resolves.toBe(SERVER_FAILURE);
  });
});
