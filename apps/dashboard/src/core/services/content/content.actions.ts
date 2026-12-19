"use server";

import { revalidatePath } from "next/cache";

import { revalidatePublicPages } from "@config/revalidation-client";
import { CONTENT_APPROVE_ROLES, CONTENT_EDIT_ROLES, hasRole } from "@core/auth/roles";
import { requireStaff } from "@core/auth/session";
import { ROUTES } from "@core/data/routes.data";
import { failAction, failInvalidInput } from "@core/errors/action-failure";
import { createAppError, type ActionResult } from "@core/errors/app-error";
import {
  saveContentItemSchema,
  transitionContentSchema,
  type SaveContentItemInput,
  type TransitionContentInput,
} from "@core/schemas/content.schema";
import {
  createContentItem,
  transitionContentStatus,
  updateContentItem,
  uploadContentImage,
} from "@core/services/content/content-write.service";
import { loadChurchTimeZone } from "@core/services/settings/settings.service";
import type { ContentStatus, ContentWorkflowAction } from "@core/types/content.types";
import {
  contentItemHref,
  fromDateTimeLocalValue,
  getAffectedPublicPaths,
} from "@helpers/content.utils";

const SAVE_OPERATION = "Save content item";
const TRANSITION_OPERATION = "Update content status";
const PUBLIC_IMPACT_ACTIONS: readonly ContentWorkflowAction[] = [
  "publish",
  "return_to_draft",
  "archive",
];

/** CNT-07 (LBC-33): creates or updates a draft content item, uploading a new image when provided. */
export async function saveContentItemAction(
  input: SaveContentItemInput,
): Promise<ActionResult<string>> {
  const parsed = saveContentItemSchema.safeParse(input);
  if (!parsed.success) {
    return failInvalidInput(SAVE_OPERATION);
  }
  const { client, storage, profile } = await requireStaff();
  if (!hasRole(profile.roles, CONTENT_EDIT_ROLES)) {
    return failAction(SAVE_OPERATION, createAppError("forbidden", "Not a content role"));
  }
  const { itemId, item, imageFile } = parsed.data;
  let imagePath = item.imagePath;
  if (imageFile !== null) {
    const upload = await uploadContentImage(storage, imageFile);
    if (!upload.ok) {
      return failAction(SAVE_OPERATION, upload.error);
    }
    imagePath = upload.data;
  }
  const timeZone = await loadChurchTimeZone(client);
  const fields = {
    kind: item.kind,
    slug: item.kind === "page" ? item.slug : null,
    title: item.title,
    body: item.body === "" ? null : item.body,
    imagePath,
    publishAt: fromDateTimeLocalValue(item.publishAt, timeZone),
    expiresAt: fromDateTimeLocalValue(item.expiresAt, timeZone),
  };
  if (itemId === null) {
    const created = await createContentItem(client, profile.id, fields);
    if (!created.ok) {
      return failAction(SAVE_OPERATION, created.error);
    }
    revalidatePath(ROUTES.content);
    return { ok: true, data: created.data };
  }
  const updated = await updateContentItem(client, itemId, fields);
  if (!updated.ok) {
    return failAction(SAVE_OPERATION, updated.error);
  }
  revalidatePath(ROUTES.content);
  revalidatePath(contentItemHref(itemId));
  return { ok: true, data: itemId };
}

/** CNT-07 (LBC-33): moves a content item along the approval workflow and revalidates public pages when visibility changes. */
export async function transitionContentStatusAction(
  input: TransitionContentInput,
): Promise<ActionResult<{ readonly status: ContentStatus }>> {
  const parsed = transitionContentSchema.safeParse(input);
  if (!parsed.success) {
    return failInvalidInput(TRANSITION_OPERATION);
  }
  const { client, profile } = await requireStaff();
  if (!hasRole(profile.roles, CONTENT_EDIT_ROLES)) {
    return failAction(TRANSITION_OPERATION, createAppError("forbidden", "Not a content role"));
  }
  const { itemId, action } = parsed.data;
  if (action === "approve" && !hasRole(profile.roles, CONTENT_APPROVE_ROLES)) {
    return failAction(TRANSITION_OPERATION, createAppError("forbidden", "Not an approver role"));
  }
  const transitioned = await transitionContentStatus(client, itemId, action);
  if (!transitioned.ok) {
    return failAction(TRANSITION_OPERATION, transitioned.error);
  }
  revalidatePath(ROUTES.content);
  revalidatePath(contentItemHref(itemId));
  if (PUBLIC_IMPACT_ACTIONS.includes(action)) {
    await revalidatePublicPages(
      getAffectedPublicPaths(transitioned.data.kind, transitioned.data.slug),
    );
  }
  return { ok: true, data: { status: transitioned.data.status } };
}
