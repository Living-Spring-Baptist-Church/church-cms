import type { SelectOption } from "@lbc/ui";

import { VISITORS_COPY } from "@core/copy/visitors.copy";
import type { FollowUpFilter, FollowUpStatus } from "@core/types/visitors.types";

export const FOLLOW_UP_STATUSES = [
  "pending",
  "contacted",
  "done",
] as const satisfies readonly FollowUpStatus[];

/** The filters of /follow-ups in the order they are offered. */
export const FOLLOW_UP_FILTERS = [
  "all",
  "overdue",
  "pending",
  "contacted",
  "done",
] as const satisfies readonly FollowUpFilter[];

export const FOLLOW_UP_STATUS_OPTIONS: readonly SelectOption[] = FOLLOW_UP_STATUSES.map(
  (status) => ({ value: status, label: VISITORS_COPY.followUps.statusLabels[status] }),
);

/** Search parameter names of /follow-ups. */
export const FOLLOW_UP_PARAMS = {
  filter: "status",
  after: "after",
} as const;

/** Rows per page of /follow-ups. */
export const FOLLOW_UP_PAGE_SIZE = 20;

/** The visitor profile shows this many follow-ups, earliest due first. */
export const PROFILE_FOLLOW_UP_COUNT = 30;

/** pg_graphql's page maximum. The visitor care team is a handful of people. */
export const VISITOR_CARE_STAFF_PAGE_SIZE = 30;

/** Mirrors private.member_how_heard_max_length(). */
export const HOW_HEARD_MAX_LENGTH = 200;

/** The database does not limit notes; the form keeps them short because they may be personal. */
export const FOLLOW_UP_NOTES_MAX_LENGTH = 500;

export const FOLLOW_UP_DONE_STATUS: FollowUpStatus = "done";

export type FollowUpColumn = {
  readonly id: keyof typeof VISITORS_COPY.followUps.columns;
  readonly label: string;
  /** Visitor columns are left out on the visitor's own profile. */
  readonly isAboutVisitor: boolean;
};

const columnLabels = VISITORS_COPY.followUps.columns;

export const FOLLOW_UP_TABLE_COLUMNS: readonly FollowUpColumn[] = [
  { id: "visitor", label: columnLabels.visitor, isAboutVisitor: true },
  { id: "phone", label: columnLabels.phone, isAboutVisitor: true },
  { id: "dueOn", label: columnLabels.dueOn, isAboutVisitor: false },
  { id: "status", label: columnLabels.status, isAboutVisitor: false },
  { id: "assignee", label: columnLabels.assignee, isAboutVisitor: false },
  { id: "notes", label: columnLabels.notes, isAboutVisitor: false },
  { id: "actions", label: columnLabels.actions, isAboutVisitor: false },
];
