import type { Metadata } from "next";

import { EmptyState, ErrorState } from "@lbc/ui";

import {
  ATTENDANCE_LIST_ROLES,
  ATTENDANCE_OFFICE_ROLES,
  ATTENDANCE_RECORD_ROLES,
  ATTENDANCE_VIEW_ROLES,
  hasRole,
} from "@core/auth/roles";
import { requireRole } from "@core/auth/session";
import { ATTENDANCE_COPY } from "@core/copy/attendance.copy";
import { ROUTES } from "@core/data/routes.data";
import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";
import { recordAttendanceCountsAction } from "@core/services/attendance/attendance.actions";
import { fetchRecentServicesAttendance } from "@core/services/attendance/attendance.service";
import { loadChurchTimeZone } from "@core/services/settings/settings.service";
import { AttendanceWorkspace } from "@features/attendance/components";
import { orderServicesForAttendance, selectDefaultServiceId } from "@helpers/attendance.utils";
import { toChurchIsoDate } from "@helpers/date.utils";
import type { NextSearchParams } from "@helpers/members.utils";

export const metadata: Metadata = { title: ATTENDANCE_COPY.pageTitle };

type AttendancePageProps = {
  searchParams: Promise<NextSearchParams>;
};

function readRequestedServiceId(params: NextSearchParams): string | null {
  const raw = params.service;
  return typeof raw === "string" && raw.length > 0 ? raw : null;
}

/** ATT-02 / ATT-03 (LBC-32): mobile headcount recorder for ushers/office and recent list for leadership. */
export default async function AttendancePage({ searchParams }: AttendancePageProps) {
  const { client, profile } = await requireRole(ATTENDANCE_VIEW_ROLES);
  const [servicesResult, timeZone, resolvedParams] = await Promise.all([
    fetchRecentServicesAttendance(client),
    loadChurchTimeZone(client),
    searchParams,
  ]);
  const now = new Date();
  const nowIso = now.toISOString();
  const todayIsoDate = toChurchIsoDate(now, timeZone);
  const canRecord = hasRole(profile.roles, ATTENDANCE_RECORD_ROLES);
  const isOfficeStaff = hasRole(profile.roles, ATTENDANCE_OFFICE_ROLES);
  const canSeeRecentList = hasRole(profile.roles, ATTENDANCE_LIST_ROLES);

  let body;
  if (!servicesResult.ok) {
    body = (
      <ErrorState
        title={ATTENDANCE_COPY.error.title}
        titleAs="h2"
        message={servicesResult.error.message}
        retryLabel={ATTENDANCE_COPY.error.retry}
        retryHref={ROUTES.attendance}
      />
    );
  } else if (servicesResult.data.length === 0) {
    body = <EmptyState message={ATTENDANCE_COPY.empty} />;
  } else {
    const orderedServices = orderServicesForAttendance({
      services: servicesResult.data,
      todayIsoDate,
      nowIso,
      timeZone,
    });
    const firstService = orderedServices[0];
    const initialServiceId =
      selectDefaultServiceId({
        services: orderedServices,
        requestedServiceId: readRequestedServiceId(resolvedParams),
        todayIsoDate,
        nowIso,
        timeZone,
        isUsherOnly: canRecord && !isOfficeStaff,
      }) ??
      firstService?.id ??
      "";
    body = (
      <AttendanceWorkspace
        initialServices={orderedServices}
        initialServiceId={initialServiceId}
        todayIsoDate={todayIsoDate}
        timeZone={timeZone}
        canRecord={canRecord}
        isOfficeStaff={isOfficeStaff}
        canSeeRecentList={canSeeRecentList}
        recordCounts={recordAttendanceCountsAction}
      />
    );
  }

  return (
    <main id="main-content" className={PAGE_MAIN_CLASS_NAME}>
      <section aria-labelledby="attendance-heading" className="flex flex-col gap-6">
        <header className="flex flex-col gap-2">
          <h1 id="attendance-heading" className="text-2xl font-semibold text-primary">
            {ATTENDANCE_COPY.heading}
          </h1>
          <p className="text-muted-foreground">{ATTENDANCE_COPY.description}</p>
        </header>
        {body}
      </section>
    </main>
  );
}
