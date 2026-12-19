import { RecentServicesAttendanceDocument } from "@lbc/db/dashboard";
import type { Client } from "@urql/core";

import { runQuery } from "@config/graphql-client";
import { logger } from "@config/logger";
import { RECENT_SERVICES_LIMIT } from "@core/data/attendance.data";
import type { Result } from "@core/errors/app-error";
import type { AttendanceCountRecord, ServiceAttendanceSummary } from "@core/types/attendance.types";

type RawCount = {
  readonly id: string;
  readonly men: number;
  readonly women: number;
  readonly children: number;
  readonly visitors: number;
  readonly recordedBy: string;
  readonly recordedByName?: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
} | null;

function mapCount(serviceId: string, raw: RawCount): AttendanceCountRecord | null {
  if (raw === null) {
    return null;
  }
  return {
    id: raw.id,
    serviceId,
    men: raw.men,
    women: raw.women,
    children: raw.children,
    visitors: raw.visitors,
    recordedBy: raw.recordedBy,
    recordedByName: raw.recordedByName ?? null,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

/** Loads active services with their latest headcount (ATT-02, LBC-32). RLS scopes rows by role. */
export async function fetchRecentServicesAttendance(
  client: Client,
): Promise<Result<readonly ServiceAttendanceSummary[]>> {
  const result = await runQuery({
    client,
    document: RecentServicesAttendanceDocument,
    variables: { first: RECENT_SERVICES_LIMIT },
  });
  if (!result.ok) {
    logger.error("Could not load recent services attendance", {
      code: result.error.code,
      detail: result.error.technicalDetail,
    });
    return result;
  }
  const services = result.data.servicesCollection.edges.map(({ node }) => ({
    id: node.id,
    name: node.name,
    type: node.type,
    startsAt: node.startsAt,
    count: mapCount(node.id, node.attendanceCount),
  }));
  return { ok: true, data: services };
}
