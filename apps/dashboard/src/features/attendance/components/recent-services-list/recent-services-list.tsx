"use client";

import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@lbc/ui";

import { ATTENDANCE_COPY } from "@core/copy/attendance.copy";
import { RECENT_SERVICES_COLUMNS, SERVICE_TYPE_LABELS } from "@core/data/attendance.data";
import type { ServiceAttendanceSummary } from "@core/types/attendance.types";
import { calculateHeadcountTotal } from "@helpers/attendance.utils";
import { formatServiceDateTime, formatShortDateTime } from "@helpers/date.utils";
import { formatCount } from "@helpers/overview.utils";

type RecentServicesListProps = {
  readonly services: readonly ServiceAttendanceSummary[];
  readonly timeZone: string;
  readonly canRecord: boolean;
  readonly onSelectService?: (serviceId: string) => void;
};

function describeRecorded(service: ServiceAttendanceSummary, timeZone: string): string {
  if (service.count === null) {
    return ATTENDANCE_COPY.recentServices.notRecorded;
  }
  const recorder = service.count.recordedByName ?? ATTENDANCE_COPY.form.unknownRecorder;
  return ATTENDANCE_COPY.recentServices.recordedByOn(
    recorder,
    formatShortDateTime(service.count.updatedAt, timeZone),
  );
}

function actionLabelFor(service: ServiceAttendanceSummary): string {
  return service.count === null
    ? ATTENDANCE_COPY.recentServices.record
    : ATTENDANCE_COPY.recentServices.edit;
}

function actionAriaLabelFor(service: ServiceAttendanceSummary): string {
  return service.count === null
    ? ATTENDANCE_COPY.recentServices.recordFor(service.name)
    : ATTENDANCE_COPY.recentServices.editFor(service.name);
}

function RecentServiceCard({
  service,
  timeZone,
  canRecord,
  onSelectService,
}: {
  readonly service: ServiceAttendanceSummary;
  readonly timeZone: string;
  readonly canRecord: boolean;
  readonly onSelectService?: ((serviceId: string) => void) | undefined;
}) {
  const { count } = service;
  const total = count === null ? null : formatCount(calculateHeadcountTotal(count));
  const copy = ATTENDANCE_COPY.recentServices;

  return (
    <li>
      <Card>
        <CardContent className="flex flex-col gap-3 p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-medium text-foreground">{service.name}</p>
              <p className="text-sm text-muted-foreground">
                {formatServiceDateTime(service.startsAt, timeZone)}
              </p>
            </div>
            <Badge variant={total === null ? "outline" : "secondary"}>
              {total === null ? copy.notRecorded : copy.totalLabel(total)}
            </Badge>
          </div>
          {count === null ? null : (
            <dl className="grid grid-cols-4 gap-2 text-center text-xs">
              <div>
                <dt className="text-muted-foreground">{copy.columns.men}</dt>
                <dd className="font-semibold text-foreground tabular-nums">
                  {formatCount(count.men)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{copy.columns.women}</dt>
                <dd className="font-semibold text-foreground tabular-nums">
                  {formatCount(count.women)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{copy.columns.children}</dt>
                <dd className="font-semibold text-foreground tabular-nums">
                  {formatCount(count.children)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{copy.columns.visitors}</dt>
                <dd className="font-semibold text-foreground tabular-nums">
                  {formatCount(count.visitors)}
                </dd>
              </div>
            </dl>
          )}
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>{describeRecorded(service, timeZone)}</span>
            {canRecord && onSelectService !== undefined ? (
              <Button
                variant="outline"
                aria-label={actionAriaLabelFor(service)}
                onClick={() => {
                  onSelectService(service.id);
                }}
              >
                {actionLabelFor(service)}
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </li>
  );
}

function RecentServiceTableRow({
  service,
  timeZone,
  canRecord,
  onSelectService,
}: {
  readonly service: ServiceAttendanceSummary;
  readonly timeZone: string;
  readonly canRecord: boolean;
  readonly onSelectService?: ((serviceId: string) => void) | undefined;
}) {
  const { count } = service;
  const total = count === null ? "-" : formatCount(calculateHeadcountTotal(count));
  const emptyCell = "-";
  return (
    <TableRow>
      <TableHead scope="row">
        <div className="flex flex-col gap-0.5">
          <span className="font-medium text-foreground">{service.name}</span>
          <span className="text-xs font-normal text-muted-foreground">
            {SERVICE_TYPE_LABELS[service.type]} -{" "}
            {formatServiceDateTime(service.startsAt, timeZone)}
          </span>
        </div>
      </TableHead>
      <TableCell className="text-right tabular-nums">
        {count === null ? emptyCell : formatCount(count.men)}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {count === null ? emptyCell : formatCount(count.women)}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {count === null ? emptyCell : formatCount(count.children)}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {count === null ? emptyCell : formatCount(count.visitors)}
      </TableCell>
      <TableCell className="text-right font-semibold tabular-nums">{total}</TableCell>
      <TableCell className="text-sm text-muted-foreground">
        {describeRecorded(service, timeZone)}
      </TableCell>
      {canRecord && onSelectService !== undefined ? (
        <TableCell>
          <Button
            variant="outline"
            aria-label={actionAriaLabelFor(service)}
            onClick={() => {
              onSelectService(service.id);
            }}
          >
            {actionLabelFor(service)}
          </Button>
        </TableCell>
      ) : null}
    </TableRow>
  );
}

/** AC6 (LBC-32): simple list of recent services with totals for office staff, pastor, and dept heads. */
export function RecentServicesList({
  services,
  timeZone,
  canRecord,
  onSelectService,
}: RecentServicesListProps) {
  const showAction = canRecord && onSelectService !== undefined;
  const columns = RECENT_SERVICES_COLUMNS.filter(
    (column) => !column.requiresRecordPermission || showAction,
  );
  return (
    <section aria-labelledby="recent-services-heading" className="flex flex-col gap-4">
      <h2 id="recent-services-heading" className="text-xl font-semibold text-primary">
        {ATTENDANCE_COPY.recentServices.heading}
      </h2>
      {services.length === 0 ? (
        <EmptyState message={ATTENDANCE_COPY.recentServices.empty} />
      ) : (
        <>
          <ul className="flex flex-col gap-3 md:hidden">
            {services.map((service) => (
              <RecentServiceCard
                key={service.id}
                service={service}
                timeZone={timeZone}
                canRecord={canRecord}
                onSelectService={onSelectService}
              />
            ))}
          </ul>
          <div className="hidden md:block">
            <Table scrollLabel={ATTENDANCE_COPY.recentServices.tableScrollLabel}>
              <TableCaption className="sr-only">
                {ATTENDANCE_COPY.recentServices.tableCaption}
              </TableCaption>
              <TableHeader>
                <TableRow>
                  {columns.map((column) => (
                    <TableHead
                      key={column.id}
                      scope="col"
                      className={column.align === "right" ? "text-right" : undefined}
                    >
                      {column.label}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {services.map((service) => (
                  <RecentServiceTableRow
                    key={service.id}
                    service={service}
                    timeZone={timeZone}
                    canRecord={canRecord}
                    onSelectService={onSelectService}
                  />
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </section>
  );
}
