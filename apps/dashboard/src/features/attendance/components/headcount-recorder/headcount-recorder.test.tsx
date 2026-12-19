import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { CHURCH_TIME_ZONE } from "@core/data/church.data";
import { createAppError } from "@core/errors/app-error";
import type { AttendanceCountRecord, ServiceAttendanceSummary } from "@core/types/attendance.types";
import { renderWithToaster } from "@test/render-with-toaster";

import { HeadcountRecorder } from "./headcount-recorder";

const TODAY = "2026-12-19";
const SERVICE_TODAY: ServiceAttendanceSummary = {
  id: "b1000000-0000-4000-8000-000000000001",
  name: "Sunday First Service",
  type: "sunday",
  startsAt: "2026-12-19T08:00:00Z",
  count: null,
};
const SERVICE_OLD: ServiceAttendanceSummary = {
  id: "b1000000-0000-4000-8000-000000000002",
  name: "Old Sunday",
  type: "sunday",
  startsAt: "2026-10-04T08:00:00Z",
  count: {
    id: "cnt-old",
    serviceId: "b1000000-0000-4000-8000-000000000002",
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

const SAVED_COUNT: AttendanceCountRecord = {
  id: "cnt-new",
  serviceId: SERVICE_TODAY.id,
  men: 1,
  women: 0,
  children: 0,
  visitors: 0,
  recordedBy: "staff-1",
  recordedByName: "Demo Usher",
  createdAt: "2026-12-19T09:00:00Z",
  updatedAt: "2026-12-19T09:00:00Z",
};

describe("HeadcountRecorder", () => {
  it("should update the running total, submit once on save, and show confirmation", async () => {
    const user = userEvent.setup();
    const recordCounts = vi.fn().mockResolvedValue({ ok: true, data: SAVED_COUNT });
    const onCountSaved = vi.fn();

    renderWithToaster(
      <HeadcountRecorder
        services={[SERVICE_TODAY, SERVICE_OLD]}
        selectedService={SERVICE_TODAY}
        todayIsoDate={TODAY}
        timeZone={CHURCH_TIME_ZONE}
        isOfficeStaff={false}
        onSelectService={vi.fn()}
        onCountSaved={onCountSaved}
        recordCounts={recordCounts}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Increase men" }));
    expect(screen.getByRole("status")).toHaveTextContent("1");

    await user.click(screen.getByRole("button", { name: "Save attendance" }));

    expect(recordCounts).toHaveBeenCalledTimes(1);
    expect(recordCounts).toHaveBeenCalledWith({
      serviceId: SERVICE_TODAY.id,
      men: 1,
      women: 0,
      children: 0,
      visitors: 0,
    });
    expect(onCountSaved).toHaveBeenCalledWith(SAVED_COUNT);
    expect(
      await screen.findByText("Attendance saved: 1 total for Sunday First Service."),
    ).toBeInTheDocument();
  });

  it("should show who recorded an existing count and lock older services for ushers", () => {
    renderWithToaster(
      <HeadcountRecorder
        services={[SERVICE_TODAY, SERVICE_OLD]}
        selectedService={SERVICE_OLD}
        todayIsoDate={TODAY}
        timeZone={CHURCH_TIME_ZONE}
        isOfficeStaff={false}
        onSelectService={vi.fn()}
        onCountSaved={vi.fn()}
        recordCounts={vi.fn()}
      />,
    );

    expect(screen.getByText(/Last recorded by Demo Usher on/)).toBeInTheDocument();
    expect(screen.getByText(/Ushers can record or edit counts up to 7 days/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Update attendance" })).toBeDisabled();
  });

  it("should show an inline error alert when saving fails", async () => {
    const user = userEvent.setup();
    const recordCounts = vi
      .fn()
      .mockResolvedValue({ ok: false, error: createAppError("forbidden", "AUTH_FORBIDDEN") });

    renderWithToaster(
      <HeadcountRecorder
        services={[SERVICE_TODAY]}
        selectedService={SERVICE_TODAY}
        todayIsoDate={TODAY}
        timeZone={CHURCH_TIME_ZONE}
        isOfficeStaff={true}
        onSelectService={vi.fn()}
        onCountSaved={vi.fn()}
        recordCounts={recordCounts}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Save attendance" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You do not have permission to do that.",
    );
  });
});
