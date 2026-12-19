export type ContentKind = "announcement" | "quote" | "page" | "activity";

export type ContentStatus = "draft" | "in_review" | "published" | "archived";

export type ContentKindFilter = "all" | ContentKind;

export type ContentStatusFilter = "all" | ContentStatus;

/** Display-only status that distinguishes approved-in-review and scheduled-future published items. */
export type ContentDisplayState =
  "draft" | "in_review" | "approved" | "published" | "scheduled" | "archived";

export type ContentWorkflowAction =
  "submit" | "approve" | "publish" | "return_to_draft" | "archive";

export type ContentListQuery = {
  readonly kind: ContentKindFilter;
  readonly status: ContentStatusFilter;
  readonly after: string | null;
};

export type ContentSummary = {
  readonly id: string;
  readonly kind: ContentKind;
  readonly slug: string | null;
  readonly title: string;
  readonly status: ContentStatus;
  readonly publishAt: string | null;
  readonly expiresAt: string | null;
  readonly authorId: string;
  readonly authorName: string | null;
  readonly approvedBy: string | null;
  readonly approvedByName: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
};

export type ContentDetail = ContentSummary & {
  readonly body: string | null;
  readonly imagePath: string | null;
};

export type ContentPage = {
  readonly rows: readonly ContentSummary[];
  readonly nextCursor: string | null;
};

export type ContentPermissions = {
  readonly canEditDraft: boolean;
  readonly canSubmit: boolean;
  readonly canApprove: boolean;
  readonly canPublish: boolean;
  readonly canApproveAndPublish: boolean;
  readonly canReturnToDraft: boolean;
  readonly canArchive: boolean;
  readonly needsApprovalNotice: boolean;
};

export type ContentViewer = {
  readonly userId: string;
  readonly isApprover: boolean;
};

export type ContentWorkflowResult = {
  readonly id: string;
  readonly kind: ContentKind;
  readonly slug: string | null;
  readonly status: ContentStatus;
  readonly publishAt: string | null;
  readonly approvedBy: string | null;
};
