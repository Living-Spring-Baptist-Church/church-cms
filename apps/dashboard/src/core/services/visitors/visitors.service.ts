import {
  OverdueVisitorFollowupCountDocument,
  VisitorCareStaffDocument,
  VisitorFollowupsDocument,
} from "@lbc/db/dashboard";
import type { Client } from "@urql/core";

import { logger } from "@config/logger";
import { runQuery } from "@config/graphql-client";
import {
  FOLLOW_UP_PAGE_SIZE,
  PROFILE_FOLLOW_UP_COUNT,
  VISITOR_CARE_STAFF_PAGE_SIZE,
} from "@core/data/visitors.data";
import type { AppError, Result } from "@core/errors/app-error";
import type { FollowUpAssignee, FollowUpListQuery, FollowUpPage } from "@core/types/visitors.types";
import { toFollowUpAssignees, toFollowUpPage, toFollowUpsFilter } from "@helpers/visitors.utils";

function logReadFailure(message: string, error: AppError): void {
  logger.error(message, { code: error.code, detail: error.technicalDetail });
}

/** MEM-02: one page of follow-ups, earliest due first. RLS gives other roles an empty list. */
export async function fetchFollowUpPage(
  client: Client,
  query: FollowUpListQuery,
  today: string,
): Promise<Result<FollowUpPage>> {
  const result = await runQuery({
    client,
    document: VisitorFollowupsDocument,
    variables: {
      first: FOLLOW_UP_PAGE_SIZE,
      after: query.after,
      filter: toFollowUpsFilter(query.filter, today),
    },
  });
  if (!result.ok) {
    logReadFailure("Could not load the follow-ups", result.error);
    return result;
  }
  return { ok: true, data: toFollowUpPage(result.data.visitorFollowupsCollection, today) };
}

/** MEM-02: the follow-ups of one visitor for their profile. */
export async function fetchMemberFollowUps(
  client: Client,
  memberId: string,
  today: string,
): Promise<Result<FollowUpPage>> {
  const result = await runQuery({
    client,
    document: VisitorFollowupsDocument,
    variables: { first: PROFILE_FOLLOW_UP_COUNT, filter: { memberId: { eq: memberId } } },
  });
  if (!result.ok) {
    logReadFailure("Could not load the visitor's follow-ups", result.error);
    return result;
  }
  return { ok: true, data: toFollowUpPage(result.data.visitorFollowupsCollection, today) };
}

/** Active staff who can be assigned a follow-up; empty for roles that do not care for visitors. */
export async function fetchFollowUpAssignees(
  client: Client,
): Promise<Result<readonly FollowUpAssignee[]>> {
  const result = await runQuery({
    client,
    document: VisitorCareStaffDocument,
    variables: { first: VISITOR_CARE_STAFF_PAGE_SIZE },
  });
  if (!result.ok) {
    logReadFailure("Could not load the follow-up assignees", result.error);
    return result;
  }
  const nodes = result.data.visitorCareStaffCollection.edges.map(({ node }) => node);
  return { ok: true, data: toFollowUpAssignees(nodes) };
}

/** MEM-02 on the Dashboard: follow-ups not done and due before today, as the caller sees them. */
export async function fetchOverdueFollowUpCount(client: Client): Promise<Result<number>> {
  const result = await runQuery({
    client,
    document: OverdueVisitorFollowupCountDocument,
    variables: {},
  });
  if (!result.ok) {
    logReadFailure("Could not load the overdue follow-up count", result.error);
    return result;
  }
  return { ok: true, data: result.data.getOverdueVisitorFollowupCount ?? 0 };
}

export type MemberFollowUpsView = {
  readonly followUps: Result<FollowUpPage>;
  /** Null when the staff list could not load; the follow-up form still saves without a new assignee. */
  readonly assignees: readonly FollowUpAssignee[] | null;
};

/** The follow-ups section of a profile and the assignee choices, read in parallel. */
export async function loadMemberFollowUps(
  client: Client,
  memberId: string,
  today: string,
): Promise<MemberFollowUpsView> {
  const [followUps, assignees] = await Promise.all([
    fetchMemberFollowUps(client, memberId, today),
    fetchFollowUpAssignees(client),
  ]);
  return { followUps, assignees: assignees.ok ? assignees.data : null };
}
