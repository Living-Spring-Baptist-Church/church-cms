import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { CHURCH_TIME_ZONE } from "@core/data/church.data";
import type { ServiceAttendanceSummary } from "@core/types/attendance.types";
import { renderWithToaster } from "@test/render-with-toaster";

import { AttendanceWorkspace } from "./attendance-workspace";

const FIRST: ServiceAttendanceSummary = {
  id: "b1000000-0000-4000-8000-000000000001",
  name: "Today Service",
  type: "sunday",
  startsAt: "2026-12-19T08:00:00Z",
  count: null,
};
const SECOND: ServiceAttendanceSummary = {
  id: "b1000000-0000-4000-8000-000000000002",
  name: "Last Sunday",
  type: "sunday",
  startsAt: "2026-12-13T08:00:00Z",
  count: {
    id: "cnt-2",
    serviceId: "b1000000-0000-4000-8000-000000000002",
    men: 10,
    women: 20,
    children: 5,
    visitors: 2,
    recordedBy: "staff-1",
    recordedByName: "Demo Usher",
    createdAt: "2026-12-13T09:00:00Z",
    updatedAt: "2026-12-13T09:00:00Z",
  },
};

describe("AttendanceWorkspace", () => {
  it("should show only the recorder for an usher", () => {
    renderWithToaster(
      <AttendanceWorkspace
        initialServices={[FIRST, SECOND]}
        initialServiceId={FIRST.id}
        todayIsoDate="2026-12-19"
        timeZone={CHURCH_TIME_ZONE}
        canRecord
        isOfficeStaff={false}
        canSeeRecentList={false}
        recordCounts={vi.fn()}
      />,
    );

    expect(screen.getByRole("heading", { name: "Record headcount" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Recent services" })).not.toBeInTheDocument();
  });

  it("should show only the recent services list for a pastor", () => {
    renderWithToaster(
      <AttendanceWorkspace
        initialServices={[FIRST, SECOND]}
        initialServiceId={FIRST.id}
        todayIsoDate="2026-12-19"
        timeZone={CHURCH_TIME_ZONE}
        canRecord={false}
        isOfficeStaff={false}
        canSeeRecentList
        recordCounts={vi.fn()}
      />,
    );

    expect(screen.queryByRole("heading", { name: "Record headcount" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Recent services" })).toBeInTheDocument();
  });

  it("should update the recent list immediately after saving and switch service from Edit", async () => {
    const user = userEvent.setup();
    const recordCounts = vi.fn().mockResolvedValue({
      ok: true,
      data: {
        id: "cnt-1",
        serviceId: FIRST.id,
        men: 1,
        women: 0,
        children: 0,
        visitors: 0,
        recordedBy: "staff-2",
        recordedByName: "Demo Secretary",
        createdAt: "2026-12-19T09:00:00Z",
        updatedAt: "2026-12-19T09:00:00Z",
      },
    });

    renderWithToaster(
      <AttendanceWorkspace
        initialServices={[FIRST, SECOND]}
        initialServiceId={FIRST.id}
        todayIsoDate="2026-12-19"
        timeZone={CHURCH_TIME_ZONE}
        canRecord
        isOfficeStaff
        canSeeRecentList
        recordCounts={recordCounts}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Increase men" }));
    await user.click(screen.getByRole("button", { name: "Save attendance" }));

    const table = screen.getByRole("table");
    expect(await within(table).findByText(/Demo Secretary/)).toBeInTheDocument();

    await user.click(
      within(table).getByRole("button", { name: "Edit attendance for Last Sunday" }),
    );
    expect(screen.getByLabelText("Men")).toHaveValue(10);
  });
});
