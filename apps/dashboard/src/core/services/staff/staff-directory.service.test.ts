import type { Client } from "@urql/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createAppError } from "@core/errors/app-error";

import {
  fetchActiveDepartments,
  fetchStaffDirectory,
  loadStaffManagement,
} from "./staff-directory.service";

const mocks = vi.hoisted(() => ({ runQuery: vi.fn(), logError: vi.fn() }));

vi.mock("@config/graphql-client", () => ({ runQuery: mocks.runQuery }));
vi.mock("@config/logger", () => ({ logger: { error: mocks.logError } }));

const CLIENT = {} as Client;

const STAFF_RESPONSE = {
  ok: true,
  data: {
    staffCollection: {
      edges: [
        {
          node: {
            id: "s1",
            fullName: "Demo Admin",
            isActive: true,
            email: "admin@demo.church",
            lastSignInAt: "2026-11-01T08:00:00Z",
            staffRolesCollection: {
              edges: [
                { node: { id: "r1", role: "super_admin", departmentId: null, department: null } },
              ],
            },
          },
        },
      ],
    },
  },
};

const DEPARTMENTS_RESPONSE = {
  ok: true,
  data: { departmentsCollection: { edges: [{ node: { id: "d1", name: "Choir" } }] } },
};

const FAILURE = { ok: false, error: createAppError("forbidden", "AUTH_FORBIDDEN") };

const EXPECTED_MEMBER = {
  id: "s1",
  fullName: "Demo Admin",
  email: "admin@demo.church",
  status: "active",
  lastSignInAt: "2026-11-01T08:00:00Z",
  roles: [{ id: "r1", role: "super_admin", departmentId: null, departmentName: null }],
};

afterEach(() => {
  vi.clearAllMocks();
});

describe("fetchStaffDirectory", () => {
  it("should map every staff row to the view model", async () => {
    mocks.runQuery.mockResolvedValue(STAFF_RESPONSE);

    await expect(fetchStaffDirectory(CLIENT)).resolves.toEqual({
      ok: true,
      data: [EXPECTED_MEMBER],
    });
  });

  it("should pass a failed read through unchanged", async () => {
    mocks.runQuery.mockResolvedValue(FAILURE);

    await expect(fetchStaffDirectory(CLIENT)).resolves.toBe(FAILURE);
  });
});

describe("fetchActiveDepartments", () => {
  it("should return the department options", async () => {
    mocks.runQuery.mockResolvedValue(DEPARTMENTS_RESPONSE);

    await expect(fetchActiveDepartments(CLIENT)).resolves.toEqual({
      ok: true,
      data: [{ id: "d1", name: "Choir" }],
    });
  });

  it("should pass a failed read through unchanged", async () => {
    mocks.runQuery.mockResolvedValue(FAILURE);

    await expect(fetchActiveDepartments(CLIENT)).resolves.toBe(FAILURE);
  });
});

describe("loadStaffManagement", () => {
  it("should combine staff and departments when both reads succeed", async () => {
    mocks.runQuery
      .mockResolvedValueOnce(STAFF_RESPONSE)
      .mockResolvedValueOnce(DEPARTMENTS_RESPONSE);

    await expect(loadStaffManagement(CLIENT)).resolves.toEqual({
      ok: true,
      data: { staffMembers: [EXPECTED_MEMBER], departments: [{ id: "d1", name: "Choir" }] },
    });
  });

  it("should fail and log when the staff read fails", async () => {
    mocks.runQuery.mockResolvedValueOnce(FAILURE).mockResolvedValueOnce(DEPARTMENTS_RESPONSE);

    await expect(loadStaffManagement(CLIENT)).resolves.toBe(FAILURE);
    expect(mocks.logError).toHaveBeenCalledWith(
      "Could not load staff management",
      expect.objectContaining({ code: "forbidden" }),
    );
  });

  it("should fail and log when the departments read fails", async () => {
    mocks.runQuery.mockResolvedValueOnce(STAFF_RESPONSE).mockResolvedValueOnce(FAILURE);

    await expect(loadStaffManagement(CLIENT)).resolves.toBe(FAILURE);
    expect(mocks.logError).toHaveBeenCalledTimes(1);
  });
});
