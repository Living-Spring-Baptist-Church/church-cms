import type {
  ContentItemByIdQuery,
  ContentItemsFilter,
  ContentItemsQuery,
} from "@lbc/db/dashboard";

import { CONTENT_COPY } from "@core/copy/content.copy";
import {
  CONTENT_KINDS,
  CONTENT_KIND_FILTERS,
  CONTENT_LIST_PARAMS,
  CONTENT_STATUSES,
  CONTENT_STATUS_FILTERS,
} from "@core/data/content.data";
import { ROUTES } from "@core/data/routes.data";
import type {
  ContentDetail,
  ContentDisplayState,
  ContentKind,
  ContentKindFilter,
  ContentListQuery,
  ContentPage,
  ContentPermissions,
  ContentStatus,
  ContentStatusFilter,
  ContentSummary,
  ContentViewer,
} from "@core/types/content.types";

type ContentConnection = ContentItemsQuery["contentItemsCollection"];
type ContentNode = ContentConnection["edges"][number]["node"];
type ContentDetailNode = ContentItemByIdQuery["contentItemsCollection"]["edges"][number]["node"];

const IMAGE_EXTENSIONS: Readonly<Record<string, string>> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

const DATE_TIME_LOCAL_PARTS = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
const MILLISECONDS_PER_MINUTE = 60_000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PART_INDEX = { year: 1, month: 2, day: 3, hour: 4, minute: 5 } as const;

function isContentKind(candidate: string): candidate is ContentKind {
  return CONTENT_KINDS.some((kind) => kind === candidate);
}

function isContentStatus(candidate: string): candidate is ContentStatus {
  return CONTENT_STATUSES.some((status) => status === candidate);
}

function isContentKindFilter(candidate: string): candidate is ContentKindFilter {
  return CONTENT_KIND_FILTERS.some((kind) => kind === candidate);
}

function isContentStatusFilter(candidate: string): candidate is ContentStatusFilter {
  return CONTENT_STATUS_FILTERS.some((status) => status === candidate);
}

export function isContentItemId(candidate: string): boolean {
  return UUID_PATTERN.test(candidate);
}

/** Reads /content URL search params. Unknown values fall back to "all" and the first page. */
export function parseContentListQuery(params: URLSearchParams): ContentListQuery {
  const rawKind = params.get(CONTENT_LIST_PARAMS.kind) ?? "";
  const rawStatus = params.get(CONTENT_LIST_PARAMS.status) ?? "";
  const rawAfter = params.get(CONTENT_LIST_PARAMS.after)?.trim() ?? "";
  return {
    kind: isContentKindFilter(rawKind) ? rawKind : "all",
    status: isContentStatusFilter(rawStatus) ? rawStatus : "all",
    after: rawAfter === "" ? null : rawAfter,
  };
}

/** The URL of one filtered page of /content. Default values leave their parameter out. */
export function buildContentListHref({ kind, status, after }: ContentListQuery): string {
  const params = new URLSearchParams();
  if (kind !== "all") {
    params.set(CONTENT_LIST_PARAMS.kind, kind);
  }
  if (status !== "all") {
    params.set(CONTENT_LIST_PARAMS.status, status);
  }
  if (after !== null) {
    params.set(CONTENT_LIST_PARAMS.after, after);
  }
  const search = params.toString();
  return search === "" ? ROUTES.content : `${ROUTES.content}?${search}`;
}

export function contentItemHref(itemId: string): string {
  return `${ROUTES.content}/${itemId}`;
}

/** Builds the GraphQL filter for the selected kind and status pills. */
export function toContentItemsFilter(query: ContentListQuery): ContentItemsFilter | null {
  const filter: { kind?: { eq: ContentKind }; status?: { eq: ContentStatus } } = {};
  if (query.kind !== "all") {
    filter.kind = { eq: query.kind };
  }
  if (query.status !== "all") {
    filter.status = { eq: query.status };
  }
  return Object.keys(filter).length === 0 ? null : filter;
}

export function toContentSummary(node: ContentNode): ContentSummary {
  return {
    id: node.id,
    kind: isContentKind(node.kind) ? node.kind : "announcement",
    slug: node.slug,
    title: node.title,
    status: isContentStatus(node.status) ? node.status : "draft",
    publishAt: node.publishAt,
    expiresAt: node.expiresAt,
    authorId: node.authorId,
    authorName: node.authorStaff?.fullName ?? null,
    approvedBy: node.approvedBy,
    approvedByName: node.approvedByStaff?.fullName ?? null,
    createdAt: node.createdAt,
    updatedAt: node.updatedAt,
  };
}

export function toContentDetail(node: ContentDetailNode): ContentDetail {
  return {
    ...toContentSummary(node),
    body: node.body,
    imagePath: node.imagePath,
  };
}

export function toContentPage(connection: ContentConnection): ContentPage {
  const { hasNextPage, endCursor } = connection.pageInfo;
  return {
    rows: connection.edges.map(({ node }) => toContentSummary(node)),
    nextCursor: hasNextPage ? endCursor : null,
  };
}

