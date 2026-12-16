import { LastSundayAttendanceDocument, MemberStatisticsDocument } from "@lbc/db/dashboard";
import type { Client } from "@urql/core";

import { logger } from "@config/logger";
import { runQuery } from "@config/graphql-client";
import type { StaffRoleName } from "@core/auth/roles";
import { MEMBER_GROUP_PAGE_SIZE, OVERVIEW_CARD_IDS } from "@core/data/overview.data";
import { createAppError, type AppError, type Result } from "@core/errors/app-error";
import type {
  AttendanceHeadcount,
  LastSundayAttendance,
  MemberStatistics,
  OverviewData,
} from "@core/types/overview.types";
import { fetchOverdueFollowUpCount } from "@core/services/visitors/visitors.service";
import { isOverviewCardVisible, toMemberStatistics } from "@helpers/overview.utils";

type AttendanceCountRow = {
  readonly men: number;
  readonly women: number;
  readonly children: number;
  readonly visitors: number;
} | null;

const ATTENDANCE_FAILURE_LOG = "Could not load last Sunday's attendance";
const MEMBER_STATISTICS_FAILURE_LOG = "Could not load the member statistics";

function logReadFailure(message: string, error: AppError): void {
  logger.error(message, { code: error.code, detail: error.technicalDetail });
}

function toHeadcount(row: AttendanceCountRow): AttendanceHeadcount | null {
  if (row === null) {
    return null;
  }
  return { men: row.men, women: row.women, children: row.children, visitors: row.visitors };
}

/**
 * Reads the latest Sunday service on or before `asOf`. Data is null when no Sunday service exists
 * yet, and its headcount is null when no counts were recorded for that service.
 */
export async function fetchLastSundayAttendance(
  client: Client,
  asOf: Date,
): Promise<Result<LastSundayAttendance | null>> {
  const result = await runQuery({
    client,
    document: LastSundayAttendanceDocument,
    variables: { asOf: asOf.toISOString() },
  });
  if (!result.ok) {
    logReadFailure(ATTENDANCE_FAILURE_LOG, result.error);
    return result;
  }
  const service = result.data.servicesCollection.edges.at(0)?.node;
  if (service === undefined) {
    return { ok: true, data: null };
  }
  return {
    ok: true,
    data: {
      serviceName: service.name,
      startsAt: service.startsAt,
      headcount: toHeadcount(service.attendanceCount),
    },
  };
}

/**
 * Reads the number cards and the three charts in one request. RLS limits every count to the people the
 * signed-in user may read, so a role that reads no one gets zeros and empty charts. A missing statistics
 * row is a server error; a null count or chart inside a returned response reads as zero.
 */
export async function fetchMemberStatistics(client: Client): Promise<Result<MemberStatistics>> {
  const result = await runQuery({
    client,
    document: MemberStatisticsDocument,
    variables: { first: MEMBER_GROUP_PAGE_SIZE },
  });
  if (!result.ok) {
    logReadFailure(MEMBER_STATISTICS_FAILURE_LOG, result.error);
    return result;
  }
  if (result.data.getMemberStatistics === null) {
    // The function always returns one row, zeros included, so null means the API broke its contract.
    const error = createAppError("server", "getMemberStatistics returned null");
    logReadFailure(MEMBER_STATISTICS_FAILURE_LOG, error);
    return { ok: false, error };
  }
  return { ok: true, data: toMemberStatistics(result.data) };
}

export type LoadOverviewOptions = {
  readonly client: Client;
  readonly roles: readonly StaffRoleName[];
  readonly asOf: Date;
};

/** Reads only the cards the roles may see, in parallel. A card the role may not see is never queried. */
export async function loadOverview(options: LoadOverviewOptions): Promise<OverviewData> {
  const { client, roles, asOf } = options;
  const canSeeMembers = isOverviewCardVisible(roles, OVERVIEW_CARD_IDS.memberStatistics);
  const canSeeAttendance = isOverviewCardVisible(roles, OVERVIEW_CARD_IDS.lastSundayAttendance);
  const canSeeFollowUps = isOverviewCardVisible(roles, OVERVIEW_CARD_IDS.overdueFollowUps);
  const [memberStatistics, lastSundayAttendance, overdueFollowUps] = await Promise.all([
    canSeeMembers ? fetchMemberStatistics(client) : null,
    canSeeAttendance ? fetchLastSundayAttendance(client, asOf) : null,
    canSeeFollowUps ? fetchOverdueFollowUpCount(client) : null,
  ]);
  return { memberStatistics, lastSundayAttendance, overdueFollowUps };
}
