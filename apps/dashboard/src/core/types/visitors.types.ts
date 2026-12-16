import type { ActionResult } from "@core/errors/app-error";
import type {
  ConvertVisitorInput,
  CreateVisitorInput,
  SaveFollowUpInput,
} from "@core/schemas/visitors.schema";

/** Matches private.visitor_followup_statuses(). */
export type FollowUpStatus = "pending" | "contacted" | "done";

/** The status filter of /follow-ups: one status, overdue (not done and due before today), or all. */
export type FollowUpFilter = "all" | "overdue" | FollowUpStatus;

/** One page of /follow-ups: the filter and the cursor of the row before it (null on the first page). */
export type FollowUpListQuery = {
  readonly filter: FollowUpFilter;
  readonly after: string | null;
};

export type FollowUpVisitor = {
  readonly id: string;
  readonly fullName: string;
  readonly phone: string | null;
};

/** One follow-up as the table and cards show it. Dates are YYYY-MM-DD. */
export type FollowUpRow = {
  readonly id: string;
  readonly status: FollowUpStatus;
  readonly dueOn: string | null;
  readonly notes: string | null;
  readonly assignedTo: string | null;
  /** Null when there is no assignee or RLS hides the assignee's staff row from the caller. */
  readonly assigneeName: string | null;
  /** Not done and due before today in church time. */
  readonly isOverdue: boolean;
  readonly visitor: FollowUpVisitor;
};

export type FollowUpPage = {
  readonly rows: readonly FollowUpRow[];
  /** The cursor for the next page, or null on the last page. */
  readonly nextCursor: string | null;
};

/** Active staff holding a visitor care role, who may be assigned a follow-up. */
export type FollowUpAssignee = {
  readonly id: string;
  readonly fullName: string;
};

export type CreateVisitorAction = (input: CreateVisitorInput) => Promise<ActionResult<string>>;
export type ConvertVisitorAction = (input: ConvertVisitorInput) => Promise<ActionResult>;
export type SaveFollowUpAction = (input: SaveFollowUpInput) => Promise<ActionResult>;