/** Shows approved-in-review and scheduled-future published items clearly without new DB statuses. */
export function getContentDisplayState(
  item: Pick<ContentSummary, "status" | "approvedBy" | "publishAt">,
  nowIso: string,
): ContentDisplayState {
  if (item.status === "in_review" && item.approvedBy !== null) {
    return "approved";
  }
  if (
    item.status === "published" &&
    item.publishAt !== null &&
    Date.parse(item.publishAt) > Date.parse(nowIso)
  ) {
    return "scheduled";
  }
  return item.status;
}

function getReviewPermissions(
  isApproved: boolean,
  isOwnerOrApprover: boolean,
  isApprover: boolean,
): ContentPermissions {
  return {
    canEditDraft: false,
    canSubmit: false,
    canApprove: !isApproved && isApprover,
    canPublish: isApproved,
    canApproveAndPublish: !isApproved && isApprover,
    canReturnToDraft: isOwnerOrApprover,
    canArchive: isOwnerOrApprover,
    needsApprovalNotice: !isApproved && !isApprover,
  };
}

/** Mirrors private.next_content_status() and the content_items RLS update policy. */
export function getContentPermissions(
  item: Pick<ContentSummary, "status" | "authorId" | "approvedBy">,
  viewer: ContentViewer,
): ContentPermissions {
  const isOwnerOrApprover = viewer.isApprover || item.authorId === viewer.userId;
  if (item.status === "in_review") {
    return getReviewPermissions(item.approvedBy !== null, isOwnerOrApprover, viewer.isApprover);
  }
  const canManageDraft = item.status === "draft" && isOwnerOrApprover;
  const canManagePublished = item.status === "published" && viewer.isApprover;
  return {
    canEditDraft: canManageDraft,
    canSubmit: canManageDraft,
    canApprove: false,
    canPublish: false,
    canApproveAndPublish: false,
    canReturnToDraft: canManagePublished,
    canArchive: canManageDraft || canManagePublished,
    needsApprovalNotice: false,
  };
}

/** Public site routes that should revalidate when a content item changes public visibility. */
export function getAffectedPublicPaths(kind: ContentKind, slug: string | null): readonly string[] {
  if (kind === "page") {
    return slug === null || slug === "" ? [ROUTES.home] : [`/${slug}`, ROUTES.home];
  }
  if (kind === "activity") {
    return [ROUTES.home, "/this-week"];
  }
  return [ROUTES.home];
}

/** Relative object path inside content-media that satisfies private.is_safe_storage_path(). */
export function buildContentImagePath(mimeType: string, uniqueId: string): string {
  return `content/${uniqueId}.${IMAGE_EXTENSIONS[mimeType] ?? "png"}`;
}

export type StaffReferenceOptions = {
  readonly staffId: string | null;
  readonly staffName: string | null;
  readonly viewerId: string;
  readonly emptyLabel?: string;
};

export function describeStaffReference({
  staffId,
  staffName,
  viewerId,
  emptyLabel = "",
}: StaffReferenceOptions): string {
  if (staffId === null) {
    return emptyLabel;
  }
  if (staffName !== null) {
    return staffName;
  }
  return staffId === viewerId ? CONTENT_COPY.list.you : CONTENT_COPY.list.otherStaff;
}

function getZoneOffsetMinutes(moment: Date, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(moment).map((part) => [part.type, part.value]),
  );
  const zonedUtcMs = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
  return Math.round((zonedUtcMs - moment.getTime()) / MILLISECONDS_PER_MINUTE);
}

/** Formats an ISO timestamptz as YYYY-MM-DDTHH:mm in the church time zone for datetime-local inputs. */
export function toDateTimeLocalValue(isoTimestamp: string | null, timeZone: string): string {
  if (isoTimestamp === null) {
    return "";
  }
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(date).map((part) => [part.type, part.value]),
  );
  const year = parts.year ?? "";
  const month = parts.month ?? "";
  const day = parts.day ?? "";
  const hour = parts.hour ?? "";
  const minute = parts.minute ?? "";
  return `${year}-${month}-${day}T${hour}:${minute}`;
}

/** Converts a YYYY-MM-DDTHH:mm string entered in the church time zone to a UTC ISO timestamp. */
export function fromDateTimeLocalValue(localValue: string, timeZone: string): string | null {
  const trimmed = localValue.trim();
  if (trimmed === "") {
    return null;
  }
  const match = DATE_TIME_LOCAL_PARTS.exec(trimmed);
  if (match === null) {
    return null;
  }
  const naiveUtcMs = Date.UTC(
    Number(match[PART_INDEX.year]),
    Number(match[PART_INDEX.month]) - 1,
    Number(match[PART_INDEX.day]),
    Number(match[PART_INDEX.hour]),
    Number(match[PART_INDEX.minute]),
  );
  const firstOffset = getZoneOffsetMinutes(new Date(naiveUtcMs), timeZone);
  const adjustedMs = naiveUtcMs - firstOffset * MILLISECONDS_PER_MINUTE;
  const finalOffset = getZoneOffsetMinutes(new Date(adjustedMs), timeZone);
  return new Date(naiveUtcMs - finalOffset * MILLISECONDS_PER_MINUTE).toISOString();
}
