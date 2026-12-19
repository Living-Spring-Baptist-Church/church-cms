import { describe, expect, it } from "vitest";

import {
  contentImageFileSchema,
  contentItemFormSchema,
  saveContentItemSchema,
  transitionContentSchema,
} from "./content.schema";

const BASE_ITEM = {
  kind: "announcement" as const,
  title: "Harvest Thanksgiving",
  slug: "",
  body: "Join us this Sunday.",
  imagePath: null,
  publishAt: "",
  expiresAt: "",
};

describe("contentItemFormSchema", () => {
  it("should accept a valid announcement without slug or dates", () => {
    const parsed = contentItemFormSchema.safeParse(BASE_ITEM);
    expect(parsed.success).toBe(true);
  });

  it("should normalize empty imagePath to null and trim title", () => {
    const parsed = contentItemFormSchema.parse({
      ...BASE_ITEM,
      title: "  Sunday Update  ",
      imagePath: "   ",
    });
    expect(parsed.title).toBe("Sunday Update");
    expect(parsed.imagePath).toBeNull();
  });

  it("should require a valid non-reserved slug for pages", () => {
    expect(contentItemFormSchema.safeParse({ ...BASE_ITEM, kind: "page", slug: "" }).success).toBe(
      false,
    );
    expect(
      contentItemFormSchema.safeParse({ ...BASE_ITEM, kind: "page", slug: "Bad Slug" }).success,
    ).toBe(false);
    expect(
      contentItemFormSchema.safeParse({ ...BASE_ITEM, kind: "page", slug: "sermons" }).success,
    ).toBe(false);
    expect(
      contentItemFormSchema.safeParse({ ...BASE_ITEM, kind: "page", slug: "a".repeat(101) })
        .success,
    ).toBe(false);
    expect(
      contentItemFormSchema.safeParse({ ...BASE_ITEM, kind: "page", slug: "history" }).success,
    ).toBe(true);
  });

  it("should reject expiry dates that are not after the publish date", () => {
    const result = contentItemFormSchema.safeParse({
      ...BASE_ITEM,
      publishAt: "2026-12-20T09:00",
      expiresAt: "2026-12-20T09:00",
    });
    expect(result.success).toBe(false);
  });

  it("should reject malformed datetime-local values", () => {
    expect(contentItemFormSchema.safeParse({ ...BASE_ITEM, publishAt: "not-a-date" }).success).toBe(
      false,
    );
  });
});

describe("contentImageFileSchema", () => {
  it("should accept png, jpeg and webp files up to 2 MiB", () => {
    const file = new File([new Uint8Array(100)], "banner.png", { type: "image/png" });
    expect(contentImageFileSchema.safeParse(file).success).toBe(true);
  });

  it("should reject svg files and files over 2 MiB", () => {
    const svgFile = new File(["<svg></svg>"], "bad.svg", { type: "image/svg+xml" });
    const hugeFile = new File([new Uint8Array(2_097_153)], "huge.png", { type: "image/png" });
    expect(contentImageFileSchema.safeParse(svgFile).success).toBe(false);
    expect(contentImageFileSchema.safeParse(hugeFile).success).toBe(false);
  });
});

describe("saveContentItemSchema and transitionContentSchema", () => {
  it("should accept valid create payloads and workflow transitions", () => {
    expect(
      saveContentItemSchema.safeParse({ itemId: null, item: BASE_ITEM, imageFile: null }).success,
    ).toBe(true);
    expect(
      transitionContentSchema.safeParse({
        itemId: "c1000000-0000-4000-8000-000000000001",
        action: "publish",
      }).success,
    ).toBe(true);
    expect(
      transitionContentSchema.safeParse({
        itemId: "not-a-uuid",
        action: "publish",
      }).success,
    ).toBe(false);
  });
});
