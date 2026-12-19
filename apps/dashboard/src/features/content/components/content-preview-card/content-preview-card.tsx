import Image from "next/image";

import { Alert, Card, CardContent, CardHeader, CardTitle } from "@lbc/ui";

import { CONTENT_COPY } from "@core/copy/content.copy";
import { CONTENT_IMAGE_PREVIEW_HEIGHT, CONTENT_IMAGE_PREVIEW_WIDTH } from "@core/data/content.data";
import type { ContentDetail } from "@core/types/content.types";
import { MarkdownPreview } from "@features/content/components/markdown-preview/markdown-preview";
import { describeStaffReference } from "@helpers/content.utils";
import { formatShortDateTime } from "@helpers/date.utils";

type ContentPreviewCardProps = {
  item: ContentDetail;
  imageUrl: string | null;
  viewerId: string;
  timeZone: string;
  notice: string;
};

const { meta, image } = CONTENT_COPY.editor;

/** Read-only view shown when an item is not an editable draft for the current user. */
export function ContentPreviewCard({
  item,
  imageUrl,
  viewerId,
  timeZone,
  notice,
}: ContentPreviewCardProps) {
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <Alert>{notice}</Alert>
      <Card>
        <CardHeader className="gap-2">
          <CardTitle as="h2">{item.title}</CardTitle>
          <dl className="grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
            <div>
              <dt className="font-medium text-foreground">{meta.author}</dt>
              <dd>
                {describeStaffReference({
                  staffId: item.authorId,
                  staffName: item.authorName,
                  viewerId,
                })}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-foreground">{meta.approvedBy}</dt>
              <dd>
                {describeStaffReference({
                  staffId: item.approvedBy,
                  staffName: item.approvedByName,
                  viewerId,
                  emptyLabel: meta.notApproved,
                })}
              </dd>
            </div>
            {item.slug === null ? null : (
              <div>
                <dt className="font-medium text-foreground">{meta.slug}</dt>
                <dd>/{item.slug}</dd>
              </div>
            )}
            <div>
              <dt className="font-medium text-foreground">{meta.publishAt}</dt>
              <dd>
                {item.publishAt === null
                  ? CONTENT_COPY.list.notScheduled
                  : formatShortDateTime(item.publishAt, timeZone)}
              </dd>
            </div>
            {item.expiresAt === null ? null : (
              <div>
                <dt className="font-medium text-foreground">{meta.expiresAt}</dt>
                <dd>{formatShortDateTime(item.expiresAt, timeZone)}</dd>
              </div>
            )}
            <div>
              <dt className="font-medium text-foreground">{meta.updatedAt}</dt>
              <dd>{formatShortDateTime(item.updatedAt, timeZone)}</dd>
            </div>
          </dl>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {imageUrl === null ? null : (
            <Image
              src={imageUrl}
              alt={image.previewAlt}
              width={CONTENT_IMAGE_PREVIEW_WIDTH}
              height={CONTENT_IMAGE_PREVIEW_HEIGHT}
              unoptimized
              className="h-auto max-w-md rounded-md border border-border object-cover"
            />
          )}
          <MarkdownPreview source={item.body ?? ""} />
        </CardContent>
      </Card>
    </div>
  );
}
