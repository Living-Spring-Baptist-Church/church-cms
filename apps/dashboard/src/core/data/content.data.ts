import type { BadgeVariant, SelectOption } from "@lbc/ui";

import { CONTENT_COPY } from "@core/copy/content.copy";
import type {
  ContentDisplayState,
  ContentKind,
  ContentKindFilter,
  ContentStatus,
  ContentStatusFilter,
  ContentWorkflowAction,
} from "@core/types/content.types";

/** Matches public.content_kind enum in the database. */
export const CONTENT_KINDS: readonly ContentKind[] = ["announcement", "quote", "page", "activity"];

/** Matches public.content_status enum in the database. */
export const CONTENT_STATUSES: readonly ContentStatus[] = [
  "draft",
  "in_review",
  "published",
  "archived",
];

export const CONTENT_KIND_FILTERS: readonly ContentKindFilter[] = ["all", ...CONTENT_KINDS];

export const CONTENT_STATUS_FILTERS: readonly ContentStatusFilter[] = ["all", ...CONTENT_STATUSES];

export const CONTENT_WORKFLOW_ACTIONS: readonly ContentWorkflowAction[] = [
  "submit",
  "approve",
  "publish",
  "return_to_draft",
  "archive",
];

export const CONTENT_LIST_PARAMS = {
  kind: "kind",
  status: "status",
  after: "after",
} as const;

export const CONTENT_PAGE_SIZE = 20;

/** Matches private.max_title_length(), private.max_slug_length() and private.max_body_length(). */
export const CONTENT_TITLE_MAX_LENGTH = 200;
export const CONTENT_SLUG_MAX_LENGTH = 100;
export const CONTENT_BODY_MAX_LENGTH = 50_000;

/** Matches private.reserved_slugs() in the database. */
export const RESERVED_SLUGS: readonly string[] = [
  "admin",
  "announcements",
  "api",
  "auth",
  "dashboard",
  "login",
  "logout",
  "robots",
  "sermons",
  "sitemap",
];

/** Matches the public content-media storage bucket (2 MiB, png/jpeg/webp, no svg). */
export const CONTENT_MEDIA_BUCKET = "content-media";
export const CONTENT_IMAGE_MAX_BYTES = 2_097_152;
export const CONTENT_IMAGE_MIME_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export const CONTENT_IMAGE_ACCEPT = CONTENT_IMAGE_MIME_TYPES.join(",");
export const CONTENT_IMAGE_PREVIEW_WIDTH = 320;
export const CONTENT_IMAGE_PREVIEW_HEIGHT = 180;

export const CONTENT_KIND_OPTIONS: readonly SelectOption[] = CONTENT_KINDS.map((kind) => ({
  value: kind,
  label: CONTENT_COPY.kinds[kind],
}));

export const CONTENT_STATUS_BADGE_VARIANTS: Readonly<Record<ContentDisplayState, BadgeVariant>> = {
  draft: "outline",
  in_review: "secondary",
  approved: "info",
  published: "info",
  scheduled: "secondary",
  archived: "outline",
};
