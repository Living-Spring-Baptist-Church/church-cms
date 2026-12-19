import { z } from "zod";

import { CONTENT_COPY } from "@core/copy/content.copy";
import {
  CONTENT_BODY_MAX_LENGTH,
  CONTENT_IMAGE_MAX_BYTES,
  CONTENT_IMAGE_MIME_TYPES,
  CONTENT_KINDS,
  CONTENT_SLUG_MAX_LENGTH,
  CONTENT_TITLE_MAX_LENGTH,
  CONTENT_WORKFLOW_ACTIONS,
  RESERVED_SLUGS,
} from "@core/data/content.data";

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const DATE_TIME_LOCAL_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

const { validation } = CONTENT_COPY.editor;

function isValidOptionalDateTimeLocal(value: string): boolean {
  if (value === "") {
    return true;
  }
  return DATE_TIME_LOCAL_PATTERN.test(value);
}

/** Shared by the editor form and saveContentItemAction. The database checks every rule again. */
export const contentItemFormSchema = z
  .object({
    kind: z.enum(CONTENT_KINDS, { error: validation.kindRequired }),
    title: z
      .string()
      .trim()
      .min(1, { error: validation.titleRequired })
      .max(CONTENT_TITLE_MAX_LENGTH, { error: validation.titleTooLong }),
    slug: z.string().trim().toLowerCase(),
    body: z.string().max(CONTENT_BODY_MAX_LENGTH, { error: validation.bodyTooLong }),
    imagePath: z
      .string()
      .trim()
      .nullable()
      .transform((path) => (path === "" ? null : path)),
    publishAt: z
      .string()
      .trim()
      .refine(isValidOptionalDateTimeLocal, { error: validation.dateTimeInvalid }),
    expiresAt: z
      .string()
      .trim()
      .refine(isValidOptionalDateTimeLocal, { error: validation.dateTimeInvalid }),
  })
  .superRefine((values, context) => {
    if (values.kind === "page") {
      if (values.slug === "") {
        context.addIssue({ code: "custom", path: ["slug"], message: validation.slugRequired });
      } else if (values.slug.length > CONTENT_SLUG_MAX_LENGTH) {
        context.addIssue({ code: "custom", path: ["slug"], message: validation.slugTooLong });
      } else if (!SLUG_PATTERN.test(values.slug)) {
        context.addIssue({ code: "custom", path: ["slug"], message: validation.slugFormat });
      } else if (RESERVED_SLUGS.includes(values.slug)) {
        context.addIssue({ code: "custom", path: ["slug"], message: validation.slugReserved });
      }
    }
    if (
      values.publishAt !== "" &&
      values.expiresAt !== "" &&
      values.expiresAt <= values.publishAt
    ) {
      context.addIssue({
        code: "custom",
        path: ["expiresAt"],
        message: validation.expiresBeforePublish,
      });
    }
  });

export type ContentItemFormInput = z.input<typeof contentItemFormSchema>;
export type ContentItemFormValues = z.output<typeof contentItemFormSchema>;

/** Matches the content-media bucket limits (2 MiB, png/jpeg/webp, no svg). */
export const contentImageFileSchema = z
  .file()
  .max(CONTENT_IMAGE_MAX_BYTES, { error: validation.imageTooLarge })
  .mime([...CONTENT_IMAGE_MIME_TYPES], { error: validation.imageType });

export const saveContentItemSchema = z.object({
  itemId: z.uuid().nullable(),
  item: contentItemFormSchema,
  imageFile: contentImageFileSchema.nullable(),
});

export type SaveContentItemInput = z.input<typeof saveContentItemSchema>;

export const transitionContentSchema = z.object({
  itemId: z.uuid(),
  action: z.enum(CONTENT_WORKFLOW_ACTIONS),
});

export type TransitionContentInput = z.input<typeof transitionContentSchema>;
