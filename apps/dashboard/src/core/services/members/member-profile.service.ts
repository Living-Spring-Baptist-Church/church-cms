import {
  ActiveHouseholdsDocument,
  MemberDuplicatesDocument,
  MemberProfileDocument,
} from "@lbc/db/dashboard";
import type { Client } from "@urql/core";

import { logger } from "@config/logger";
import { runQuery } from "@config/graphql-client";
import {
  HOUSEHOLD_OPTIONS_PAGE_SIZE,
  MEMBER_DUPLICATES_LIMIT,
  MEMBER_PROFILE_ATTENDANCE_COUNT,
} from "@core/data/members.data";
import type { AppError, Result } from "@core/errors/app-error";
import type { MemberDuplicateCheckValues } from "@core/schemas/members.schema";
import { fetchActiveAreas } from "@core/services/members/members.service";
import { fetchActiveDepartments } from "@core/services/staff/staff-directory.service";
import type {
  HouseholdOption,
  MemberDuplicate,
  MemberFormOptions,
  MemberProfile,
} from "@core/types/members.types";
import { toMemberDuplicate, toMemberProfile } from "@helpers/member-profile.utils";

const FORM_OPTIONS_FAILURE_LOG = "Could not load the member form choices";

function logReadFailure(message: string, error: AppError): void {
  logger.error(message, { code: error.code, detail: error.technicalDetail });
}

/**
 * One member with household, area, departments and recent attendance (MEM-01). Null when the member
 * does not exist or RLS hides them from the signed-in roles, so the page can show not found.
 */
export async function fetchMemberProfile(
  client: Client,
  memberId: string,
): Promise<Result<MemberProfile | null>> {
  const result = await runQuery({
    client,
    document: MemberProfileDocument,
    variables: { id: memberId, attendanceFirst: MEMBER_PROFILE_ATTENDANCE_COUNT },
  });
  if (!result.ok) {
    logReadFailure("Could not load the member profile", result.error);
    return result;
  }
  const [edge] = result.data.membersCollection.edges;
  return { ok: true, data: edge === undefined ? null : toMemberProfile(edge.node) };
}

/** Households that are not archived, for the household picker. */
export async function fetchActiveHouseholds(
  client: Client,
): Promise<Result<readonly HouseholdOption[]>> {
  const result = await runQuery({
    client,
    document: ActiveHouseholdsDocument,
    variables: { first: HOUSEHOLD_OPTIONS_PAGE_SIZE },
  });
  if (!result.ok) {
    return result;
  }
  return {
    ok: true,
    data: result.data.householdsCollection.edges.map(({ node }) => node),
  };
}

/** The departments, areas and households the member form offers, read in parallel. Any failure fails all. */
export async function loadMemberFormOptions(client: Client): Promise<Result<MemberFormOptions>> {
  const [departmentsResult, areasResult, householdsResult] = await Promise.all([
    fetchActiveDepartments(client),
    fetchActiveAreas(client),
    fetchActiveHouseholds(client),
  ]);
  if (!departmentsResult.ok) {
    logReadFailure(FORM_OPTIONS_FAILURE_LOG, departmentsResult.error);
    return departmentsResult;
  }
  if (!areasResult.ok) {
    logReadFailure(FORM_OPTIONS_FAILURE_LOG, areasResult.error);
    return areasResult;
  }
  if (!householdsResult.ok) {
    logReadFailure(FORM_OPTIONS_FAILURE_LOG, householdsResult.error);
    return householdsResult;
  }
  return {
    ok: true,
    data: {
      departments: departmentsResult.data,
      areas: areasResult.data.areas,
      households: householdsResult.data,
    },
  };
}

/** Records the signed-in roles may read that are likely the same person (MEM-01). A warning only. */
export async function findMemberDuplicates(
  client: Client,
  check: MemberDuplicateCheckValues,
): Promise<Result<readonly MemberDuplicate[]>> {
  const result = await runQuery({
    client,
    document: MemberDuplicatesDocument,
    variables: { ...check, first: MEMBER_DUPLICATES_LIMIT },
  });
  if (!result.ok) {
    return result;
  }
  const edges = result.data.listMemberDuplicates?.edges ?? [];
  return { ok: true, data: edges.map(({ node }) => toMemberDuplicate(node)) };
}
