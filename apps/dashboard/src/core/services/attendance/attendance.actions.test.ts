import { beforeEach, describe, expect, it, vi } from "vitest";
import { revalidatePath } from "next/cache";

import { runMutation } from "@config/graphql-client";
import { requireStaff } from "@core/auth/session";
import { ROUTES } from "@core/data/routes.data";
import { createAppError } from "@core/errors/app-error";

import { recordAttendanceCountsAction } from "./attendance.actions";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@config/graphql-client", () => ({ runMutation: vi.fn() }));
vi.mock("@config/logger", () => ({ logger: { error: vi.fn(), warn: vi.fn() } }));
vi.mock("@core/auth/request-context", () => ({ readRequestId: () => Promise.resolve("req-1") }));
vi.mock("@core/auth/session", () => ({ requireStaff: vi.fn() }));

const SERVICE_ID = "b1000000-0000-4000-8000-000000000001";
const VALID_INPUT = { serviceId: SERVICE_ID, men: 20, women: 35, children: 12, visitors: 3 };

function mockStaff(roles: readonly string[]) {
  vi.mocked(requireStaff).mockResolvedValue({
    client: {},
    profile: { roles },
  } as unknown as Awaited<ReturnType<typeof requireStaff>>);
}

describe("recordAttendanceCountsAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should reject invalid input without calling the database", async () => {
    const result = await recordAttendanceCountsAction({ ...VALID_INPUT, men: -1 });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("validation");
    }
    expect(requireStaff).not.toHaveBeenCalled();
  });

  it("should refuse roles that cannot record attendance", async () => {
    mockStaff(["pastor"]);

    const result = await recordAttendanceCountsAction(VALID_INPUT);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("forbidden");
    }
    expect(runMutation).not.toHaveBeenCalled();
  });

  it("should save counts for an usher and revalidate attendance and home", async () => {
    mockStaff(["usher"]);
    const saved = {
      id: "cnt-1",
      serviceId: SERVICE_ID,
      men: 20,
      women: 35,
      children: 12,
      visitors: 3,
      recordedBy: "staff-1",
      recordedByName: "Demo Usher",
      createdAt: "2026-12-19T10:00:00Z",
      updatedAt: "2026-12-19T10:00:00Z",
    };
    vi.mocked(runMutation).mockResolvedValueOnce({
      ok: true,
      data: { recordAttendanceCounts: saved },
    });

    const result = await recordAttendanceCountsAction(VALID_INPUT);

    expect(result).toEqual({ ok: true, data: saved });
    expect(revalidatePath).toHaveBeenCalledWith(ROUTES.attendance);
    expect(revalidatePath).toHaveBeenCalledWith(ROUTES.home);
  });

  it("should fail with server error when the mutation returns null", async () => {
    mockStaff(["secretary"]);
    vi.mocked(runMutation).mockResolvedValueOnce({
      ok: true,
      data: { recordAttendanceCounts: null },
    });

    const result = await recordAttendanceCountsAction(VALID_INPUT);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("server");
    }
  });

  it("should return the mutation error when Postgres refuses the write", async () => {
    mockStaff(["usher"]);
    vi.mocked(runMutation).mockResolvedValueOnce({
      ok: false,
      error: createAppError("forbidden", "AUTH_FORBIDDEN"),
    });

    const result = await recordAttendanceCountsAction(VALID_INPUT);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("forbidden");
    }
  });
});
