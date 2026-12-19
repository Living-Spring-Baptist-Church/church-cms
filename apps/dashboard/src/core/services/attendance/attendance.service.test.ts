import { describe, expect, it, vi } from "vitest";
import type { Client } from "@urql/core";

import { runQuery } from "@config/graphql-client";
import { createAppError } from "@core/errors/app-error";

import { fetchRecentServicesAttendance } from "./attendance.service";

vi.mock("@config/graphql-client", () => ({ runQuery: vi.fn() }));
vi.mock("@config/logger", () => ({ logger: { error: vi.fn() } }));

const CLIENT = {} as Client;

describe("fetchRecentServicesAttendance", () => {
  it("should map services and attendance counts cleanly", async () => {
    vi.mocked(runQuery).mockResolvedValueOnce({
      ok: true,
      data: {
        servicesCollection: {
          edges: [
            {
              node: {
                id: "svc-1",
                name: "Sunday First Service",
                type: "sunday",
                startsAt: "2026-12-19T08:00:00Z",
                attendanceCount: {
                  id: "cnt-1",
                  men: 42,
                  women: 58,
                  children: 31,
                  visitors: 4,
                  recordedBy: "staff-1",
                  recordedByName: "Demo Usher",
                  createdAt: "2026-12-19T09:00:00Z",
                  updatedAt: "2026-12-19T09:05:00Z",
                },
              },
            },
            {
              node: {
                id: "svc-2",
                name: "Wednesday Bible Study",
                type: "midweek",
                startsAt: "2026-12-16T18:00:00Z",
                attendanceCount: null,
              },
            },
          ],
        },
      },
    });

    const result = await fetchRecentServicesAttendance(CLIENT);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toHaveLength(2);
      expect(result.data[0]?.count?.recordedByName).toBe("Demo Usher");
      expect(result.data[1]?.count).toBeNull();
    }
  });

  it("should propagate errors from the GraphQL client", async () => {
    const error = createAppError("network", "Offline");
    vi.mocked(runQuery).mockResolvedValueOnce({ ok: false, error });

    const result = await fetchRecentServicesAttendance(CLIENT);

    expect(result).toEqual({ ok: false, error });
  });
});
