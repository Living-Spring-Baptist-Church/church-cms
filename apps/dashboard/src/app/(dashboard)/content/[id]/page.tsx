import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ErrorState } from "@lbc/ui";

import { readPublicEnv } from "@config/env";
import { buildPublicObjectUrl } from "@config/storage-client";
import { CONTENT_APPROVE_ROLES, CONTENT_EDIT_ROLES, hasRole } from "@core/auth/roles";
import { requireRole } from "@core/auth/session";
import { CONTENT_COPY } from "@core/copy/content.copy";
import { CONTENT_MEDIA_BUCKET } from "@core/data/content.data";
import { ROUTES } from "@core/data/routes.data";
import { PAGE_MAIN_CLASS_NAME } from "@core/data/shell.data";
import {
  saveContentItemAction,
  transitionContentStatusAction,
} from "@core/services/content/content.actions";
import { fetchContentItemById } from "@core/services/content/content.service";
import { loadChurchTimeZone } from "@core/services/settings/settings.service";
import type { ContentDetail, ContentPermissions } from "@core/types/content.types";
import {
  ContentEditorForm,
  ContentPreviewCard,
  ContentStatusBadge,
  ContentWorkflowBar,
} from "@features/content/components";
import {
  contentItemHref,
  getContentDisplayState,
  getContentPermissions,
  isContentItemId,
  toDateTimeLocalValue,
} from "@helpers/content.utils";

const copy = CONTENT_COPY.editor;

export const metadata: Metadata = { title: copy.editPageTitle };

type ContentDetailPageProps = {
  params: Promise<{ id: string }>;
};

function renderContentBody(options: {
  item: ContentDetail;
  permissions: ContentPermissions;
  savedImageUrl: string | null;
  timeZone: string;
  viewerId: string;
}) {
  const { item, permissions, savedImageUrl, timeZone, viewerId } = options;
  if (!permissions.canEditDraft) {
    return (
      <ContentPreviewCard
        item={item}
        imageUrl={savedImageUrl}
        viewerId={viewerId}
        timeZone={timeZone}
        notice={item.status === "draft" ? copy.authorOnlyNotice : copy.readOnlyNotice}
      />
    );
  }
  const defaultValues = {
    kind: item.kind,
    title: item.title,
    slug: item.slug ?? "",
    body: item.body ?? "",
    imagePath: item.imagePath,
    publishAt: toDateTimeLocalValue(item.publishAt, timeZone),
    expiresAt: toDateTimeLocalValue(item.expiresAt, timeZone),
  };
  return (
    <ContentEditorForm
      key={item.updatedAt}
      itemId={item.id}
      defaultValues={defaultValues}
      savedImageUrl={savedImageUrl}
      timeZone={timeZone}
      saveItem={saveContentItemAction}
    />
  );
}

/** CNT-07 (LBC-33): view, edit (drafts) and advance a single content item through review and publishing. */
export default async function ContentDetailPage({ params }: ContentDetailPageProps) {
  const { id } = await params;
  if (!isContentItemId(id)) {
    notFound();
  }
  const { client, profile } = await requireRole(CONTENT_EDIT_ROLES);
  const [itemResult, timeZone] = await Promise.all([
    fetchContentItemById(client, id),
    loadChurchTimeZone(client),
  ]);
  if (!itemResult.ok) {
    return (
      <main id="main-content" className={PAGE_MAIN_CLASS_NAME}>
        <ErrorState
          title={copy.errorTitle}
          titleAs="h1"
          message={itemResult.error.message}
          retryLabel={CONTENT_COPY.list.retry}
          retryHref={contentItemHref(id)}
        />
      </main>
    );
  }
  const item = itemResult.data;
  if (item === null) {
    notFound();
  }
  const permissions = getContentPermissions(item, {
    userId: profile.id,
    isApprover: hasRole(profile.roles, CONTENT_APPROVE_ROLES),
  });
  const displayState = getContentDisplayState(item, new Date().toISOString());
  const { supabaseUrl } = readPublicEnv(process.env);
  const savedImageUrl =
    item.imagePath === null
      ? null
      : buildPublicObjectUrl(supabaseUrl, CONTENT_MEDIA_BUCKET, item.imagePath);

  return (
    <main id="main-content" className={PAGE_MAIN_CLASS_NAME}>
      <section aria-labelledby="content-detail-heading" className="flex flex-col gap-6">
        <nav aria-label={copy.breadcrumbLabel}>
          <ol className="flex items-center gap-2 text-sm text-muted-foreground">
            <li>
              <Link href={ROUTES.content} className="underline text-link">
                {copy.backToContent}
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page">{item.title}</li>
          </ol>
        </nav>
        <header className="flex flex-wrap items-center gap-3">
          <h1 id="content-detail-heading" className="text-2xl font-semibold text-primary">
            {item.title}
          </h1>
          <ContentStatusBadge state={displayState} />
          <span className="text-sm text-muted-foreground">{CONTENT_COPY.kinds[item.kind]}</span>
        </header>
        <ContentWorkflowBar
          itemId={item.id}
          permissions={permissions}
          transitionStatus={transitionContentStatusAction}
        />
        {renderContentBody({ item, permissions, savedImageUrl, timeZone, viewerId: profile.id })}
      </section>
    </main>
  );
}
