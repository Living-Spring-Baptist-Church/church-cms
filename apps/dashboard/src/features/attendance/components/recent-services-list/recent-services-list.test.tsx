import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { CHURCH_TIME_ZONE } from "@core/data/church.data";
import type { ServiceAttendanceSummary } from "@core/types/attendance.types";

import { RecentServicesList } from "./recent-services-list";

const RECORDED_SERVICE: ServiceAttendanceSummary = {
  id: "svc-1",
  name: "Sunday First Service",
  type: "sunday",
  startsAt: "2026-10-04T08:00:00Z",
  count: {
    id: "cnt-1",
    serviceId: "svc-1",
    men: 42,
    women: 58,
    children: 31,
    visitors: 4,
    recordedBy: "staff-1",
    recordedByName: "Demo Usher",
    createdAt: "2026-10-04T09:00:00Z",
    updatedAt: "2026-10-04T09:05:00Z",
  },
};
const UNRECORDED_SERVICE: ServiceAttendanceSummary = {
  id: "svc-2",
  name: "Wednesday Bible Study",
  type: "midweek",
  startsAt: "2026-10-07T18:00:00Z",
  count: null,
};

describe("RecentServicesList", () => {
  it("should show an empty state when there are no services", () => {
    render(<RecentServicesList services={[]} timeZone={CHURCH_TIME_ZONE} canRecord={false} />);

    expect(screen.getByText("No services have been scheduled yet.")).toBeInTheDocument();
  });

  it("should display recorded totals and recorder names without action buttons for read-only roles", () => {
    render(
      <RecentServicesList
        services={[RECORDED_SERVICE, UNRECORDED_SERVICE]}
        timeZone={CHURCH_TIME_ZONE}
        canRecord={false}
      />,
    );

    const table = screen.getByRole("table");
    expect(within(table).getByText("135")).toBeInTheDocument();
    expect(within(table).getByText(/Demo Usher/)).toBeInTheDocument();
    expect(within(table).getByText("Not recorded")).toBeInTheDocument();
    expect(within(table).queryByRole("button")).not.toBeInTheDocument();
  });

  it("should let recording roles pick a service to edit or record", async () => {
    const user = userEvent.setup();
    const onSelectService = vi.fn();

    render(
      <RecentServicesList
        services={[RECORDED_SERVICE, UNRECORDED_SERVICE]}
        timeZone={CHURCH_TIME_ZONE}
        canRecord
        onSelectService={onSelectService}
      />,
    );

    const table = screen.getByRole("table");
    await user.click(
      within(table).getByRole("button", { name: "Edit attendance for Sunday First Service" }),
    );
    await user.click(
      within(table).getByRole("button", { name: "Record attendance for Wednesday Bible Study" }),
    );

    expect(onSelectService).toHaveBeenNthCalledWith(1, "svc-1");
    expect(onSelectService).toHaveBeenNthCalledWith(2, "svc-2");
  });
});
