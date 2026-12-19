import { randomUUID } from "node:crypto";
import {
  ApproveContentDocument,
  ArchiveContentDocument,
  CreateContentItemDocument,
  PublishContentDocument,
  ReturnContentToDraftDocument,
  SubmitContentForReviewDocument,
  UpdateContentItemDocument,
  type ContentItemsInsertInput,
  type ContentItemsUpdateInput,
} from "@lbc/db/dashboard";
import type { Client } from "@urql/core";

import { runMutation } from "@config/graphql-client";
import type { StorageClient } from "@config/storage-client";
import { CONTENT_MEDIA_BUCKET } from "@core/data/content.data";
import { createAppError, type Result } from "@core/errors/app-error";
import type {
  ContentKind,
  ContentStatus,
  ContentWorkflowAction,
  ContentWorkflowResult,
} from "@core/types/content.types";
import { buildContentImagePath } from "@helpers/content.utils";

export type ContentDraftFields = {
  readonly kind: ContentKind;
  readonly slug: string | null;
  readonly title: string;
  readonly body: string | null;
  readonly imagePath: string | null;
  readonly publishAt: string | null;
  readonly expiresAt: string | null;
};

/** Uploads a content image under a unique path in content-media and returns that relative path. */
export async function uploadContentImage(
  storage: StorageClient,
  file: File,
): Promise<Result<string>> {
  const path = buildContentImagePath(file.type, randomUUID());
  const uploaded = await storage.upload({ bucket: CONTENT_MEDIA_BUCKET, path }, file);
  if (!uploaded.ok) {
    return uploaded;
  }
  return { ok: true, data: path };
}

/** Creates a new draft content item owned by authorId. */
export async function createContentItem(
  client: Client,
  authorId: string,
  fields: ContentDraftFields,
): Promise<Result<string>> {
  const object: ContentItemsInsertInput = {
    authorId,
    kind: fields.kind,
    slug: fields.kind === "page" ? fields.slug : null,
    title: fields.title,
    body: fields.body,
    imagePath: fields.imagePath,
    publishAt: fields.publishAt,
    expiresAt: fields.expiresAt,
  };
  const result = await runMutation({
    client,
    document: CreateContentItemDocument,
    variables: { object },
  });
  if (!result.ok) {
    return result;
  }
  const createdId = result.data.insertIntoContentItemsCollection?.records[0]?.id;
  if (createdId === undefined) {
    return {
      ok: false,
      error: createAppError("server", "insertIntoContentItemsCollection returned no record"),
    };
  }
  return { ok: true, data: createdId };
}

/** Updates a draft content item. pg_graphql reports affectedCount 0 when RLS blocks the write. */
export async function updateContentItem(
  client: Client,
  itemId: string,
  fields: ContentDraftFields,
): Promise<Result<undefined>> {
  const set: ContentItemsUpdateInput = {
    kind: fields.kind,
    slug: fields.kind === "page" ? fields.slug : null,
    title: fields.title,
    body: fields.body,
    imagePath: fields.imagePath,
    publishAt: fields.publishAt,
    expiresAt: fields.expiresAt,
  };
  const result = await runMutation({
    client,
    document: UpdateContentItemDocument,
    variables: { id: itemId, set },
  });
  if (!result.ok) {
    return result;
  }
  const response = result.data.updateContentItemsCollection;
  if (response.affectedCount === 0 || response.records.length === 0) {
    return {
      ok: false,
      error: createAppError("forbidden", "updateContentItemsCollection affected 0 rows"),
    };
  }
  return { ok: true, data: undefined };
}

type WorkflowRow = {
  readonly id: string;
  readonly kind: ContentKind;
  readonly slug: string | null;
  readonly status: ContentStatus;
  readonly publishAt: string | null;
  readonly approvedBy: string | null;
};

async function runWorkflowMutation(
  client: Client,
  itemId: string,
  action: ContentWorkflowAction,
): Promise<Result<WorkflowRow | null>> {
  const handlers: Readonly<
    Record<ContentWorkflowAction, () => Promise<Result<WorkflowRow | null>>>
  > = {
    submit: async () => {
      const res = await runMutation({
        client,
        document: SubmitContentForReviewDocument,
        variables: { id: itemId },
      });
      return res.ok ? { ok: true, data: res.data.submitContentForReview } : res;
    },
    approve: async () => {
      const res = await runMutation({
        client,
        document: ApproveContentDocument,
        variables: { id: itemId },
      });
      return res.ok ? { ok: true, data: res.data.approveContent } : res;
    },
    publish: async () => {
      const res = await runMutation({
        client,
        document: PublishContentDocument,
        variables: { id: itemId },
      });
      return res.ok ? { ok: true, data: res.data.publishContent } : res;
    },
    return_to_draft: async () => {
      const res = await runMutation({
        client,
        document: ReturnContentToDraftDocument,
        variables: { id: itemId },
      });
      return res.ok ? { ok: true, data: res.data.returnContentToDraft } : res;
    },
    archive: async () => {
      const res = await runMutation({
        client,
        document: ArchiveContentDocument,
        variables: { id: itemId },
      });
      return res.ok ? { ok: true, data: res.data.archiveContent } : res;
    },
  };
  return handlers[action]();
}

/** Runs one step of the content approval flow in Postgres. */
export async function transitionContentStatus(
  client: Client,
  itemId: string,
  action: ContentWorkflowAction,
): Promise<Result<ContentWorkflowResult>> {
  const result = await runWorkflowMutation(client, itemId, action);
  if (!result.ok) {
    return result;
  }
  if (result.data === null) {
    return {
      ok: false,
      error: createAppError("server", `${action} returned null`),
    };
  }
  return { ok: true, data: result.data };
}
