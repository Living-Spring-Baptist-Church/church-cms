"use client";

import { useRef, useState } from "react";

import type { ActionResult } from "@core/errors/app-error";
import type {
  AttendanceCountRecord,
  RecordAttendanceCountsInput,
  ServiceAttendanceSummary,
} from "@core/types/attendance.types";
import { HeadcountRecorder } from "@features/attendance/components/headcount-recorder/headcount-recorder";
import { RecentServicesList } from "@features/attendance/components/recent-services-list/recent-services-list";
import { buildAttendanceHref, mergeSavedCount } from "@helpers/attendance.utils";

type AttendanceWorkspaceProps = {
  readonly initialServices: readonly ServiceAttendanceSummary[];
  readonly initialServiceId: string;
  readonly todayIsoDate: string;
  readonly timeZone: string;
  readonly canRecord: boolean;
  readonly isOfficeStaff: boolean;
  readonly canSeeRecentList: boolean;
  readonly recordCounts: (
    input: RecordAttendanceCountsInput,
  ) => Promise<ActionResult<AttendanceCountRecord>>;
};

function syncServiceUrl(serviceId: string): void {
  if (typeof window !== "undefined") {
    window.history.replaceState(null, "", buildAttendanceHref(serviceId));
  }
}

/** Coordinates the headcount recorder and recent services list so saves update both at once. */
export function AttendanceWorkspace({
  initialServices,
  initialServiceId,
  todayIsoDate,
  timeZone,
  canRecord,
  isOfficeStaff,
  canSeeRecentList,
  recordCounts,
}: AttendanceWorkspaceProps) {
  const [services, setServices] = useState(initialServices);
  const [selectedServiceId, setSelectedServiceId] = useState(initialServiceId);
  const recorderRef = useRef<HTMLElement | null>(null);

  const selectedService =
    services.find((service) => service.id === selectedServiceId) ?? services[0];

  function handleSelectService(serviceId: string): void {
    setSelectedServiceId(serviceId);
    syncServiceUrl(serviceId);
  }

  function handleEditFromList(serviceId: string): void {
    handleSelectService(serviceId);
    recorderRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function handleCountSaved(saved: AttendanceCountRecord): void {
    setServices((current) => mergeSavedCount(current, saved));
  }

  return (
    <div className="flex flex-col gap-8">
      {canRecord && selectedService !== undefined ? (
        <div className="max-w-lg">
          <HeadcountRecorder
            key={selectedService.id}
            services={services}
            selectedService={selectedService}
            todayIsoDate={todayIsoDate}
            timeZone={timeZone}
            isOfficeStaff={isOfficeStaff}
            sectionRef={recorderRef}
            onSelectService={handleSelectService}
            onCountSaved={handleCountSaved}
            recordCounts={recordCounts}
          />
        </div>
      ) : null}
      {canSeeRecentList ? (
        <RecentServicesList
          services={services}
          timeZone={timeZone}
          canRecord={canRecord}
          onSelectService={handleEditFromList}
        />
      ) : null}
    </div>
  );
}
