import type {
  VisitorCareStaffQuery,
  VisitorFollowupsFilter,
  VisitorFollowupsQuery,
} from "@lbc/db/dashboard";
import type { SelectOption } from "@lbc/ui";

import { isStaffRoleName, VISITOR_CARE_ROLES } from "@core/auth/roles";
import { VISITORS_COPY } from "@core/copy/visitors.copy";
import { ROUTES } from "@core/data/routes.data";
import {
  FOLLOW_UP_DONE_STATUS,
  FOLLOW_UP_FILTERS,
  FOLLOW_UP_PARAMS,
  FOLLOW_UP_STATUSES,
} from "@core/data/visitors.data";
import type { SaveFollowUpInput } from "@core/schemas/visitors.schema";
import type {
  FollowUpAssignee,
  FollowUpFilter,
  FollowUpListQuery,
  FollowUpPage,
  FollowUpRow,
  FollowUpStatus,
} from "@core/types/visitors.types";
import { formatCalendarDate } from "@helpers/date.utils";
import { fullNameOf } from "@helpers/member-profile.utils";
import { withUnlistedChoice } from "@helpers/members.utils";

type FollowUpConnection = VisitorFollowupsQuery["visitorFollowupsCollection"];
type FollowUpNode = FollowUpConnection["edges"][number]["node"];
type StaffNode = VisitorCareStaffQuery["staffCollection"]["edges"][number]["node"];

function isFollowUpFilter(candidate: string): candidate is FollowUpFilter {
  return FOLLOW_UP_FILTERS.some((filter) => filter === candidate);
}

export function isFollowUpStatus(candidate: string): candidate is FollowUpStatus {
  return FOLLOW_UP_STATUSES.some((status) => status === candidate);
}

/** Reads /follow-ups search params. An unknown filter is "all"; an empty cursor is the first page. */
export function parseFollowUpListQuery(params: URLSearchParams): FollowUpListQuery {
  const rawFilter = params.get(FOLLOW_UP_PARAMS.filter) ?? "";
  const rawAfter = params.get(FOLLOW_UP_PARAMS.after)?.trim() ?? "";
  return {
    filter: isFollowUpFilter(rawFilter) ? rawFilter : "all",
    after: rawAfter === "" ? null : rawAfter,
  };
}

/** The URL of one page of /follow-ups. "all" and the first page leave their parameter out. */
export function buildFollowUpListHref({ filter, after }: FollowUpListQuery): string {
  const params = new URLSearchParams();
  if (filter !== "all") {
    params.set(FOLLOW_UP_PARAMS.filter, filter);
  }
  if (after !== null) {
    params.set(FOLLOW_UP_PARAMS.after, after);
  }
  const search = params.toString();
  return search === "" ? ROUTES.followUps : `${ROUTES.followUps}?${search}`;
}

/** The API filter for a list filter. Overdue matches getOverdueVisitorFollowupCount: not done, due before today. */
export function toFollowUpsFilter(
  filter: FollowUpFilter,
  today: string,
): VisitorFollowupsFilter | null {
  if (filter === "all") {
    return null;
  }
  if (filter === "overdue") {
    return { status: { neq: FOLLOW_UP_DONE_STATUS }, dueOn: { lt: today } };
  }
  return { status: { eq: filter } };
}

export function isFollowUpOverdue(
  followUp: { readonly status: FollowUpStatus; readonly dueOn: string | null },
  today: string,
): boolean {
  return (
    followUp.status !== FOLLOW_UP_DONE_STATUS && followUp.dueOn !== null && followUp.dueOn < today
  );
}

/** A status the app does not know reads as pending, so the row still shows and can be saved. */
function toFollowUpStatus(stored: string): FollowUpStatus {
  return isFollowUpStatus(stored) ? stored : "pending";
}

export function toFollowUpRow(node: FollowUpNode, today: string): FollowUpRow {
  const status = toFollowUpStatus(node.status);
  return {
    id: node.id,
    status,
    dueOn: node.dueOn,
    notes: node.notes,
    assignedTo: node.assignedTo,
    assigneeName: node.assignedStaff?.fullName ?? null,
    isOverdue: isFollowUpOverdue({ status, dueOn: node.dueOn }, today),
    visitor: {
      id: node.member?.id ?? "",
      fullName: node.member === null ? "" : fullNameOf(node.member),
      phone: node.member?.phone ?? null,
    },
  };
}

export function toFollowUpPage(connection: FollowUpConnection, today: string): FollowUpPage {
  const { hasNextPage, endCursor } = connection.pageInfo;
  return {
    rows: connection.edges.map(({ node }) => toFollowUpRow(node, today)),
    nextCursor: hasNextPage ? endCursor : null,
  };
}

function holdsVisitorCareRole(node: StaffNode): boolean {
  return (node.staffRolesCollection?.edges ?? []).some(
    ({ node: staffRole }) =>
      isStaffRoleName(staffRole.role) && VISITOR_CARE_ROLES.includes(staffRole.role),
  );
}

/** The active staff the database accepts as an assignee: those holding a visitor care role. */
export function toFollowUpAssignees(nodes: readonly StaffNode[]): readonly FollowUpAssignee[] {
  return nodes
    .filter(holdsVisitorCareRole)
    .map((node) => ({ id: node.id, fullName: node.fullName }));
}

/** The plain words a follow-up row shows for its due date, assignee and notes. */
export function describeFollowUp(row: FollowUpRow): {
  readonly dueOn: string;
  readonly assignee: string;
  readonly notes: string;
} {
  const copy = VISITORS_COPY.followUps;
  const hiddenAssignee = row.assignedTo === null ? copy.unassigned : copy.otherStaff;
  return {
    dueOn: row.dueOn === null ? copy.noDueDate : formatCalendarDate(row.dueOn),
    assignee: row.assigneeName ?? hiddenAssignee,
    notes: row.notes ?? copy.noNotes,
  };
}

/** The form values of a follow-up being edited: every field, because the save replaces them all. */
export function toFollowUpFormValues(row: FollowUpRow): SaveFollowUpInput {
  return {
    followupId: row.id,
    memberId: row.visitor.id,
    status: row.status,
    assignedTo: row.assignedTo ?? "",
    dueOn: row.dueOn ?? "",
    notes: row.notes ?? "",
  };
}

/** The form values of a new follow-up for the visitor. */
export function newFollowUpFormValues(memberId: string): SaveFollowUpInput {
  return { followupId: null, memberId, status: "pending", assignedTo: "", dueOn: "", notes: "" };
}

/** The assignee choices, plus the current assignee when the caller may not read their staff row. */
export function toAssigneeOptions(
  assignees: readonly FollowUpAssignee[] | null,
  currentAssigneeId: string | null,
): readonly SelectOption[] {
  return withUnlistedChoice(
    (assignees ?? []).map((assignee) => ({ value: assignee.id, label: assignee.fullName })),
    currentAssigneeId,
    VISITORS_COPY.followUps.otherStaff,
  );
}
